/**
 * 极简零依赖 QR Code SVG 生成器（ISO/IEC 18004，Byte 模式，ECC Level L，Version 1–10）
 * 纯 TypeScript + Web API（TextEncoder / btoa），100% 兼容 Cloudflare Workers，用于后台 TOTP 绑定。
 */
import { bytesToBase64 } from './crypto.js';

type QrSpec = readonly [dataCw: number, ecCw: number, numBlocks: number, align: readonly number[]];

const SPECS: Record<number, QrSpec> = {
  1: [19, 7, 1, []],
  2: [34, 10, 1, [6, 18]],
  3: [55, 15, 1, [6, 22]],
  4: [80, 20, 1, [6, 26]],
  5: [108, 26, 1, [6, 30]],
  6: [136, 18, 2, [6, 34]],
  7: [156, 20, 2, [6, 22, 38]],
  8: [194, 24, 2, [6, 24, 42]],
  9: [232, 30, 2, [6, 26, 46]],
  10: [274, 18, 4, [6, 28, 50]],
};

const GF_EXP = new Uint8Array(512);
const GF_LOG = new Uint8Array(256);

(() => {
  let x = 1;
  for (let i = 0; i < 255; i++) {
    GF_EXP[i] = x;
    GF_LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i++) {
    GF_EXP[i] = GF_EXP[i - 255]!;
  }
})();

function gfMul(a: number, b: number): number {
  if (a === 0 || b === 0) return 0;
  return GF_EXP[GF_LOG[a]! + GF_LOG[b]!]!;
}

function rsGenerator(degree: number): number[] {
  let poly = [1];
  for (let i = 0; i < degree; i++) {
    const next = new Array<number>(poly.length + 1).fill(0);
    const factor = GF_EXP[i]!;
    for (let j = 0; j < poly.length; j++) {
      next[j]! ^= poly[j]!;
      next[j + 1]! ^= gfMul(poly[j]!, factor);
    }
    poly = next;
  }
  return poly;
}

function rsRemainder(data: number[], ecCount: number): number[] {
  const gen = rsGenerator(ecCount);
  const buf = [...data, ...new Array<number>(ecCount).fill(0)];
  for (let i = 0; i < data.length; i++) {
    const coef = buf[i]!;
    if (coef !== 0) {
      for (let j = 0; j <= ecCount; j++) {
        buf[i + j]! ^= gfMul(gen[j]!, coef);
      }
    }
  }
  return buf.slice(data.length);
}

function chooseVersion(byteLen: number): number {
  for (let ver = 1; ver <= 10; ver++) {
    const spec = SPECS[ver]!;
    const headerBits = 4 + (ver <= 9 ? 8 : 16);
    const maxBytes = Math.floor((spec[0] * 8 - headerBits) / 8);
    if (byteLen <= maxBytes) return ver;
  }
  throw new Error('二维码内容过长');
}

function formatInfoBits(ecBits: number, mask: number): number {
  const data = (ecBits << 3) | mask;
  let rem = data << 10;
  for (let i = 14; i >= 10; i--) {
    if ((rem >> i) & 1) rem ^= 0x537 << (i - 10);
  }
  return ((data << 10) | rem) ^ 0x5412;
}

function versionInfoBits(version: number): number {
  let rem = version << 12;
  for (let i = 17; i >= 12; i--) {
    if ((rem >> i) & 1) rem ^= 0x1f25 << (i - 12);
  }
  return (version << 12) | rem;
}

