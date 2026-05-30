import fs from "node:fs";
import path from "node:path";

const source = path.join("electron", "preload.cjs");
const destination = path.join("dist-electron", "electron", "preload.cjs");
const staleFiles = [
  path.join("dist-electron", "electron", "preload.js"),
  path.join("dist-electron", "preload.js"),
];

fs.mkdirSync(path.dirname(destination), { recursive: true });
fs.copyFileSync(source, destination);

for (const staleFile of staleFiles) {
  if (fs.existsSync(staleFile)) {
    fs.unlinkSync(staleFile);
  }
}
