import { chromium } from "playwright";
import {
  readFile,
  writeFile,
  mkdir,
  readdir,
  copyFile,
} from "node:fs/promises";
import JSZip from "jszip";
const name = "extension";
const b = await chromium.launch({ channel: process.argv[2] || "msedge" });
try {
  const p = await b.newPage();
  for (const n of [16, 48, 128]) {
    await p.setViewportSize({ width: n, height: n });
    await p.setContent(
      "<style>body{margin:0}svg{width:100%;height:100%;display:block}</style>" +
        (await readFile("brand.svg", "utf8")),
    );
    await p.screenshot({
      path: "extension/icons/" + n + ".png",
      omitBackground: true,
    });
  }
} finally {
  await b.close();
}
await copyFile(
  "node_modules/jszip/dist/jszip.min.js",
  "extension/vendor/jszip.min.js",
);
await copyFile(
  "node_modules/pdf-lib/dist/pdf-lib.esm.min.js",
  "extension/vendor/pdf-lib.mjs",
);
await import("./notices.mjs");
const z = new JSZip();
for (const file of await readdir(name, {
  recursive: true,
  withFileTypes: true,
}))
  if (file.isFile()) {
    const path = (file.parentPath + "/" + file.name).replaceAll("\\", "/");
    z.file(path.slice(name.length + 1), await readFile(path));
  }
const data = await z.generateAsync({
  type: "nodebuffer",
  compression: "DEFLATE",
});
const check = await JSZip.loadAsync(data, { checkCRC32: true });
const manifest = JSON.parse(await check.file("manifest.json").async("string"));
await mkdir("packages", { recursive: true });
await writeFile("packages/ApplyCheck-" + manifest.version + ".zip", data);
console.log(manifest.name, manifest.version, Object.keys(check.files));
