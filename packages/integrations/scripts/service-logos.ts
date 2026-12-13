/**
 * Copies the logo of every streaming service Watchmode lists for the US into the web app
 * (`apps/web/public/services`), so pages show the app's own copy instead of asking Watchmode's
 * image host for each one. Run `bun run --cwd packages/integrations logos` now and then: it
 * spends one Watchmode request, fetches only logos not copied yet, and rewrites the list of
 * copies (`apps/web/src/lib/service-logos.ts`) that `ServiceMark` reads. A service whose logo
 * is not copied keeps showing Watchmode's.
 */
import { mkdir, readdir, writeFile } from "node:fs/promises";
import { getStreamingServices } from "../src/watchmode";

const LOGO = /^https:\/\/cdn\.watchmode\.com\/provider_logos\/([A-Za-z0-9_.-]+\.png)$/;
const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47];
const folder = new URL("../../../apps/web/public/services/", import.meta.url);
const list = new URL("../../../apps/web/src/lib/service-logos.ts", import.meta.url);

await mkdir(folder, { recursive: true });
const copied = new Set(await readdir(folder));
const services = await getStreamingServices();

for (const { name, logoUrl } of services) {
  const file = logoUrl && LOGO.exec(logoUrl)?.[1];
  if (!logoUrl || !file || copied.has(file)) continue;
  const response = await fetch(logoUrl);
  const bytes = new Uint8Array(await response.arrayBuffer());
  if (!response.ok || !PNG_SIGNATURE.every((byte, index) => bytes[index] === byte)) {
    console.warn(`Skipped ${name}: ${file} answered ${response.status} and is not a PNG.`);
    continue;
  }
  await writeFile(new URL(file, folder), bytes);
  copied.add(file);
  console.info(`Copied ${file}`);
}

const listed = services
  .flatMap(({ logoUrl }) => (logoUrl && LOGO.exec(logoUrl)?.[1]) || [])
  .filter((file, index, all) => copied.has(file) && all.indexOf(file) === index)
  .sort();
await writeFile(
  list,
  `// Written by \`bun run --cwd packages/integrations logos\`. Do not edit by hand.

/** The service logos the app holds its own copy of, by file name, in \`public/services\`. */
export const SERVICE_LOGOS: ReadonlySet<string> = new Set([
${listed.map((file) => `  "${file}",`).join("\n")}
]);
`,
);
console.info(`${listed.length} logos listed.`);