function encodeMatrix(text: string): boolean[][] {
  const bytes = new TextEncoder().encode(text);
  const ver = chooseVersion(bytes.length);
  const [dataCw, ecCw, numBlocks, alignPos] = SPECS[ver]!;

  // 1. 位流（Byte 模式 0100）
  let bits = '0100' + bytes.length.toString(2).padStart(ver <= 9 ? 8 : 16, '0');
  for (let i = 0; i < bytes.length; i++) {
    bits += bytes[i]!.toString(2).padStart(8, '0');
  }
  const totalBits = dataCw * 8;
  bits += '0'.repeat(Math.min(4, totalBits - bits.length));
  if (bits.length % 8 !== 0) {
    bits += '0'.repeat(8 - (bits.length % 8));
  }
  const cw: number[] = [];
  for (let i = 0; i < bits.length; i += 8) {
    cw.push(parseInt(bits.slice(i, i + 8), 2));
  }
  const padBytes = [0xec, 0x11];
  let pIdx = 0;
  while (cw.length < dataCw) {
    cw.push(padBytes[pIdx++ % 2]!);
  }

  // 2. 分块 RS ECC + 交错
  const baseBlockLen = Math.floor(dataCw / numBlocks);
  const extraBlocks = dataCw % numBlocks;
  const dataBlocks: number[][] = [];
  const ecBlocks: number[][] = [];
  let offset = 0;
  for (let b = 0; b < numBlocks; b++) {
    const bLen = baseBlockLen + (b >= numBlocks - extraBlocks ? 1 : 0);
    const block = cw.slice(offset, offset + bLen);
    offset += bLen;
    dataBlocks.push(block);
    ecBlocks.push(rsRemainder(block, ecCw));
  }
  const stream: number[] = [];
  const maxDataLen = baseBlockLen + (extraBlocks > 0 ? 1 : 0);
  for (let i = 0; i < maxDataLen; i++) {
    for (const block of dataBlocks) {
      if (i < block.length) stream.push(block[i]!);
    }
  }
  for (let i = 0; i < ecCw; i++) {
    for (const block of ecBlocks) {
      stream.push(block[i]!);
    }
  }
  const bitStr = stream.map((b) => b.toString(2).padStart(8, '0')).join('');

  // 3. 矩阵与功能图形
  const size = 17 + 4 * ver;
  const grid: boolean[][] = Array.from({ length: size }, () => new Array<boolean>(size).fill(false));
  const func: boolean[][] = Array.from({ length: size }, () => new Array<boolean>(size).fill(false));
  const setFunc = (r: number, c: number, dark: boolean) => {
    if (r < 0 || r >= size || c < 0 || c >= size) return;
    grid[r]![c] = dark;
    func[r]![c] = true;
  };

  for (const [tr, tc] of [[0, 0], [0, size - 7], [size - 7, 0]] as const) {
    for (let dr = -1; dr <= 7; dr++) {
      for (let dc = -1; dc <= 7; dc++) {
        const inOuter = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6;
        const dark =
          inOuter &&
          (dr === 0 || dr === 6 || dc === 0 || dc === 6 || (dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4));
        setFunc(tr + dr, tc + dc, dark);
      }
    }
  }

  for (const ar of alignPos) {
    for (const ac of alignPos) {
      if ((ar <= 8 && ac <= 8) || (ar <= 8 && ac >= size - 9) || (ar >= size - 9 && ac <= 8)) {
        continue;
      }
      for (let dr = -2; dr <= 2; dr++) {
        for (let dc = -2; dc <= 2; dc++) {
          setFunc(ar + dr, ac + dc, Math.max(Math.abs(dr), Math.abs(dc)) !== 1);
        }
      }
    }
  }

  for (let i = 8; i < size - 8; i++) {
    setFunc(6, i, i % 2 === 0);
    setFunc(i, 6, i % 2 === 0);
  }
  setFunc(size - 8, 8, true);
  for (let i = 0; i < 9; i++) {
    if (!func[8]![i]) setFunc(8, i, false);
    if (!func[i]![8]) setFunc(i, 8, false);
  }
  for (let i = 0; i < 8; i++) {
    setFunc(8, size - 1 - i, false);
    setFunc(size - 1 - i, 8, false);
  }
  if (ver >= 7) {
    const vBits = versionInfoBits(ver);
    for (let i = 0; i < 18; i++) {
      const dark = ((vBits >> i) & 1) === 1;
      const a = size - 11 + (i % 3);
      const b = Math.floor(i / 3);
      setFunc(a, b, dark);
      setFunc(b, a, dark);
    }
  }

  // 4. 蛇形填充数据位（掩码 0：(r + c) % 2 === 0）
  let bitIdx = 0;
  let up = true;
  for (let col = size - 1; col > 0; col -= 2) {
    if (col === 6) col--;
    for (let step = 0; step < size; step++) {
      const r = up ? size - 1 - step : step;
      for (let j = 0; j < 2; j++) {
        const c = col - j;
        if (func[r]![c]) continue;
        let dark = bitIdx < bitStr.length && bitStr[bitIdx] === '1';
        bitIdx++;
        if ((r + c) % 2 === 0) dark = !dark;
        grid[r]![c] = dark;
      }
    }
    up = !up;
  }

  // 5. ECC-L + 掩码 0 格式信息
  const fmt = formatInfoBits(0b01, 0);
  for (let i = 0; i <= 5; i++) grid[8]![i] = ((fmt >> i) & 1) === 1;
  grid[8]![7] = ((fmt >> 6) & 1) === 1;
  grid[8]![8] = ((fmt >> 7) & 1) === 1;
  grid[7]![8] = ((fmt >> 8) & 1) === 1;
  for (let i = 9; i < 15; i++) grid[14 - i]![8] = ((fmt >> i) & 1) === 1;
  for (let i = 0; i < 8; i++) grid[size - 1 - i]![8] = ((fmt >> i) & 1) === 1;
  for (let i = 8; i < 15; i++) grid[8]![size - 15 + i] = ((fmt >> i) & 1) === 1;

  return grid;
}

export function renderQrSvg(text: string, quiet = 2): string {
  const grid = encodeMatrix(text);
  const size = grid.length;
  const dim = size + quiet * 2;
  const paths: string[] = [];
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (grid[r]![c]) {
        paths.push(`M${c + quiet},${r + quiet}h1v1h-1z`);
      }
    }
  }
  return `<?xml version="1.0" encoding="UTF-8"?><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${dim} ${dim}" width="168" height="168" shape-rendering="crispEdges"><rect width="${dim}" height="${dim}" fill="#ffffff"/><path d="${paths.join('')}" fill="#1b1a18"/></svg>`;
}

export function renderQrDataUri(text: string): string {
  const svg = renderQrSvg(text);
  const bytes = new TextEncoder().encode(svg);
  return `data:image/svg+xml;base64,${bytesToBase64(bytes)}`;
}
