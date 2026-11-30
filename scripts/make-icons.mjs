import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";

function crc32(buf) {
  let c = ~0;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
  }
  return ~c >>> 0;
}

function chunk(type, data) {
  const t = Buffer.from(type);
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([t, data])));
  return Buffer.concat([len, t, data, crc]);
}

function png(size, paint) {
  const raw = Buffer.alloc((size * 4 + 1) * size);
  for (let y = 0; y < size; y++) {
    const row = y * (size * 4 + 1);
    raw[row] = 0;
    for (let x = 0; x < size; x++) {
      const [r, g, b, a] = paint(x, y, size);
      const i = row + 1 + x * 4;
      raw[i] = r;
      raw[i + 1] = g;
      raw[i + 2] = b;
      raw[i + 3] = a;
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk("IHDR", ihdr),
    chunk("IDAT", zlib.deflateSync(raw, { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

const INK = [27, 36, 51];
const IVORY = [239, 230, 216];
const OUTER = [
  [198, 165, 106],
  [184, 92, 56],
  [47, 79, 58],
  [31, 106, 106],
];
const INNER = [
  [247, 243, 234],
  [205, 191, 166],
  [138, 129, 116],
  [58, 70, 90],
];
const BRASS = [141, 112, 68];

function sample(px, py, size, pad) {
  const cx = (size - 1) / 2;
  const cy = (size - 1) / 2;
  const dx = px - cx;
  const dy = py - cy;
  const dist = Math.hypot(dx, dy);
  const reach = (size / 2) * (1 - pad * 2);
  if (dist > reach) return INK;
  const unit = dist / reach;
  if (unit < 0.28) return IVORY;
  if (unit < 0.34) return BRASS;
  let angle = Math.atan2(dy, dx) - -Math.PI / 2;
  if (angle < 0) angle += Math.PI * 2;
  const count = unit > 0.62 ? 4 : 4;
  const slice = (Math.PI * 2) / count;
  const gap = Math.min(0.09, slice * 0.14);
  const index = Math.floor(angle / slice) % count;
  const into = angle - index * slice;
  if (into < gap / 2 || into > slice - gap / 2) return INK;
  return unit > 0.62 ? OUTER[index] : INNER[index];
}

function paint(x, y, size, pad) {
  let r = 0;
  let g = 0;
  let b = 0;
  const n = 4;
  for (let sy = 0; sy < 2; sy++) {
    for (let sx = 0; sx < 2; sx++) {
      const color = sample(x + (sx + 0.5) / 2, y + (sy + 0.5) / 2, size, pad);
      r += color[0];
      g += color[1];
      b += color[2];
    }
  }
  return [(r / n) | 0, (g / n) | 0, (b / n) | 0, 255];
}

const out = path.resolve("public");
fs.mkdirSync(out, { recursive: true });
const files = [
  ["favicon-32.png", 32, 0.04],
  ["apple-touch-icon.png", 180, 0.04],
  ["pwa-192.png", 192, 0.04],
  ["pwa-512.png", 512, 0.04],
  ["pwa-maskable-512.png", 512, 0.12],
];
for (const [name, size, margin] of files) {
  fs.writeFileSync(path.join(out, name), png(size, (x, y, s) => paint(x, y, s, margin)));
}
console.log("wrote", files.map(([name]) => name).join(", "));
