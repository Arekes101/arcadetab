// Renders src/assets/logo.json (a 16x16 pixel grid) to the PNG sizes Chrome needs.
import { readFileSync, writeFileSync } from 'node:fs';
import { crc32, deflateSync } from 'node:zlib';

const root = new URL('../', import.meta.url);
const { palette, rows } = JSON.parse(readFileSync(new URL('src/assets/logo.json', root), 'utf8'));
if (rows.length !== 16 || rows.some((r) => r.length !== 16)) throw new Error('logo must be 16x16');

const chunk = (type, data) => {
  const body = Buffer.concat([Buffer.from(type), data]);
  const out = Buffer.alloc(body.length + 8);
  out.writeUInt32BE(data.length, 0);
  body.copy(out, 4);
  out.writeUInt32BE(crc32(body), body.length + 4);
  return out;
};

for (const size of [16, 32, 48, 128]) {
  const scale = size / 16;
  const raw = Buffer.alloc((size * 4 + 1) * size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const hex = palette[rows[Math.floor(y / scale)][Math.floor(x / scale)]];
      if (!hex) continue;
      const at = y * (size * 4 + 1) + 1 + x * 4;
      raw.writeUInt32BE(((parseInt(hex.slice(1), 16) << 8) | 0xff) >>> 0, at);
    }
  }
  const header = Buffer.alloc(13);
  header.writeUInt32BE(size, 0);
  header.writeUInt32BE(size, 4);
  header.set([8, 6, 0, 0, 0], 8);
  writeFileSync(
    new URL(`public/icons/icon${size}.png`, root),
    Buffer.concat([
      Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
      chunk('IHDR', header),
      chunk('IDAT', deflateSync(raw)),
      chunk('IEND', Buffer.alloc(0)),
    ]),
  );
}
console.log('icons written');
