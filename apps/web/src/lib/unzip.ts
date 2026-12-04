const END = 0x06054b50;
const ENTRY = 0x02014b50;
const DEFLATED = 8;

/** The parts of a Letterboxd export that hold films. Its other files, and deleted copies, are left. */
const FILMS = /(^|\/)(watched|diary|ratings|reviews|watchlist)\.csv$/i;
const LEFT_OUT = /(^|\/)(deleted|orphaned|__MACOSX)\//i;

/** Reads the CSV files in a zip. Throws when the file is not a zip that can be read. */
async function readZip(zip: File): Promise<File[]> {
  const buffer = await zip.arrayBuffer();
  const view = new DataView(buffer);
  let end = buffer.byteLength - 22;
  while (end >= 0 && view.getUint32(end, true) !== END) end--;
  if (end < 0) throw new Error(`${zip.name} is not a zip file.`);

  const files: { path: string; file: Promise<File> }[] = [];
  let at = view.getUint32(end + 16, true);
  for (let left = view.getUint16(end + 10, true); left > 0; left--) {
    if (view.getUint32(at, true) !== ENTRY) throw new Error(`${zip.name} is damaged.`);
    const method = view.getUint16(at + 10, true);
    const size = view.getUint32(at + 20, true);
    const nameLength = view.getUint16(at + 28, true);
    const start = view.getUint32(at + 42, true);
    const path = new TextDecoder().decode(new Uint8Array(buffer, at + 46, nameLength));
    at += 46 + nameLength + view.getUint16(at + 30, true) + view.getUint16(at + 32, true);
    if (!/\.csv$/i.test(path) || LEFT_OUT.test(path)) continue;

    const data = start + 30 + view.getUint16(start + 26, true) + view.getUint16(start + 28, true);
    const packed = new Blob([new Uint8Array(buffer, data, size)]);
    const stream =
      method === DEFLATED
        ? packed.stream().pipeThrough(new DecompressionStream("deflate-raw"))
        : packed.stream();
    const file = new Response(stream)
      .blob()
      .then((contents) => new File([contents], path.split("/").at(-1) ?? path));
    files.push({ path, file });
  }
  const films = files.filter(({ path }) => FILMS.test(path));
  return Promise.all((films.length > 0 ? films : files).map(({ file }) => file));
}

/** The files as chosen, with any zip replaced by the CSV files in it that an import can use. */
export async function unzipped(files: File[]): Promise<File[]> {
  const each = await Promise.all(
    files.map((file) => (/\.zip$/i.test(file.name) ? readZip(file) : [file])),
  );
  return each.flat();
}
