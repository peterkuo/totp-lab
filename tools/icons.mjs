// Crisp geometric offline 2FA icon: calm pine-green tile with concentric timer ring + keyhole dot.
import { deflateSync, crc32 } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';

function u32(n) {
  const b = Buffer.alloc(4);
  b.writeUInt32BE(n);
  return b;
}

function chunk(type, data) {
  const input = Buffer.concat([Buffer.from(type), data]);
  return Buffer.concat([u32(data.length), input, u32(crc32(input))]);
}

function mix(a, b, t) {
  return Math.round(a + (b - a) * t);
}

// Anti-aliased SDF renderer for a calm Muji-inspired pine-green ring + lock/keyhole symbol.
function sample(nx, ny) {
  const dist = Math.hypot(nx, ny);
  // Outer rounded countdown arc (open at top-right like a ticking 30s ring)
  const angle = Math.atan2(ny, nx); // -PI..PI, 0=right, -PI/2=top
  const ringR = 0.295;
  const halfStroke = 0.042;
  const inGap = angle > -Math.PI * 0.5 && angle < -Math.PI * 0.14;
  const ringAlpha = inGap ? 0 : Math.max(0, Math.min(1, (halfStroke - Math.abs(dist - ringR)) * 42 + 0.5));

  // Center keyhole silhouette (circle head + tapered stem)
  const headDist = Math.hypot(nx, ny + 0.04) - 0.072;
  const stemHalfW = 0.03 + Math.max(0, ny - 0.01) * 0.12;
  const stemInY = Math.max(0.01 - ny, ny - 0.145);
  const stemDist = Math.max(Math.abs(nx) - stemHalfW, stemInY);
  const keyAlpha = Math.max(0, Math.min(1, -Math.min(headDist, stemDist) * 42 + 0.5));

  // Top-right small accent tick dot on the open arc end
  const dotX = Math.cos(-Math.PI * 0.14) * ringR;
  const dotY = Math.sin(-Math.PI * 0.14) * ringR;
  const dotAlpha = Math.max(0, Math.min(1, (0.044 - Math.hypot(nx - dotX, ny - dotY)) * 42 + 0.5));

  return Math.max(ringAlpha, keyAlpha, dotAlpha);
}

const bg = [0x34, 0x57, 0x47];
const fg = [0xf5, 0xf3, 0xec];

mkdirSync('icons', { recursive: true });
for (const n of [180, 192, 512]) {
  const data = Buffer.alloc((n * 3 + 1) * n);
  for (let y = 0; y < n; y++) {
    const rowOffset = y * (n * 3 + 1) + 1;
    for (let x = 0; x < n; x++) {
      // 2x2 supersampling for clean edges
      let alpha = 0;
      for (const oy of [0.25, 0.75]) {
        for (const ox of [0.25, 0.75]) {
          alpha += sample((x + ox) / n - 0.5, (y + oy) / n - 0.5);
        }
      }
      alpha *= 0.25;
      const off = rowOffset + x * 3;
      data[off] = mix(bg[0], fg[0], alpha);
      data[off + 1] = mix(bg[1], fg[1], alpha);
      data[off + 2] = mix(bg[2], fg[2], alpha);
    }
  }
  const png = Buffer.concat([
    Buffer.from('89504e470d0a1a0a', 'hex'),
    chunk('IHDR', Buffer.concat([u32(n), u32(n), Buffer.from([8, 2, 0, 0, 0])])),
    chunk('IDAT', deflateSync(data)),
    chunk('IEND', Buffer.alloc(0))
  ]);
  writeFileSync('icons/app-' + n + '.png', png);
}
