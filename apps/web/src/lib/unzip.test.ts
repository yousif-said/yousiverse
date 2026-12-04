import { deflateRawSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { unzipped } from "./unzip";

/** A zip of these files, as any zip program writes one. */
function zip(entries: Record<string, string>, name = "letterboxd-ada.zip"): File {
  const locals: Buffer[] = [];
  const central: Buffer[] = [];
  let offset = 0;
  for (const [path, text] of Object.entries(entries)) {
    const packed = deflateRawSync(Buffer.from(text));
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(8, 8);
    local.writeUInt16LE(path.length, 26);
    const entry = Buffer.alloc(46);
    entry.writeUInt32LE(0x02014b50, 0);
    entry.writeUInt16LE(8, 10);
    entry.writeUInt32LE(packed.length, 20);
    entry.writeUInt16LE(path.length, 28);
    entry.writeUInt32LE(offset, 42);
    locals.push(local, Buffer.from(path), packed);
    central.push(entry, Buffer.from(path));
    offset += 30 + path.length + packed.length;
  }
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(Object.keys(entries).length, 10);
  end.writeUInt32LE(offset, 16);
  return new File([Buffer.concat([...locals, ...central, end])], name);
}

describe("unzipped", () => {
  it("takes the film files out of a Letterboxd export and leaves the rest", async () => {
    const export_ = zip({
      "profile.csv": "Username\nada",
      "watched.csv": "Name,Year\nDune,2021",
      "watchlist.csv": "Name,Year\nHeat,1995",
      "lists/top.csv": "Position\n1",
      "deleted/reviews.csv": "Name,Year\nOld,1990",
    });
    const files = await unzipped([export_]);

    expect(files.map((file) => file.name)).toEqual(["watched.csv", "watchlist.csv"]);
    expect(await files[0]?.text()).toBe("Name,Year\nDune,2021");
  });

  it("passes other files through and refuses a zip it cannot read", async () => {
    const plain = new File(["a"], "ratings.csv");
    expect(await unzipped([plain])).toEqual([plain]);
    await expect(unzipped([new File(["not a zip"], "x.zip")])).rejects.toThrow("not a zip");
  });
});
