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

function insideRound(x, y, x0, y0, x1, y1, r) {
  if (x < x0 || y < y0 || x >= x1 || y >= y1) return false;
  const cx = x < x0 + r ? x0 + r : x > x1 - r ? x1 - r : x;
  const cy = y < y0 + r ? y0 + r : y > y1 - r ? y1 - r : y;
  return (x - cx) ** 2 + (y - cy) ** 2 <= r * r;
}

function paint(x, y, size, marginScale) {
  const bg = [27, 25, 21, 255];
  const margin = size * marginScale;
  const gap = size * 0.04;
  const barH = (size - margin * 2 - gap * 2) / 3;
  const colors = [
    [17, 17, 17],
    [216, 199, 163],
    [210, 105, 30],
  ];
  let color = bg;
  for (let i = 0; i < 3; i++) {
    const y0 = margin + i * (barH + gap);
    const x0 = margin;
    const x1 = size - margin;
    const y1 = y0 + barH;
    if (insideRound(x + 0.5, y + 0.5, x0, y0, x1, y1, barH * 0.28)) color = [...colors[i], 255];
  }
  return color;
}

const out = path.resolve("public");
fs.mkdirSync(out, { recursive: true });
const files = [
  ["favicon-32.png", 32, 0.16],
  ["apple-touch-icon.png", 180, 0.16],
  ["pwa-192.png", 192, 0.16],
  ["pwa-512.png", 512, 0.16],
  ["pwa-maskable-512.png", 512, 0.22],
];
for (const [name, size, margin] of files) {
  fs.writeFileSync(path.join(out, name), png(size, (x, y, s) => paint(x, y, s, margin)));
}
console.log("wrote", files.map(([name]) => name).join(", "));
