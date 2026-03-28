/**
 * Build script for the RoleForge Chrome extension.
 *
 * Uses esbuild to bundle TypeScript into JS files that Chrome can load.
 * Copies static assets (manifest, HTML, CSS, icons) to dist/.
 */

import * as esbuild from "esbuild";
import { copyFileSync, mkdirSync, existsSync, readdirSync, writeFileSync } from "fs";
import { join, dirname } from "path";

const isWatch = process.argv.includes("--watch");
const outdir = "dist";

// Ensure output directories exist
for (const dir of [
  outdir,
  join(outdir, "content"),
  join(outdir, "background"),
  join(outdir, "popup"),
  join(outdir, "assets"),
]) {
  if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
}

// Copy static files
function copyStatic() {
  // Manifest
  copyFileSync("manifest.json", join(outdir, "manifest.json"));

  // Popup HTML + CSS
  copyFileSync("src/popup/index.html", join(outdir, "popup/index.html"));
  copyFileSync("src/popup/popup.css", join(outdir, "popup/popup.css"));

  // Icons (copy any that exist)
  const assetsDir = "src/assets";
  if (existsSync(assetsDir)) {
    for (const file of readdirSync(assetsDir)) {
      copyFileSync(join(assetsDir, file), join(outdir, "assets", file));
    }
  }

  console.log("[build] Static files copied.");
}

// Generate placeholder icons if they don't exist
function ensureIcons() {
  const sizes = [16, 48, 128];
  for (const size of sizes) {
    const path = `src/assets/icon-${size}.png`;
    if (!existsSync(path)) {
      // Create a minimal 1x1 PNG as placeholder
      // (replace with real icons before publishing)
      const png = createMinimalPNG(size);
      const dir = dirname(path);
      if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
      writeFileSync(path, png);
    }
  }
}

/** Create a minimal solid-color PNG buffer. */
function createMinimalPNG(size) {
  // Minimal valid PNG: 8-byte signature + IHDR + IDAT + IEND
  // This creates a 1x1 blue pixel PNG (good enough for dev)
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

  // IHDR chunk (width=1, height=1, bit depth=8, color type=2 RGB)
  const ihdrData = Buffer.alloc(13);
  ihdrData.writeUInt32BE(1, 0); // width
  ihdrData.writeUInt32BE(1, 4); // height
  ihdrData[8] = 8; // bit depth
  ihdrData[9] = 2; // color type (RGB)
  const ihdr = makeChunk("IHDR", ihdrData);

  // IDAT chunk (zlib-compressed single blue pixel)
  // Filter byte (0) + R G B = 0x00 0x25 0x63 0xEB (blue #2563EB)
  // Minimal zlib: 78 01 01 04 00 FB FF 00 25 63 EB 04 1D 01 2A
  const idatData = Buffer.from([
    0x78, 0x01, 0x01, 0x04, 0x00, 0xfb, 0xff, 0x00, 0x25, 0x63, 0xeb, 0x04,
    0x1d, 0x01, 0x2a,
  ]);
  const idat = makeChunk("IDAT", idatData);

  // IEND chunk
  const iend = makeChunk("IEND", Buffer.alloc(0));

  return Buffer.concat([signature, ihdr, idat, iend]);
}

function makeChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const typeB = Buffer.from(type, "ascii");
  const payload = Buffer.concat([typeB, data]);

  // CRC32 of type + data
  let crc = crc32(payload);
  const crcB = Buffer.alloc(4);
  crcB.writeUInt32BE(crc >>> 0);

  return Buffer.concat([len, payload, crcB]);
}

function crc32(buf) {
  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    crc ^= buf[i];
    for (let j = 0; j < 8; j++) {
      crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

// esbuild config — three entry points
const buildOptions = {
  entryPoints: {
    "content/index": "src/content/index.ts",
    "background/service-worker": "src/background/service-worker.ts",
    "popup/popup": "src/popup/popup.ts",
  },
  bundle: true,
  outdir,
  format: "esm",
  target: "chrome120",
  minify: !isWatch,
  sourcemap: isWatch ? "inline" : false,
  logLevel: "info",
};

async function build() {
  await ensureIcons();
  copyStatic();

  if (isWatch) {
    const ctx = await esbuild.context(buildOptions);
    await ctx.watch();
    console.log("[build] Watching for changes...");
  } else {
    await esbuild.build(buildOptions);
    console.log("[build] Done.");
  }
}

build().catch((err) => {
  console.error(err);
  process.exit(1);
});
