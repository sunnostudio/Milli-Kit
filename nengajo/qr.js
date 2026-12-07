/* =========================================================
   QR encoder — Byte mode / EC level L / version 1–10
   お正月.html の自前実装を検証して移植。
   ========================================================= */
"use strict";

window.QREncoder = (function () {
  const EXP = new Uint8Array(512), LOG = new Uint8Array(256);
  (function () {
    let x = 1;
    for (let i = 0; i < 255; i++) { EXP[i] = x; LOG[x] = i; x <<= 1; if (x & 0x100) x ^= 0x11D; }
    for (let i = 255; i < 512; i++) EXP[i] = EXP[i - 255];
  })();
  const gmul = (a, b) => (a === 0 || b === 0) ? 0 : EXP[LOG[a] + LOG[b]];

  // version: [ecCodewordsPerBlock, [[numBlocks, dataCodewords], ...]]
  const RS = {
    1: [7, [[1, 19]]], 2: [10, [[1, 34]]], 3: [15, [[1, 55]]], 4: [20, [[1, 80]]],
    5: [26, [[1, 108]]], 6: [18, [[2, 68]]], 7: [20, [[2, 78]]], 8: [24, [[2, 97]]],
    9: [30, [[2, 116]]], 10: [18, [[2, 68], [2, 69]]]
  };
  const ALIGN = {
    1: [], 2: [6, 18], 3: [6, 22], 4: [6, 26], 5: [6, 30],
    6: [6, 34], 7: [6, 22, 38], 8: [6, 24, 42], 9: [6, 26, 46], 10: [6, 28, 50]
  };

  function rsGenPoly(n) {
    let p = [1];
    for (let i = 0; i < n; i++) {
      const q = new Array(p.length + 1).fill(0);
      for (let j = 0; j < p.length; j++) {
        q[j] ^= p[j];
        q[j + 1] ^= gmul(p[j], EXP[i]);
      }
      p = q;
    }
    return p;
  }
  function rsEncode(data, n) {
    const gen = rsGenPoly(n);
    const res = new Array(data.length + n).fill(0);
    for (let i = 0; i < data.length; i++) res[i] = data[i];
    for (let i = 0; i < data.length; i++) {
      const c = res[i];
      if (c !== 0) for (let j = 0; j < gen.length; j++) res[i + j] ^= gmul(gen[j], c);
    }
    return res.slice(data.length);
  }

  function formatBits(mask) {
    const data = (1 << 3) | mask; // EC level L = 01
    let rem = data;
    for (let i = 0; i < 10; i++) rem = (rem << 1) ^ ((rem >>> 9) * 0x537);
    return ((data << 10) | rem) ^ 0x5412;
  }
  function versionBits(v) {
    let rem = v;
    for (let i = 0; i < 12; i++) rem = (rem << 1) ^ ((rem >>> 11) * 0x1F25);
    return (v << 12) | rem;
  }
  function maskFn(m, r, c) {
    switch (m) {
      case 0: return (r + c) % 2 === 0;
      case 1: return r % 2 === 0;
      case 2: return c % 3 === 0;
      case 3: return (r + c) % 3 === 0;
      case 4: return (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0;
      case 5: return ((r * c) % 2 + (r * c) % 3) === 0;
      case 6: return (((r * c) % 2 + (r * c) % 3) % 2) === 0;
      case 7: return (((r + c) % 2 + (r * c) % 3) % 2) === 0;
    }
  }

  function placeFormat(mm, size, mask) {
    const bits = formatBits(mask);
    const b = i => ((bits >>> i) & 1) === 1;
    for (let i = 0; i <= 5; i++) mm[i][8] = b(i);
    mm[7][8] = b(6); mm[8][8] = b(7); mm[8][7] = b(8);
    for (let i = 9; i < 15; i++) mm[8][14 - i] = b(i);
    for (let i = 0; i < 8; i++) mm[8][size - 1 - i] = b(i);
    for (let i = 8; i < 15; i++) mm[size - 15 + i][8] = b(i);
    mm[size - 8][8] = true;
  }
  function placeVersion(mm, size, version) {
    const bits = versionBits(version);
    for (let i = 0; i < 18; i++) {
      const bit = ((bits >>> i) & 1) === 1;
      const a = size - 11 + (i % 3), b = Math.floor(i / 3);
      mm[b][a] = bit;
      mm[a][b] = bit;
    }
  }

  function penalty(m, size) {
    let p = 0;
    for (let r = 0; r < size; r++) {
      let run = 1;
      for (let c = 1; c < size; c++) {
        if (m[r][c] === m[r][c - 1]) run++;
        else { if (run >= 5) p += 3 + (run - 5); run = 1; }
      }
      if (run >= 5) p += 3 + (run - 5);
    }
    for (let c = 0; c < size; c++) {
      let run = 1;
      for (let r = 1; r < size; r++) {
        if (m[r][c] === m[r - 1][c]) run++;
        else { if (run >= 5) p += 3 + (run - 5); run = 1; }
      }
      if (run >= 5) p += 3 + (run - 5);
    }
    for (let r = 0; r < size - 1; r++)
      for (let c = 0; c < size - 1; c++) {
        const v = m[r][c];
        if (v === m[r][c + 1] && v === m[r + 1][c] && v === m[r + 1][c + 1]) p += 3;
      }
    const p1 = [1, 0, 1, 1, 1, 0, 1, 0, 0, 0, 0];
    const p2 = [0, 0, 0, 0, 1, 0, 1, 1, 1, 0, 1];
    const scan = get => {
      for (let i = 0; i + 11 <= size; i++) {
        let a = true, b = true;
        for (let j = 0; j < 11; j++) {
          const v = get(i + j);
          if (v !== (p1[j] === 1)) a = false;
          if (v !== (p2[j] === 1)) b = false;
        }
        if (a) p += 40;
        if (b) p += 40;
      }
    };
    for (let r = 0; r < size; r++) scan(c => m[r][c]);
    for (let c = 0; c < size; c++) scan(r => m[r][c]);
    let dark = 0;
    for (let r = 0; r < size; r++) for (let c = 0; c < size; c++) if (m[r][c]) dark++;
    p += Math.floor(Math.abs(dark / (size * size) * 100 - 50) / 5) * 10;
    return p;
  }

  const cache = new Map();

  function encode(text) {
    if (cache.has(text)) return cache.get(text);
    const bytes = new TextEncoder().encode(text);

    let version = 0, ecPerBlock = 0, groups = null;
    for (let v = 1; v <= 10; v++) {
      const [ec, g] = RS[v];
      const cap = g.reduce((s, [n, d]) => s + n * d, 0);
      const lenBits = v < 10 ? 8 : 16;
      if (4 + lenBits + bytes.length * 8 <= cap * 8) { version = v; ecPerBlock = ec; groups = g; break; }
    }
    if (!version) throw new Error("QRのデータが長すぎます");

    const dataCap = groups.reduce((s, [n, d]) => s + n * d, 0);
    const bits = [];
    const push = (val, len) => { for (let i = len - 1; i >= 0; i--) bits.push((val >>> i) & 1); };

    push(4, 4);
    push(bytes.length, version < 10 ? 8 : 16);
    for (const b of bytes) push(b, 8);

    const capBits = dataCap * 8;
    const term = Math.min(4, capBits - bits.length);
    for (let i = 0; i < term; i++) bits.push(0);
    while (bits.length % 8 !== 0) bits.push(0);

    const dataCw = [];
    for (let i = 0; i < bits.length; i += 8) {
      let b = 0;
      for (let j = 0; j < 8; j++) b = (b << 1) | bits[i + j];
      dataCw.push(b);
    }
    let pi = 0;
    while (dataCw.length < dataCap) dataCw.push(pi++ % 2 ? 0x11 : 0xEC);

    const blocks = [], ecBlocks = [];
    let idx = 0;
    for (const [n, d] of groups) {
      for (let i = 0; i < n; i++) {
        const blk = dataCw.slice(idx, idx + d); idx += d;
        blocks.push(blk);
        ecBlocks.push(rsEncode(blk, ecPerBlock));
      }
    }
    const out = [];
    const maxData = Math.max(...blocks.map(b => b.length));
    for (let i = 0; i < maxData; i++) for (const b of blocks) if (i < b.length) out.push(b[i]);
    for (let i = 0; i < ecPerBlock; i++) for (const b of ecBlocks) out.push(b[i]);

    const size = version * 4 + 17;
    const mod = Array.from({ length: size }, () => new Array(size).fill(false));
    const fn = Array.from({ length: size }, () => new Array(size).fill(false));

    for (let i = 0; i < size; i++) {
      mod[6][i] = i % 2 === 0; fn[6][i] = true;
      mod[i][6] = i % 2 === 0; fn[i][6] = true;
    }
    const finder = (r, c) => {
      for (let i = -1; i <= 7; i++) for (let j = -1; j <= 7; j++) {
        const rr = r + i, cc = c + j;
        if (rr < 0 || rr >= size || cc < 0 || cc >= size) continue;
        const on = (i >= 0 && i <= 6 && j >= 0 && j <= 6) &&
          (i === 0 || i === 6 || j === 0 || j === 6 || (i >= 2 && i <= 4 && j >= 2 && j <= 4));
        mod[rr][cc] = on; fn[rr][cc] = true;
      }
    };
    finder(0, 0); finder(0, size - 7); finder(size - 7, 0);

    const ap = ALIGN[version];
    for (let i = 0; i < ap.length; i++) for (let j = 0; j < ap.length; j++) {
      if ((i === 0 && j === 0) || (i === 0 && j === ap.length - 1) || (i === ap.length - 1 && j === 0)) continue;
      const r = ap[i], c = ap[j];
      for (let dr = -2; dr <= 2; dr++) for (let dc = -2; dc <= 2; dc++) {
        mod[r + dr][c + dc] = Math.max(Math.abs(dr), Math.abs(dc)) !== 1;
        fn[r + dr][c + dc] = true;
      }
    }

    for (let i = 0; i < 9; i++) { fn[8][i] = true; fn[i][8] = true; }
    for (let i = 0; i < 8; i++) { fn[8][size - 1 - i] = true; fn[size - 1 - i][8] = true; }
    fn[size - 8][8] = true;

    if (version >= 7) {
      for (let i = 0; i < 6; i++) for (let j = 0; j < 3; j++) {
        fn[i][size - 11 + j] = true;
        fn[size - 11 + j][i] = true;
      }
    }

    let bi = 0;
    const totalBits = out.length * 8;
    for (let right = size - 1; right >= 1; right -= 2) {
      if (right === 6) right = 5;
      for (let vert = 0; vert < size; vert++) {
        for (let j = 0; j < 2; j++) {
          const x = right - j;
          const upward = ((right + 1) & 2) === 0;
          const y = upward ? size - 1 - vert : vert;
          if (!fn[y][x] && bi < totalBits) {
            mod[y][x] = ((out[bi >> 3] >>> (7 - (bi & 7))) & 1) === 1;
            bi++;
          }
        }
      }
    }

    let best = null, bestScore = Infinity;
    for (let m = 0; m < 8; m++) {
      const mm = mod.map(r => r.slice());
      for (let r = 0; r < size; r++) for (let c = 0; c < size; c++) {
        if (!fn[r][c] && maskFn(m, r, c)) mm[r][c] = !mm[r][c];
      }
      placeFormat(mm, size, m);
      if (version >= 7) placeVersion(mm, size, version);
      const sc = penalty(mm, size);
      if (sc < bestScore) { bestScore = sc; best = mm; }
    }
    cache.set(text, best);
    return best;
  }

  return { encode };
})();
