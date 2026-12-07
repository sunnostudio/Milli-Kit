/* =========================================================
   Milli Letter — 年賀状メーカー
   状態管理 / Canvas描画 / 編集 / 出力 / 共有
   ========================================================= */
"use strict";

(function () {
  const D = window.NG_DATA;
  if (!D) { console.error("NG_DATA is missing"); return; }

  const W = D.W;
  const H = D.H;
  const DRAFT_KEY = "milli-nengajo-draft-v2";
  const MAX_HISTORY = 40;

  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => Array.prototype.slice.call((root || document).querySelectorAll(sel));

  const canvas = $("#ngCanvas");
  const ctx = canvas.getContext("2d");
  const canvasShell = $("#canvasShell");
  const canvasBadge = $("#canvasBadge");
  const propsBody = $("#propsBody");
  const selType = $("#selType");
  const layerList = $("#layerList");
  const layerCount = $("#layerCount");
  const templateGrid = $("#templateGrid");
  const patternGrid = $("#patternGrid");
  const paletteList = $("#paletteList");
  const stampGrid = $("#stampGrid");
  const talentGrid = $("#talentGrid");
  const textPresetList = $("#textPresetList");
  const toastEl = $("#toast");
  const saveState = $("#saveState");
  const rightPanel = $("#rightPanel");
  const sheetBackdrop = $("#sheetBackdrop");
  const exportModal = $("#exportModal");
  const imageInput = $("#imageInput");
  const undoBtn = $("#undoBtn");
  const redoBtn = $("#redoBtn");
  const zoomLabel = $("#zoomLabel");
  const guideBtn = $("#guideBtn");

  const state = {
    side: "ura",
    cards: {
      ura: D.initialCard("ura"),
      omote: D.initialCard("omote")
    },
    selectedId: null,
    showGuides: true,
    zoom: 1,
    displayScale: 1,
    history: [],
    historyIndex: -1,
    historyTimer: 0,
    saveTimer: 0,
    toastTimer: 0,
    drag: null,
    snapLines: [],
    templateThumbsReady: false,
    mobile: false,
    lastShellWidth: 0
  };

  const imageCache = new Map();
  const imgEls = new Map();
  const stampCache = new Map();
  const stampEls = new Map();
  const patternCache = new Map();
  let rafId = 0;

  /* ---------------------------------------------------------
     基本ユーティリティ
     --------------------------------------------------------- */
  const clamp = (n, a, b) => Math.min(b, Math.max(a, n));
  const rad = (deg) => deg * Math.PI / 180;
  const deg = (r) => r * 180 / Math.PI;

  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }
  function hexToRgba(hex, alpha) {
    let h = String(hex || "").replace("#", "");
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    if (!/^[0-9a-fA-F]{6}$/.test(h)) return "rgba(0,0,0," + alpha + ")";
    const n = parseInt(h, 16);
    return "rgba(" + ((n >> 16) & 255) + "," + ((n >> 8) & 255) + "," + (n & 255) + "," + alpha + ")";
  }
  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function roundRect(g, x, y, w, h, r) {
    const rr = Math.max(0, Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2));
    g.beginPath();
    g.moveTo(x + rr, y);
    g.lineTo(x + w - rr, y);
    g.quadraticCurveTo(x + w, y, x + w, y + rr);
    g.lineTo(x + w, y + h - rr);
    g.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
    g.lineTo(x + rr, y + h);
    g.quadraticCurveTo(x, y + h, x, y + h - rr);
    g.lineTo(x, y + rr);
    g.quadraticCurveTo(x, y, x + rr, y);
    g.closePath();
  }
  function getPalette(id) {
    return D.PALETTES[id] || D.PALETTES.shu;
  }
  function resolveColor(name, pal) {
    if (!name) return pal.ink;
    if (name.charAt(0) === "#") return name;
    if (name === "white") return "#ffffff";
    if (name === "muted") return hexToRgba(pal.ink, 0.62);
    if (name === "midori") return "#2f6b4f";
    return pal[name] || pal.ink;
  }
  function currentCard() { return state.cards[state.side]; }
  function getItem(id) {
    const card = currentCard();
    for (let i = 0; i < card.items.length; i++) if (card.items[i].id === id) return card.items[i];
    return null;
  }
  function selectedItem() { return state.selectedId ? getItem(state.selectedId) : null; }
  function deepCopy(obj) { return JSON.parse(JSON.stringify(obj)); }

  function toast(msg, isError) {
    toastEl.textContent = msg;
    toastEl.classList.toggle("is-error", !!isError);
    toastEl.classList.add("is-show");
    clearTimeout(state.toastTimer);
    state.toastTimer = setTimeout(function () {
      toastEl.classList.remove("is-show");
    }, 2600);
  }

  /* ---------------------------------------------------------
     画像・スタンプの読み込み
     --------------------------------------------------------- */
  function ensureImage(src) {
    if (!src) return Promise.reject(new Error("no src"));
    if (imageCache.has(src)) return imageCache.get(src);
    const p = new Promise(function (resolve, reject) {
      const img = new Image();
      img.decoding = "async";
      img.onload = function () {
        imgEls.set(src, img);
        scheduleRender();
        resolve(img);
      };
      img.onerror = function () {
        imageCache.delete(src);
        reject(new Error("image load failed: " + src));
      };
      img.src = src;
    });
    imageCache.set(src, p);
    return p;
  }

  function buildStampUrl(stamp, colorName, pal) {
    if (stamp && stamp.src) return stamp.src;
    const main = resolveColor(colorName, pal);
    return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(
      stamp.svg
        .replace(/<svg /, '<svg width="512" height="512" ')
        .replace(/\{c\}/g, main)
        .replace(/\{a\}/g, pal.gold)
        .replace(/\{i\}/g, pal.ink)
        .replace(/\{w\}/g, "#fff9ef")
    );
  }
  function ensureStamp(stampId, colorName, pal) {
    const stamp = D.STAMP_MAP[stampId];
    if (!stamp) return null;
    const key = stampId + "|" + pal.id + "|" + colorName;
    if (stampCache.has(key)) return stampCache.get(key);
    const url = buildStampUrl(stamp, colorName, pal);
    const p = new Promise(function (resolve, reject) {
      const img = new Image();
      img.onload = function () {
        stampEls.set(key, img);
        scheduleRender();
        resolve(img);
      };
      img.onerror = function () { reject(new Error("stamp load failed")); };
      img.src = url;
    });
    stampCache.set(key, p);
    return p;
  }
  function stampKey(item, pal) { return item.stampId + "|" + pal.id + "|" + item.color; }

  function preloadCardImages(card) {
    const jobs = [];
    card.items.forEach(function (it) {
      if (it.type === "image" && it.src) jobs.push(ensureImage(it.src).catch(function () {}));
      if (it.type === "stamp") {
        const p = getPalette(card.palette);
        const pr = ensureStamp(it.stampId, it.color, p);
        if (pr) jobs.push(pr.catch(function () {}));
      }
    });
    return Promise.all(jobs);
  }

  /* ---------------------------------------------------------
     背景パターン
     --------------------------------------------------------- */
  function drawPatternInto(g, pal, pattern) {
    g.save();
    g.fillStyle = pal.paper;
    g.fillRect(0, 0, W, H);

    if (pattern === "washi") {
      const rng = mulberry32(20270101);
      g.strokeStyle = hexToRgba(pal.pattern, 0.28);
      g.lineWidth = 0.8;
      for (let i = 0; i < 120; i++) {
        const x = rng() * W, y = rng() * H, len = 8 + rng() * 34;
        const a = (rng() - 0.5) * 0.7;
        g.beginPath();
        g.moveTo(x, y);
        g.quadraticCurveTo(x + Math.cos(a) * len * 0.5 + (rng() - 0.5) * 4, y + Math.sin(a) * len * 0.5, x + Math.cos(a) * len, y + Math.sin(a) * len);
        g.stroke();
      }
      g.fillStyle = hexToRgba(pal.bg, 0.35);
      g.fillRect(0, 0, W, H);
    } else if (pattern === "asanoha") {
      const step = 58;
      const rh = step * 0.87;
      g.strokeStyle = hexToRgba(pal.pattern, 0.5);
      g.lineWidth = 1;
      for (let row = -1; row * rh < H + step; row++) {
        const y = row * rh;
        for (let col = -1; col * step < W + step; col++) {
          const x = col * step + (row % 2 ? step / 2 : 0);
          const r = step * 0.52;
          g.beginPath();
          for (let k = 0; k < 6; k++) {
            const a = -Math.PI / 2 + k * Math.PI / 3;
            const px = x + Math.cos(a) * r, py = y + Math.sin(a) * r;
            if (k === 0) g.moveTo(px, py); else g.lineTo(px, py);
          }
          g.closePath();
          g.stroke();
          g.beginPath();
          for (let k = 0; k < 6; k++) {
            const a = -Math.PI / 2 + k * Math.PI / 3;
            g.moveTo(x, y);
            g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
          }
          g.stroke();
        }
      }
    } else if (pattern === "seigaiha") {
      const r = 44, sx = 82, sy = 34;
      g.strokeStyle = hexToRgba(pal.pattern, 0.46);
      g.lineWidth = 1.3;
      for (let row = -1; row * sy < H + r; row++) {
        const y = row * sy;
        const off = row % 2 ? sx / 2 : 0;
        for (let col = -1; col * sx < W + sx; col++) {
          const x = col * sx + off;
          for (let k = 1; k <= 3; k++) {
            g.beginPath();
            g.arc(x, y, r * k / 3, Math.PI, Math.PI * 2);
            g.stroke();
          }
        }
      }
    } else if (pattern === "ichimatsu") {
      const s = 52;
      g.fillStyle = hexToRgba(pal.pattern, 0.34);
      for (let y = 0; y < H; y += s) {
        for (let x = 0; x < W; x += s) {
          if (((x / s) + (y / s)) % 2 === 0) g.fillRect(x, y, s, s);
        }
      }
    } else if (pattern === "shippo") {
      const s = 78;
      g.strokeStyle = hexToRgba(pal.pattern, 0.5);
      g.lineWidth = 1.2;
      for (let y = -s; y < H + s; y += s) {
        for (let x = -s; x < W + s; x += s) {
          g.beginPath(); g.arc(x, y, s * 0.52, 0, Math.PI * 2); g.stroke();
          g.beginPath(); g.arc(x + s / 2, y + s / 2, s * 0.52, 0, Math.PI * 2); g.stroke();
        }
      }
    } else if (pattern === "gold") {
      const rng = mulberry32(777);
      const grad = g.createLinearGradient(0, 0, W, H);
      grad.addColorStop(0, pal.paper);
      grad.addColorStop(0.45, pal.sub);
      grad.addColorStop(1, pal.paper);
      g.fillStyle = grad;
      g.fillRect(0, 0, W, H);
      for (let i = 0; i < 8; i++) {
        const x = rng() * W, y = rng() * H, r = 70 + rng() * 150;
        const rg = g.createRadialGradient(x, y, 0, x, y, r);
        rg.addColorStop(0, hexToRgba(pal.gold, 0.16));
        rg.addColorStop(1, hexToRgba(pal.gold, 0));
        g.fillStyle = rg;
        g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
      }
      g.fillStyle = hexToRgba(pal.gold, 0.5);
      for (let i = 0; i < 240; i++) {
        const x = rng() * W, y = rng() * H, s = 0.6 + rng() * 2.2;
        g.globalAlpha = 0.25 + rng() * 0.55;
        g.fillRect(x, y, s, s * (0.6 + rng()));
      }
      g.globalAlpha = 1;
    } else if (pattern === "sunrise") {
      const grad = g.createLinearGradient(0, 0, 0, H);
      grad.addColorStop(0, pal.bg);
      grad.addColorStop(0.45, pal.paper);
      grad.addColorStop(1, pal.sub);
      g.fillStyle = grad;
      g.fillRect(0, 0, W, H);
      const cx = W * 0.72, cy = H * 0.28;
      const rg = g.createRadialGradient(cx, cy, 10, cx, cy, 250);
      rg.addColorStop(0, hexToRgba(pal.gold, 0.5));
      rg.addColorStop(0.45, hexToRgba(pal.gold, 0.18));
      rg.addColorStop(1, hexToRgba(pal.gold, 0));
      g.fillStyle = rg;
      g.fillRect(0, 0, W, H);
      g.fillStyle = hexToRgba(pal.gold, 0.4);
      g.beginPath(); g.arc(cx, cy, 74, 0, Math.PI * 2); g.fill();
      g.strokeStyle = hexToRgba(pal.gold, 0.35);
      g.lineWidth = 2;
      for (let k = 1; k <= 4; k++) {
        g.beginPath(); g.arc(cx, cy, 90 + k * 24, Math.PI * 0.15, Math.PI * 0.85); g.stroke();
      }
      g.strokeStyle = hexToRgba(pal.pattern, 0.4);
      g.lineWidth = 1.4;
      for (let i = 0; i < 10; i++) {
        const y = 560 + i * 46;
        g.beginPath();
        g.moveTo(0, y);
        g.bezierCurveTo(W * 0.3, y - 16, W * 0.6, y + 16, W, y - 4);
        g.stroke();
      }
    } else if (pattern === "kasumi") {
      g.fillStyle = hexToRgba(pal.bg, 0.45);
      g.fillRect(0, 0, W, H);
      g.strokeStyle = hexToRgba(pal.pattern, 0.42);
      g.lineWidth = 22;
      g.lineCap = "round";
      for (let i = 0; i < 9; i++) {
        const y = 90 + i * 112;
        g.beginPath();
        g.moveTo(-30, y);
        g.bezierCurveTo(W * 0.22, y - 30, W * 0.38, y + 26, W * 0.58, y - 6);
        g.bezierCurveTo(W * 0.76, y - 30, W * 0.9, y + 18, W + 30, y - 8);
        g.stroke();
      }
    } else if (pattern === "suira") {
      g.strokeStyle = hexToRgba(pal.pattern, 0.55);
      g.lineWidth = 2;
      for (let i = 0; i < 16; i++) {
        const y = 20 + i * 66;
        g.beginPath();
        g.moveTo(-20, y);
        for (let x = -20; x < W + 40; x += 40) {
          g.quadraticCurveTo(x + 10, y - 18, x + 20, y);
          g.quadraticCurveTo(x + 30, y + 18, x + 40, y);
        }
        g.stroke();
      }
    } else if (pattern === "gradient") {
      const grad = g.createLinearGradient(0, 0, W, H);
      grad.addColorStop(0, pal.bg);
      grad.addColorStop(0.5, pal.sub);
      grad.addColorStop(1, pal.paper);
      g.fillStyle = grad;
      g.fillRect(0, 0, W, H);
      const rg = g.createRadialGradient(W * 0.3, H * 0.25, 0, W * 0.3, H * 0.25, 480);
      rg.addColorStop(0, hexToRgba(pal.bright, 0.22));
      rg.addColorStop(1, hexToRgba(pal.bright, 0));
      g.fillStyle = rg;
      g.fillRect(0, 0, W, H);
    } else {
      g.fillStyle = pal.paper;
      g.fillRect(0, 0, W, H);
    }
    g.restore();
  }

  function paintPattern(g, card, fresh) {
    const pal = getPalette(card.palette);
    const pattern = card.pattern || "plain";
    if (fresh) {
      drawPatternInto(g, pal, pattern);
      return;
    }
    const key = pal.id + "|" + pattern;
    let off = patternCache.get(key);
    if (!off) {
      off = document.createElement("canvas");
      off.width = W;
      off.height = H;
      drawPatternInto(off.getContext("2d"), pal, pattern);
      if (patternCache.size > 12) {
        const first = patternCache.keys().next().value;
        patternCache.delete(first);
      }
      patternCache.set(key, off);
    }
    g.drawImage(off, 0, 0, W, H);
  }

  function paintPostalMarks(g, pal) {
    g.save();
    g.strokeStyle = hexToRgba(pal.ink, 0.32);
    g.lineWidth = 1.2;
    const mark = function (x, y) {
      g.beginPath();
      g.moveTo(x - 9, y); g.lineTo(x + 9, y);
      g.moveTo(x, y - 9); g.lineTo(x, y + 9);
      g.stroke();
    };
    mark(18, H / 2);
    mark(W - 18, H / 2);
    g.restore();
  }
  /* ---------------------------------------------------------
     テキスト描画
     --------------------------------------------------------- */
  function fontStack(fontId) {
    return (D.FONTS[fontId] || D.FONTS.mincho).stack;
  }
  function setFont(g, item) {
    const weight = item.weight || 600;
    const size = item.size || 30;
    g.font = weight + " " + size + "px " + fontStack(item.font);
  }
  function textLines(g, item, size) {
    const ls = item.letterSpacing || 0;
    const lines = [];
    String(item.text == null ? "" : item.text).split("\n").forEach(function (seg) {
      if (!seg) { lines.push(""); return; }
      const chars = Array.from(seg);
      let cur = "";
      chars.forEach(function (ch) {
        const test = cur + ch;
        const width = g.measureText(test).width + Math.max(0, Array.from(test).length - 1) * ls;
        if (cur && width > item.w) { lines.push(cur); cur = ch; }
        else cur = test;
      });
      lines.push(cur);
    });
    return lines;
  }
  function drawSpacedLine(g, line, x, y, ls, align, boxW, size) {
    const chars = Array.from(line);
    if (!chars.length) return;
    let width = 0;
    const widths = chars.map(function (ch) { const w = g.measureText(ch).width; width += w; return w; });
    width += Math.max(0, chars.length - 1) * ls;
    let sx = x;
    if (align === "center") sx = x + (boxW - width) / 2;
    else if (align === "right") sx = x + boxW - width;
    let cx = sx;
    g.textAlign = "left";
    g.textBaseline = "top";
    for (let i = 0; i < chars.length; i++) {
      g.fillText(chars[i], cx, y);
      cx += widths[i] + ls;
    }
  }
  function drawTextItem(g, item, pal) {
    const color = resolveColor(item.autoColor === false && item.customColor ? item.customColor : item.color, pal);
    g.save();
    g.fillStyle = color;
    setFont(g, item);
    const size = item.size || 30;
    const lineHeight = item.lineHeight || 1.6;
    const ls = item.letterSpacing || 0;
    const align = item.align || "left";

    if (!item.vertical) {
      const lines = textLines(g, item, size);
      const lineH = size * lineHeight;
      const pad = (lineH - size) * 0.36;
      const maxLines = Math.max(1, Math.floor((item.h + pad * 2) / lineH));
      lines.slice(0, maxLines).forEach(function (line, i) {
        drawSpacedLine(g, line, item.x, item.y + i * lineH + pad, ls, align, item.w, size);
      });
    } else {
      const rawLines = String(item.text == null ? "" : item.text).split("\n").map(function (s) { return Array.from(s); });
      let eff = size;
      let cols = [];
      let charAdv = eff * lineHeight + ls;
      let colGap = eff * 1.6;
      const build = function (sz) {
        charAdv = sz * lineHeight + ls;
        const cap = Math.max(1, Math.floor(item.h / charAdv));
        cols = [];
        rawLines.forEach(function (line) {
          if (!line.length) { cols.push([]); return; }
          for (let i = 0; i < line.length; i += cap) cols.push(line.slice(i, i + cap));
        });
        colGap = sz * 1.6;
      };
      build(eff);
      let guard = 0;
      while (cols.length * colGap > item.w && guard < 8) {
        eff = Math.max(8, eff * 0.92);
        build(eff);
        guard++;
      }
      let blockLeft = item.x;
      if (align === "center") blockLeft = item.x + (item.w - cols.length * colGap) / 2;
      else if (align === "right") blockLeft = item.x + item.w - cols.length * colGap;
      g.font = (item.weight || 600) + " " + eff + "px " + fontStack(item.font);
      g.textAlign = "center";
      g.textBaseline = "middle";
      const rotateSet = "ー〜～―…‥";
      cols.forEach(function (col, ci) {
        const cx = blockLeft + (cols.length - 1 - ci) * colGap + colGap / 2;
        col.forEach(function (ch, ri) {
          const cy = item.y + charAdv / 2 + ri * charAdv;
          if (rotateSet.indexOf(ch) >= 0) {
            g.save();
            g.translate(cx, cy);
            g.rotate(Math.PI / 2);
            g.fillText(ch, 0, 0);
            g.restore();
          } else {
            g.fillText(ch, cx, cy);
          }
        });
      });
    }
    g.restore();
  }

  function drawStampItem(g, item, pal) {
    g.save();
    const meta = D.STAMP_MAP[item.stampId] || {};
    const key = stampKey(item, pal);
    const img = stampEls.get(key);
    if (!stampEls.has(key)) {
      const p = ensureStamp(item.stampId, item.color, pal);
      if (p) p.catch(function () {});
    }
    if (img) {
      const isLogo = !!meta.logo;
      const pad = isLogo ? Math.max(5, Math.min(item.w, item.h) * 0.075) : 0;
      if (isLogo) {
        g.fillStyle = "#fffdf8";
        roundRect(g, item.x, item.y, item.w, item.h, Math.min(item.w, item.h) * 0.08);
        g.fill();
        g.strokeStyle = hexToRgba(pal.ink, 0.08);
        g.lineWidth = 1;
        roundRect(g, item.x + 0.5, item.y + 0.5, item.w - 1, item.h - 1, Math.min(item.w, item.h) * 0.08);
        g.stroke();
      }
      const boxW = item.w - pad * 2, boxH = item.h - pad * 2;
      const fit = Math.min(boxW / img.width, boxH / img.height);
      const dw = img.width * fit, dh = img.height * fit;
      g.drawImage(img, item.x + (item.w - dw) / 2, item.y + (item.h - dh) / 2, dw, dh);
    } else {
      g.strokeStyle = hexToRgba(pal.pattern, 0.55);
      g.setLineDash([4, 4]);
      g.lineWidth = 1;
      roundRect(g, item.x, item.y, item.w, item.h, 8);
      g.stroke();
      g.setLineDash([]);
    }
    g.restore();
  }

  function luminance(hex) {
    const h = String(hex || "").replace("#", "");
    if (!/^[0-9a-fA-F]{6}$/.test(h)) return 0.5;
    const n = parseInt(h, 16);
    const r = ((n >> 16) & 255) / 255, g2 = ((n >> 8) & 255) / 255, b = (n & 255) / 255;
    return 0.2126 * r + 0.7152 * g2 + 0.0722 * b;
  }
  function drawSealItem(g, item, pal) {
    const color = resolveColor(item.color, pal);
    const textColor = item.textColor || (luminance(color) > 0.55 ? "#2b2521" : "#fff7ec");
    g.save();
    roundRect(g, item.x, item.y, item.w, item.h, Math.min(item.w, item.h) * 0.14);
    g.fillStyle = color;
    g.fill();
    const inner = Math.max(2, Math.min(item.w, item.h) * 0.055);
    roundRect(g, item.x + inner, item.y + inner, item.w - inner * 2, item.h - inner * 2, Math.min(item.w, item.h) * 0.1);
    g.strokeStyle = hexToRgba("#ffffff", 0.55);
    g.lineWidth = Math.max(1, Math.min(item.w, item.h) * 0.018);
    g.stroke();
    g.fillStyle = textColor;
    g.textAlign = "center";
    g.textBaseline = "middle";
    const chars = Array.from(item.text || "寿");
    const size = Math.min(item.w, item.h) * (chars.length > 2 ? 0.31 : chars.length > 1 ? 0.4 : 0.48);
    g.font = "700 " + size + "px " + D.FONTS.mincho.stack;
    if (item.vertical && chars.length > 1) {
      const adv = Math.min(size * 1.1, (item.h - inner * 4) / chars.length);
      chars.forEach(function (ch, i) {
        g.fillText(ch, item.x + item.w / 2, item.y + item.h / 2 + (i - (chars.length - 1) / 2) * adv);
      });
    } else {
      g.fillText(chars.join(""), item.x + item.w / 2, item.y + item.h / 2 + size * 0.03);
    }
    g.restore();
  }

  function imageClipPath(g, item) {
    const frame = item.frame || "none";
    if (frame === "circle") {
      g.beginPath();
      g.ellipse(item.x + item.w / 2, item.y + item.h / 2, item.w / 2, item.h / 2, 0, 0, Math.PI * 2);
      return;
    }
    if (frame === "arch") {
      const r = Math.min(item.w / 2, item.h * 0.42);
      g.beginPath();
      g.moveTo(item.x, item.y + item.h);
      g.lineTo(item.x, item.y + r);
      g.quadraticCurveTo(item.x, item.y, item.x + r, item.y);
      g.lineTo(item.x + item.w - r, item.y);
      g.quadraticCurveTo(item.x + item.w, item.y, item.x + item.w, item.y + r);
      g.lineTo(item.x + item.w, item.y + item.h);
      g.closePath();
      return;
    }
    if (frame === "polaroid") {
      roundRect(g, item.x, item.y, item.w, item.h, 4);
      return;
    }
    if (frame === "stamp") {
      roundRect(g, item.x, item.y, item.w, item.h, Math.min(item.w, item.h) * 0.06);
      return;
    }
    if (frame === "rounded") {
      roundRect(g, item.x, item.y, item.w, item.h, item.radius == null ? 18 : item.radius);
      return;
    }
    g.beginPath();
    g.rect(item.x, item.y, item.w, item.h);
  }

  function drawImageItem(g, item, pal) {
    const frame = item.frame || "none";
    const pad = frame === "polaroid" ? Math.max(6, Math.min(item.w, item.h) * 0.045) : 0;
    const bottomPad = item.kind === "talent" ? 0 : 0;
    const inner = {
      x: item.x + pad,
      y: item.y + pad,
      w: item.w - pad * 2,
      h: item.h - pad * 2 - (frame === "polaroid" ? pad * 2.4 : 0)
    };
    g.save();
    if (frame === "polaroid") {
      g.shadowColor = "rgba(40,26,12,.18)";
      g.shadowBlur = 10;
      g.shadowOffsetY = 4;
      g.fillStyle = "#fffdf7";
      roundRect(g, item.x, item.y, item.w, item.h, 3);
      g.fill();
      g.shadowColor = "transparent";
    }
    g.save();
    if (frame === "polaroid") {
      g.beginPath();
      g.rect(inner.x, inner.y, inner.w, inner.h);
    } else {
      imageClipPath(g, item);
    }
    g.clip();
    const img = imgEls.get(item.src);
    if (img) {
      const cover = !(item.kind === "talent" && frame === "none");
      const ratio = cover
        ? Math.max(inner.w / img.width, inner.h / img.height)
        : Math.min(inner.w / img.width, inner.h / img.height);
      const scale = ratio * (item.imgScale || 1);
      const dw = img.width * scale, dh = img.height * scale;
      const dx = inner.x + (inner.w - dw) / 2 + (item.imgX || 0);
      const dy = inner.y + (inner.h - dh) / 2 + (item.imgY || 0);
      g.drawImage(img, dx, dy, dw, dh);
    } else {
      if (item.src) ensureImage(item.src).catch(function () {});
      const grad = g.createLinearGradient(inner.x, inner.y, inner.x + inner.w, inner.y + inner.h);
      grad.addColorStop(0, hexToRgba(pal.sub, 0.9));
      grad.addColorStop(1, hexToRgba(pal.pattern, 0.55));
      g.fillStyle = grad;
      g.fillRect(inner.x, inner.y, inner.w, inner.h);
      g.strokeStyle = hexToRgba(pal.ink, 0.28);
      g.lineWidth = 2;
      g.beginPath();
      g.arc(inner.x + inner.w * 0.68, inner.y + inner.h * 0.32, Math.min(inner.w, inner.h) * 0.1, 0, Math.PI * 2);
      g.stroke();
      g.beginPath();
      g.moveTo(inner.x + inner.w * 0.12, inner.y + inner.h * 0.78);
      g.lineTo(inner.x + inner.w * 0.42, inner.y + inner.h * 0.42);
      g.lineTo(inner.x + inner.w * 0.62, inner.y + inner.h * 0.66);
      g.lineTo(inner.x + inner.w * 0.78, inner.y + inner.h * 0.5);
      g.lineTo(inner.x + inner.w * 0.92, inner.y + inner.h * 0.78);
      g.stroke();
      g.fillStyle = hexToRgba(pal.ink, 0.5);
      g.font = "600 11px " + D.FONTS.gothic.stack;
      g.textAlign = "center";
      g.textBaseline = "top";
      g.fillText("画像を選択", inner.x + inner.w / 2, inner.y + inner.h * 0.84);
    }
    g.restore();

    const border = item.border || 0;
    if (border > 0) {
      g.strokeStyle = item.borderColor || "#ffffff";
      g.lineWidth = border;
      if (frame === "polaroid") {
        roundRect(g, item.x + border / 2, item.y + border / 2, item.w - border, item.h - border, 3);
      } else {
        imageClipPath(g, item);
      }
      g.stroke();
    }
    if (frame === "stamp") {
      g.strokeStyle = hexToRgba(pal.ink, 0.35);
      g.setLineDash([5, 5]);
      g.lineWidth = 1.5;
      roundRect(g, item.x + 4, item.y + 4, item.w - 8, item.h - 8, 4);
      g.stroke();
      g.setLineDash([]);
    }
    g.restore();
  }

  function drawQrItem(g, item, pal) {
    const x = item.x, y = item.y, w = item.w, h = item.h;
    const size = Math.min(w, h);
    const x0 = x + (w - size) / 2, y0 = y + (h - size) / 2;
    g.save();
    g.fillStyle = "#fffdf8";
    roundRect(g, x0 + 2, y0 + 2, size - 4, size - 4, Math.max(4, size * 0.04));
    g.fill();
    let modules = null;
    try {
      if (window.QREncoder) modules = window.QREncoder.encode(item.data || "");
    } catch (err) {
      modules = null;
    }
    if (!modules) {
      g.strokeStyle = hexToRgba(pal.ink, 0.3);
      g.setLineDash([4, 4]);
      g.strokeRect(x0 + 4, y0 + 4, size - 8, size - 8);
      g.setLineDash([]);
      g.fillStyle = hexToRgba(pal.ink, 0.55);
      g.font = "600 12px " + D.FONTS.gothic.stack;
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.fillText("QR", x0 + size / 2, y0 + size / 2);
      g.restore();
      return;
    }
    const n = modules.length;
    const quiet = 4;
    const cell = size / (n + quiet * 2);
    const ox = x0 + quiet * cell, oy = y0 + quiet * cell;
    g.fillStyle = "#1c1917";
    for (let r = 0; r < n; r++) {
      let c = 0;
      while (c < n) {
        if (modules[r][c]) {
          let end = c + 1;
          while (end < n && modules[r][end]) end++;
          g.fillRect(ox + c * cell, oy + r * cell, (end - c) * cell + 0.15, cell + 0.15);
          c = end;
        } else c++;
      }
    }
    g.restore();
  }

  function drawFrameItem(g, item, pal) {
    g.save();
    const color = resolveColor(item.color || "ink", pal);
    if (item.style === "postal") {
      const digits = String(item.value || "").replace(/\D/g, "").padEnd(7, " ").slice(0, 7);
      const cellW = item.w / 7;
      g.strokeStyle = hexToRgba(color, 0.72);
      g.lineWidth = 1.6;
      for (let i = 0; i < 7; i++) {
        g.strokeRect(item.x + i * cellW, item.y, cellW, item.h);
      }
      g.fillStyle = hexToRgba(color, 0.86);
      g.font = "500 " + Math.min(item.h * 0.55, 22) + "px " + D.FONTS.gothic.stack;
      g.textAlign = "center";
      g.textBaseline = "middle";
      for (let i = 0; i < 7; i++) {
        const ch = digits.charAt(i).trim();
        if (ch) g.fillText(ch, item.x + i * cellW + cellW / 2, item.y + item.h / 2 + 1);
      }
    } else if (item.style === "stamp") {
      g.fillStyle = "#fffdf8";
      g.fillRect(item.x, item.y, item.w, item.h);
      g.strokeStyle = color;
      g.lineWidth = 1.4;
      g.setLineDash([3, 3]);
      g.strokeRect(item.x + 1, item.y + 1, item.w - 2, item.h - 2);
      g.setLineDash([]);
      g.fillStyle = hexToRgba(color, 0.62);
      g.font = "600 " + Math.min(item.w * 0.15, 12) + "px " + D.FONTS.gothic.stack;
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.fillText("切手", item.x + item.w / 2, item.y + item.h / 2);
    } else {
      g.strokeStyle = hexToRgba(color, 0.42);
      g.lineWidth = 1;
      g.strokeRect(item.x, item.y, item.w, item.h);
    }
    g.restore();
  }

  function drawWordmarkItem(g, item, pal) {
    g.save();
    g.fillStyle = resolveColor(item.color, pal);
    g.font = "600 " + (item.size || 16) + "px " + D.FONTS.gothic.stack;
    g.textAlign = "left";
    g.textBaseline = "middle";
    const chars = Array.from(item.text || "");
    const ls = item.letterSpacing || 0;
    let width = 0;
    const widths = chars.map(function (ch) { const w = g.measureText(ch).width; width += w; return w; });
    width += Math.max(0, chars.length - 1) * ls;
    let sx = item.x;
    if (item.align === "center") sx = item.x + (item.w - width) / 2;
    else if (item.align === "right") sx = item.x + item.w - width;
    let cx = sx;
    for (let i = 0; i < chars.length; i++) {
      g.fillText(chars[i], cx, item.y + item.h / 2);
      cx += widths[i] + ls;
    }
    g.restore();
  }

  function drawItem(g, item, pal) {
    if (!item || item.hidden) return;
    g.save();
    g.globalAlpha = clamp(item.opacity == null ? 1 : item.opacity, 0.02, 1);
    const cx = item.x + item.w / 2, cy = item.y + item.h / 2;
    g.translate(cx, cy);
    g.rotate(rad(item.rotation || 0));
    g.translate(-cx, -cy);
    if (item.type === "text") drawTextItem(g, item, pal);
    else if (item.type === "stamp") drawStampItem(g, item, pal);
    else if (item.type === "seal") drawSealItem(g, item, pal);
    else if (item.type === "image") drawImageItem(g, item, pal);
    else if (item.type === "qr") drawQrItem(g, item, pal);
    else if (item.type === "frame") drawFrameItem(g, item, pal);
    else if (item.type === "wordmark") drawWordmarkItem(g, item, pal);
    g.restore();
  }

  function hasTalent(card) {
    return card.items.some(function (it) { return it.type === "image" && it.kind === "talent"; });
  }

  function renderCard(g, card, opts) {
    const pal = getPalette(card.palette);
    paintPattern(g, card, opts && opts.fresh);
    if (card.frame) {
      g.save();
      g.strokeStyle = resolveColor(card.frame.color || "gold", pal);
      g.globalAlpha = card.frame.opacity == null ? 0.6 : card.frame.opacity;
      g.lineWidth = card.frame.width || 1;
      g.strokeRect(card.frame.x, card.frame.y, card.frame.w, card.frame.h);
      g.globalAlpha *= 0.55;
      g.strokeRect(card.frame.x + 4, card.frame.y + 4, card.frame.w - 8, card.frame.h - 8);
      g.restore();
    }
    if (card.id === "standard" || card.id === "modern" || card.id === "minimal") paintPostalMarks(g, pal);
    card.items.forEach(function (item) { drawItem(g, item, pal); });
    if (hasTalent(card)) {
      g.save();
      g.fillStyle = hexToRgba(pal.ink, 0.34);
      g.font = "500 9px " + D.FONTS.gothic.stack;
      g.textAlign = "right";
      g.textBaseline = "bottom";
      g.fillText("Talent images: Milli Orbis (unofficial)", W - 22, H - 8);
      g.restore();
    }
  }

  /* ---------------------------------------------------------
     ガイド・選択ハンドル
     --------------------------------------------------------- */
  function drawGuides() {
    const S = state.displayScale || 1;
    const dash = 7 / S;
    ctx.save();
    ctx.strokeStyle = "rgba(124,98,232,.38)";
    ctx.lineWidth = Math.max(0.6, 1 / S);
    ctx.setLineDash([dash, dash]);
    const m = 42;
    ctx.strokeRect(m, m, W - m * 2, H - m * 2);
    ctx.beginPath();
    ctx.moveTo(W / 2, 0); ctx.lineTo(W / 2, H);
    ctx.moveTo(0, H / 2); ctx.lineTo(W, H / 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }

  function itemPoint(item, lx, ly) {
    const cx = item.x + item.w / 2, cy = item.y + item.h / 2;
    const c = Math.cos(rad(item.rotation || 0)), s = Math.sin(rad(item.rotation || 0));
    return { x: cx + lx * c - ly * s, y: cy + lx * s + ly * c };
  }
  function rotOffset() { return 30 / (state.displayScale || 1); }
  function handleSize() { return 5 / (state.displayScale || 1); }

  function drawSelection() {
    const item = selectedItem();
    if (!item) return;
    const S = state.displayScale || 1;
    const hs = handleSize();
    const ro = rotOffset();
    const cx = item.x + item.w / 2, cy = item.y + item.h / 2;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rad(item.rotation || 0));
    ctx.strokeStyle = "rgba(124,98,232,.95)";
    ctx.lineWidth = Math.max(1, 1.4 / S);
    ctx.strokeRect(-item.w / 2, -item.h / 2, item.w, item.h);
    ctx.beginPath();
    ctx.moveTo(0, -item.h / 2);
    ctx.lineTo(0, -item.h / 2 - ro);
    ctx.stroke();
    const handles = [
      [-item.w / 2, -item.h / 2], [item.w / 2, -item.h / 2],
      [item.w / 2, item.h / 2], [-item.w / 2, item.h / 2]
    ];
    handles.forEach(function (h) {
      ctx.beginPath();
      ctx.arc(h[0], h[1], hs, 0, Math.PI * 2);
      ctx.fillStyle = "#fffdf8";
      ctx.fill();
      ctx.stroke();
    });
    ctx.beginPath();
    ctx.arc(0, -item.h / 2 - ro, hs, 0, Math.PI * 2);
    ctx.fillStyle = "#7c62e8";
    ctx.fill();
    ctx.strokeStyle = "#fffdf8";
    ctx.lineWidth = Math.max(0.8, 1 / S);
    ctx.stroke();
    ctx.restore();
  }

  function drawSnapLines() {
    if (!state.snapLines.length) return;
    const S = state.displayScale || 1;
    ctx.save();
    ctx.strokeStyle = "rgba(124,98,232,.8)";
    ctx.lineWidth = Math.max(0.6, 1 / S);
    ctx.setLineDash([5 / S, 4 / S]);
    state.snapLines.forEach(function (line) {
      ctx.beginPath();
      if (line.x != null) { ctx.moveTo(line.x, 0); ctx.lineTo(line.x, H); }
      else { ctx.moveTo(0, line.y); ctx.lineTo(W, line.y); }
      ctx.stroke();
    });
    ctx.restore();
  }

  function paintCanvas() {
    if (!ctx) return;
    const k = state.pixelRatio || 1;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(k, 0, 0, k, 0, 0);
    renderCard(ctx, currentCard());
    if (state.showGuides) drawGuides();
    drawSnapLines();
    drawSelection();
  }
  /* ---------------------------------------------------------
     パネル生成
     --------------------------------------------------------- */
  function drawThumb(canvasEl, card) {
    const g = canvasEl.getContext("2d");
    const k = canvasEl.width / W;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, canvasEl.width, canvasEl.height);
    g.setTransform(k, 0, 0, k, 0, 0);
    renderCard(g, card);
  }

  function buildTemplates() {
    const isBack = state.side === "ura";
    const ids = isBack ? D.BACK_TEMPLATES : D.OMOTE_TEMPLATES;
    templateGrid.innerHTML = "";
    ids.forEach(function (id) {
      const card = isBack ? D.makeBack(id) : D.makeOmote(id);
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "ng-template-card";
      btn.dataset.template = id;
      const thumb = document.createElement("canvas");
      thumb.width = 168;
      thumb.height = 249;
      const b = document.createElement("b");
      b.textContent = card.name;
      const small = document.createElement("small");
      small.textContent = isBack ? "メッセージ面" : "宛名面";
      btn.appendChild(thumb);
      btn.appendChild(b);
      btn.appendChild(small);
      templateGrid.appendChild(btn);
      drawThumb(thumb, card);
      preloadCardImages(card).then(function () { drawThumb(thumb, card); });
    });
    syncTemplateActive();
  }

  function buildPatterns() {
    const pal = getPalette(currentCard().palette);
    patternGrid.innerHTML = "";
    D.PATTERNS.forEach(function (pattern) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "ng-pattern-btn";
      btn.dataset.pattern = pattern.id;
      const c = document.createElement("canvas");
      c.width = 120;
      c.height = 96;
      const label = document.createElement("span");
      label.textContent = pattern.name;
      btn.appendChild(c);
      btn.appendChild(label);
      patternGrid.appendChild(btn);
      const g = c.getContext("2d");
      const ps = 120 / W;
      g.setTransform(ps, 0, 0, ps, 0, -(H * ps - 96) / 2);
      drawPatternInto(g, pal, pattern.id);
    });
    syncPatternActive();
  }

  function buildPalettes() {
    paletteList.innerHTML = "";
    Object.keys(D.PALETTES).forEach(function (id) {
      const p = D.PALETTES[id];
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "ng-palette-btn";
      btn.dataset.palette = id;
      const sw = document.createElement("span");
      sw.className = "ng-palette-swatches";
      ["paper", "accent", "gold", "ink"].forEach(function (key) {
        const i = document.createElement("i");
        i.style.background = p[key];
        sw.appendChild(i);
      });
      const text = document.createElement("span");
      const b = document.createElement("b");
      b.textContent = p.name;
      const small = document.createElement("small");
      small.textContent = id === "pop" ? "推し色" : "和モダン";
      text.appendChild(b);
      text.appendChild(small);
      btn.appendChild(sw);
      btn.appendChild(text);
      paletteList.appendChild(btn);
    });
    syncPaletteActive();
  }

  function buildStamps() {
    const pal = getPalette(currentCard().palette);
    stampGrid.innerHTML = "";
    D.STAMPS.forEach(function (stamp) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "ng-stamp-btn";
      btn.dataset.stamp = stamp.id;
      btn.title = stamp.name;
      const img = document.createElement("img");
      img.alt = "";
      img.src = buildStampUrl(stamp, "accent", pal);
      img.width = 60;
      img.height = 60;
      const label = document.createElement("span");
      label.textContent = stamp.name;
      btn.appendChild(img);
      btn.appendChild(label);
      stampGrid.appendChild(btn);
    });
  }

  function buildTalents() {
    talentGrid.innerHTML = "";
    D.MEMBERS.forEach(function (member) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "ng-talent-card";
      btn.dataset.talent = member.id;
      const img = document.createElement("img");
      img.src = member.img;
      img.alt = member.name;
      img.loading = "lazy";
      const b = document.createElement("b");
      b.textContent = member.name;
      const small = document.createElement("small");
      small.textContent = "タップで追加";
      btn.appendChild(img);
      btn.appendChild(b);
      btn.appendChild(small);
      talentGrid.appendChild(btn);
    });
  }

  function buildTextPresets() {
    textPresetList.innerHTML = "";
    D.TEXT_PRESETS.forEach(function (text, i) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "ng-preset-btn";
      btn.dataset.preset = String(i);
      const first = text.split("\n")[0];
      const b = document.createElement("b");
      b.textContent = first;
      const small = document.createElement("small");
      small.textContent = text.indexOf("\n") >= 0 ? "複数行 / タップで追加" : "タップで追加";
      btn.appendChild(b);
      btn.appendChild(small);
      textPresetList.appendChild(btn);
    });
  }

  function typeBadge(item) {
    if (item.type === "text") return "文";
    if (item.type === "stamp") return "図";
    if (item.type === "seal") return "印";
    if (item.type === "image") return "絵";
    if (item.type === "qr") return "QR";
    if (item.type === "frame") return "枠";
    return "Aa";
  }
  function itemLabel(item) {
    if (item.type === "text") return (item.text || "文字").split("\n")[0].slice(0, 16) || "文字";
    if (item.type === "stamp") return (D.STAMP_MAP[item.stampId] || {}).name || "スタンプ";
    if (item.type === "seal") return "印「" + (item.text || "寿") + "」";
    if (item.type === "image") return item.name || (item.kind === "talent" ? "推し画像" : "画像");
    if (item.type === "qr") return "QRコード";
    if (item.type === "frame") return item.style === "postal" ? "郵便番号枠" : "切手枠";
    if (item.type === "wordmark") return item.text || "ロゴ";
    return "アイテム";
  }

  function buildLayers() {
    const items = currentCard().items.filter(function (it) { return !it.locked; });
    layerCount.textContent = String(items.length);
    layerList.innerHTML = "";
    if (!items.length) {
      layerList.innerHTML = '<div class="ng-layer-empty">' +
        (state.side === "omote"
          ? "宛名は「宛名」パネルから入力します。スタンプや写真を足すと、ここに表示されます。"
          : "アイテムがありません。左のパネルから追加できます。") +
        "</div>";
      return;
    }
    for (let i = items.length - 1; i >= 0; i--) {
      const item = items[i];
      const row = document.createElement("div");
      row.className = "ng-layer" + (item.id === state.selectedId ? " is-active" : "") + (item.hidden ? " is-hidden" : "");
      row.dataset.layer = item.id;
      row.innerHTML =
        '<span class="ng-layer-type">' + esc(typeBadge(item)) + "</span>" +
        '<span class="ng-layer-name">' + esc(itemLabel(item)) + "</span>" +
        '<span class="ng-layer-actions">' +
        '<button type="button" data-laction="up" title="前面へ" aria-label="前面へ">↑</button>' +
        '<button type="button" data-laction="down" title="背面へ" aria-label="背面へ">↓</button>' +
        '<button type="button" data-laction="hide" title="表示切替" aria-label="表示切替">' + (item.hidden ? "◌" : "◉") + "</button>" +
        '<button type="button" data-laction="delete" title="削除" aria-label="削除">×</button>' +
        "</span>";
      layerList.appendChild(row);
    }
  }

  function syncTemplateActive() {
    $$(".ng-template-card", templateGrid).forEach(function (btn) {
      btn.classList.toggle("is-active", btn.dataset.template === currentCard().id);
    });
  }
  function syncPatternActive() {
    $$(".ng-pattern-btn", patternGrid).forEach(function (btn) {
      btn.classList.toggle("is-active", btn.dataset.pattern === currentCard().pattern);
    });
  }
  function syncPaletteActive() {
    $$(".ng-palette-btn", paletteList).forEach(function (btn) {
      btn.classList.toggle("is-active", btn.dataset.palette === currentCard().palette);
    });
  }
  function syncSideUI() {
    const isBack = state.side === "ura";
    canvasBadge.textContent = isBack ? "裏面" : "表面";
    $$(".ng-side-switch button").forEach(function (btn) {
      const on = btn.dataset.side === state.side;
      btn.classList.toggle("is-active", on);
      btn.setAttribute("aria-selected", on ? "true" : "false");
    });
    const exportSide = $("#exportSide");
    if (exportSide) exportSide.textContent = isBack ? "裏面" : "表面";
  }

  function selectItem(id, openSheet) {
    state.selectedId = id || null;
    buildLayers();
    buildProps();
    paintCanvas();
    if (!id) closeSheet();
    else if (openSheet !== false && state.mobile) openSheetPanel();
    const selected = selectedItem();
    if (selected && $("#rightPanel")) {
      selType.textContent = itemLabel(selected);
    } else {
      selType.textContent = "アイテムを選択";
    }
  }

  /* ---------------------------------------------------------
     設定パネル
     --------------------------------------------------------- */
  function colorDots(item, pal) {
    const keys = ["ink", "accent", "gold", "midori", "muted"];
    const names = { ink: "墨", accent: "朱", gold: "金", midori: "緑", muted: "薄墨" };
    let html = '<div class="ng-color-row">';
    keys.forEach(function (key) {
      const on = item.autoColor !== false && item.color === key;
      html += '<button type="button" class="ng-color-dot' + (on ? " is-active" : "") + '" data-color="' + key +
        '" style="background:' + resolveColor(key, pal) + '" title="' + names[key] + '" aria-label="' + names[key] + '"></button>';
    });
    const customOn = item.autoColor === false && item.customColor;
    html += '<input type="color" class="ng-color-input" data-prop="customColor" value="' +
      (customOn ? item.customColor : (item.color && item.color.charAt(0) === "#" ? item.color : "#7c62e8")) +
      '" title="自由な色" aria-label="自由な色">';
    html += "</div>";
    return html;
  }
  function numberField(label, prop, value, min, max, step, unit) {
    return '<label class="ng-prop-field"><span>' + esc(label) + "</span>" +
      '<input type="number" data-prop="' + prop + '" value="' + value + '" min="' + min + '" max="' + max +
      '" step="' + (step || 1) + '">' +
      (unit ? '<em class="ng-mini-note">' + esc(unit) + "</em>" : "") + "</label>";
  }
  function rangeField(label, prop, value, min, max, step) {
    return '<label class="ng-prop-field"><span>' + esc(label) + '<b data-out="' + prop + '">' + value + "</b></span>" +
      '<input type="range" data-prop="' + prop + '" value="' + value + '" min="' + min + '" max="' + max + '" step="' + step + '"></label>';
  }
  function segField(prop, value, options) {
    let html = '<div class="ng-seg" data-seg="' + prop + '">';
    options.forEach(function (opt) {
      html += '<button type="button" data-seg-value="' + opt[0] + '" class="' + (value === opt[0] ? "is-active" : "") + '">' + esc(opt[1]) + "</button>";
    });
    return html + "</div>";
  }
  function actionButtons() {
    return '<div class="ng-prop-actions">' +
      '<button type="button" data-action="duplicate">複製</button>' +
      '<button type="button" data-action="front">前面へ</button>' +
      '<button type="button" data-action="back">背面へ</button>' +
      '<button type="button" data-action="delete" class="is-danger">削除</button>' +
      "</div>";
  }
  function propGroup(title, inner) {
    return '<div class="ng-prop-group"><h3>' + esc(title) + "</h3>" + inner + "</div>";
  }
  function positionFields(item) {
    return '<div class="ng-prop-row">' +
      numberField("X", "x", Math.round(item.x), 0, W, 1) +
      numberField("Y", "y", Math.round(item.y), 0, H, 1) +
      numberField("幅", "w", Math.round(item.w), 16, W, 1) +
      numberField("高さ", "h", Math.round(item.h), 16, H, 1) +
      "</div>";
  }

  function buildProps() {
    const item = selectedItem();
    const pal = getPalette(currentCard().palette);
    if (!item) {
      selType.textContent = "アイテムを選択";
      const omote = state.side === "omote";
      propsBody.innerHTML =
        '<div class="ng-empty-props">' +
        "<b>" + (omote ? "宛名は「宛名」パネルから入力します" : "つくりたい年賀状を選んでください") + "</b>" +
        "<p>" + (omote
          ? "切手枠・郵便番号・住所・氏名・差出人は郵便はがきの様式に合わせた固定レイアウトです。スタンプや推し画像だけを自由に追加できます。"
          : "左のパネルからテンプレートを選び、スタンプや推し画像を足せます。キャンバス上のアイテムをタップすると、ここで細かく調整できます。") + "</p>" +
        "<ul>" + (omote
          ? "<li>宛名は「宛名」タブから入力</li><li>切手枠・郵便番号枠は動かせません</li><li>スタンプ・写真はドラッグで移動</li><li>選択中に Delete で削除</li>"
          : "<li>ドラッグで移動</li><li>四隅でサイズ変更</li><li>上の丸で回転</li><li>選択中に Delete で削除</li>") + "</ul>" +
        '<div class="ng-prop-actions" style="margin-top:12px">' +
        '<button type="button" data-action="reset">最初からやり直す</button>' +
        "</div></div>";
      return;
    }
    selType.textContent = itemLabel(item);
    let html = "";
    if (item.type === "text") {
      html += propGroup("内容",
        '<label class="ng-prop-field"><span>テキスト</span><textarea data-prop="text" rows="4">' + esc(item.text) + "</textarea></label>" +
        '<div class="ng-prop-row">' +
        '<label class="ng-prop-field"><span>フォント</span><select data-prop="font">' +
        Object.keys(D.FONTS).map(function (id) {
          return '<option value="' + id + '"' + (item.font === id ? " selected" : "") + ">" + D.FONTS[id].name + "</option>";
        }).join("") + "</select></label>" +
        numberField("サイズ", "size", item.size, 8, 220, 1) +
        "</div>" +
        '<div class="ng-prop-row">' +
        numberField("行間", "lineHeight", item.lineHeight, 0.8, 3, 0.05) +
        numberField("字間", "letterSpacing", item.letterSpacing || 0, -5, 40, 0.5) +
        "</div>" +
        '<label class="ng-prop-field"><span>太さ</span><input type="range" data-prop="weight" value="' + (item.weight || 600) + '" min="400" max="900" step="100"></label>'
      );
      html += propGroup("色", colorDots(item, pal));
      html += propGroup("組み",
        '<label class="ng-check"><input type="checkbox" data-prop="vertical"' + (item.vertical ? " checked" : "") + "> 縦書きにする</label>" +
        segField("align", item.align || "left", [["left", "左"], ["center", "中央"], ["right", "右"]])
      );
    } else if (item.type === "stamp") {
      const stampMeta = D.STAMP_MAP[item.stampId] || {};
      html += propGroup("スタンプ",
        '<div class="ng-prop-field"><span>種類</span><b style="font-size:13px">' + esc(stampMeta.name || "") + "</b></div>" +
        (stampMeta.logo
          ? '<p class="ng-mini-note">ロゴ画像のため色は変更できません。白いプレート付きで描画されます。</p>'
          : colorDots(item, pal))
      );
    } else if (item.type === "seal") {
      html += propGroup("印",
        '<label class="ng-prop-field"><span>文字（1〜2文字）</span><input type="text" data-prop="text" maxlength="2" value="' + esc(item.text) + '"></label>' +
        '<label class="ng-check"><input type="checkbox" data-prop="vertical"' + (item.vertical ? " checked" : "") + "> 縦に並べる</label>" +
        colorDots(item, pal) +
        '<label class="ng-prop-field"><span>文字色</span><input type="color" data-prop="textColor" value="' + esc(item.textColor || "#fff7ec") + '"></label>'
      );
    } else if (item.type === "image") {
      const frames = [["none", "なし"], ["rounded", "角丸"], ["circle", "円"], ["arch", "アーチ"], ["polaroid", "ポラロイド"], ["stamp", "切手風"]];
      html += propGroup("フレーム",
        '<div class="ng-seg ng-seg-wrap" data-seg="frame">' +
        frames.map(function (f) {
          return '<button type="button" data-seg-value="' + f[0] + '" class="' + (item.frame === f[0] ? "is-active" : "") + '">' + f[1] + "</button>";
        }).join("") + "</div>" +
        (item.frame === "rounded" ? rangeField("角丸の半径", "radius", item.radius || 18, 0, 120, 1) : "") +
        rangeField("拡大", "imgScale", item.imgScale || 1, 0.4, 2.6, 0.01) +
        '<div class="ng-prop-row">' +
        rangeField("横位置", "imgX", item.imgX || 0, -250, 250, 1) +
        rangeField("縦位置", "imgY", item.imgY || 0, -250, 250, 1) +
        "</div>" +
        rangeField("フチ", "border", item.border || 0, 0, 16, 1) +
        '<label class="ng-prop-field"><span>フチ色</span><input type="color" data-prop="borderColor" value="' + esc(item.borderColor || "#ffffff") + '"></label>'
      );
      if (item.kind === "talent") {
        html += '<p class="ng-mini-note">' + esc(item.name || "") + " / タレントイメージは Milli Orbis のものを使用しています（非公式）。</p>";
      }
      html += propGroup("画像", '<button type="button" class="ng-add-wide" data-action="replace-image">別の画像に差し替える</button>');
    } else if (item.type === "qr") {
      html += propGroup("QRの内容",
        '<label class="ng-prop-field"><span>URL・テキスト</span><textarea data-prop="data" rows="3" maxlength="300">' + esc(item.data || "") + "</textarea></label>" +
        '<button type="button" class="ng-add-wide" data-action="qr-update">QRを更新</button>' +
        '<p class="ng-mini-note">白背景・余白つきで描画します。読み取り確認のうえ印刷してください。</p>'
      );
    } else if (item.type === "frame") {
      html += propGroup("枠",
        '<label class="ng-prop-field"><span>種類</span><select data-prop="style">' +
        '<option value="postal"' + (item.style === "postal" ? " selected" : "") + ">郵便番号</option>" +
        '<option value="stamp"' + (item.style === "stamp" ? " selected" : "") + ">切手</option>" +
        '<option value="blank"' + (item.style === "blank" ? " selected" : "") + ">飾り枠</option>" +
        "</select></label>" +
        '<label class="ng-prop-field"><span>中身（郵便番号7桁）</span><input type="text" data-prop="value" maxlength="7" inputmode="numeric" value="' + esc(item.value || "") + '"></label>' +
        colorDots(item, pal)
      );
    } else if (item.type === "wordmark") {
      html += propGroup("ロゴ",
        '<label class="ng-prop-field"><span>テキスト</span><input type="text" data-prop="text" maxlength="40" value="' + esc(item.text) + '"></label>' +
        '<div class="ng-prop-row">' + numberField("サイズ", "size", item.size, 6, 60, 1) + numberField("字間", "letterSpacing", item.letterSpacing || 0, 0, 20, 0.5) + "</div>" +
        segField("align", item.align || "left", [["left", "左"], ["center", "中央"], ["right", "右"]]) +
        colorDots(item, pal)
      );
    }

    html += propGroup("配置",
      positionFields(item) +
      rangeField("回転", "rotation", Math.round(item.rotation || 0), -180, 180, 1) +
      rangeField("不透明度", "opacity", item.opacity == null ? 1 : item.opacity, 0.05, 1, 0.01)
    );
    html += actionButtons();
    propsBody.innerHTML = html;
  }
  /* ---------------------------------------------------------
     履歴・下書き
     --------------------------------------------------------- */
  function snapshot() {
    return JSON.stringify({ side: state.side, cards: state.cards });
  }
  function updateHistoryButtons() {
    if (undoBtn) undoBtn.disabled = state.historyIndex <= 0;
    if (redoBtn) redoBtn.disabled = state.historyIndex >= state.history.length - 1;
  }
  function pushHistory() {
    const snap = snapshot();
    if (state.historyIndex >= 0 && state.history[state.historyIndex] === snap) {
      updateHistoryButtons();
      return;
    }
    state.history = state.history.slice(0, state.historyIndex + 1);
    state.history.push(snap);
    if (state.history.length > MAX_HISTORY) state.history.shift();
    state.historyIndex = state.history.length - 1;
    updateHistoryButtons();
  }
  function resetHistory() {
    state.history = [snapshot()];
    state.historyIndex = 0;
    updateHistoryButtons();
  }
  function applySnapshot(snap) {
    const parsed = JSON.parse(snap);
    const prevSelected = state.selectedId;
    state.side = parsed.side === "omote" ? "omote" : "ura";
    state.cards = parsed.cards;
    state.selectedId = prevSelected && state.cards[state.side].items.some(function (it) { return it.id === prevSelected; })
      ? prevSelected : null;
    state.snapLines = [];
    syncSideUI();
    buildTemplates();
    buildPatterns();
    buildPalettes();
    buildStamps();
    syncAddressForm();
    buildLayers();
    buildProps();
    paintCanvas();
    saveDraftSoon();
    updateHistoryButtons();
  }
  function undo() {
    if (state.historyIndex <= 0) return;
    state.historyIndex--;
    applySnapshot(state.history[state.historyIndex]);
    toast("元に戻しました");
  }
  function redo() {
    if (state.historyIndex >= state.history.length - 1) return;
    state.historyIndex++;
    applySnapshot(state.history[state.historyIndex]);
    toast("やり直しました");
  }
  let historyDebounce = 0;
  function queueHistory() {
    clearTimeout(historyDebounce);
    historyDebounce = setTimeout(function () { pushHistory(); }, 700);
  }

  function validCard(card) {
    return card && D.PALETTES[card.palette] && Array.isArray(card.items) &&
      card.items.every(function (it) { return it && typeof it.type === "string" && typeof it.id === "string"; });
  }
  function saveDraft() {
    if (!saveState) return;
    clearTimeout(state.saveTimer);
    saveState.textContent = "保存中…";
    saveState.classList.remove("is-error");
    try {
      const payload = JSON.stringify({ v: 1, side: state.side, cards: state.cards, savedAt: Date.now() });
      localStorage.setItem(DRAFT_KEY, payload);
      const d = new Date();
      saveState.textContent = "下書き保存済み " + String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0");
    } catch (err) {
      saveState.textContent = "下書きを保存できません";
      saveState.classList.add("is-error");
    }
  }
  function saveDraftSoon() {
    clearTimeout(state.saveTimer);
    state.saveTimer = setTimeout(saveDraft, 750);
  }
  function restoreDraft() {
    try {
      const raw = localStorage.getItem(DRAFT_KEY);
      if (!raw) return false;
      const d = JSON.parse(raw);
      if (!d || !d.cards || !validCard(d.cards.ura) || !validCard(d.cards.omote)) return false;
      state.cards = d.cards;
      state.side = d.side === "omote" ? "omote" : "ura";
      return true;
    } catch (err) { return false; }
  }

  /* ---------------------------------------------------------
     アイテム追加・編集
     --------------------------------------------------------- */
  function addItem(item, message) {
    const card = currentCard();
    card.items.push(item);
    state.selectedId = item.id;
    pushHistory();
    buildLayers();
    buildProps();
    paintCanvas();
    markSaved();
    if (message) toast(message);
    if (state.mobile) openSheetPanel();
    return item;
  }
  function markSaved() { saveDraftSoon(); }

  function addTextPreset(index) {
    const preset = D.TEXT_PRESETS[index] || "謹賀新年";
    let opts = { text: preset, x: 88, y: 230, w: 520, h: 150, size: 30, color: "accent", font: "mincho", weight: 600 };
    if (index === 0) opts = { text: preset, x: 500, y: 120, w: 120, h: 450, size: 72, color: "accent", font: "mincho", weight: 800, vertical: true, align: "center", lineHeight: 1.15 };
    else if (index === 4) opts = { text: preset, x: 92, y: 300, w: 520, h: 80, size: 44, color: "accent", font: "gothic", weight: 800, letterSpacing: 1 };
    else if (index === 5) opts = { text: preset, x: 92, y: 352, w: 420, h: 110, size: 24, color: "ink", font: "rounded", weight: 700, lineHeight: 1.7 };
    else if (index === 3) opts = { text: preset, x: 92, y: 880, w: 300, h: 44, size: 24, color: "gold", font: "gothic", weight: 600, letterSpacing: 5 };
    addItem(D.text(opts), "文字を追加しました");
  }
  function addBlankText() {
    addItem(D.text({
      text: "あたらしい年賀状", x: 100, y: 310, w: 500, h: 90,
      size: 30, color: "ink", font: "mincho", weight: 600
    }), "テキストを追加しました");
  }
  function addStamp(stampId) {
    const meta = D.STAMP_MAP[stampId] || {};
    const count = currentCard().items.filter(function (it) { return it.type === "stamp"; }).length;
    const w = meta.w || 140;
    const h = meta.h || 140;
    const offset = (count % 4) * 24;
    const baseX = state.side === "omote" ? 96 : (W - w) / 2;
    const baseY = state.side === "omote" ? 396 : 410;
    const item = D.stamp(stampId, {
      x: Math.round(clamp(baseX + offset, 40, W - w - 40)),
      y: Math.round(clamp(baseY + (count % 3) * 28, 80, H - h - 80)),
      w: w, h: h, color: "accent"
    });
    const p = getPalette(currentCard().palette);
    ensureStamp(stampId, item.color, p).catch(function () {});
    addItem(item, (meta.name || "スタンプ") + "を追加しました");
  }
  function addTalent(memberId) {
    const member = D.MEMBERS.filter(function (m) { return m.id === memberId; })[0];
    if (!member) return;
    ensureImage(member.img).then(function (img) {
      const targetH = 600;
      const targetW = targetH * img.width / img.height;
      const item = D.image({
        kind: "talent", src: member.img, name: member.name,
        x: W - targetW - 34, y: H - targetH - 84, w: targetW, h: targetH,
        frame: "none", radius: 0, imgScale: 1, imgX: 0, imgY: 0, border: 0
      });
      addItem(item, member.name + "を追加しました");
    }).catch(function () { toast("画像を読み込めませんでした", true); });
  }
  function addQr() {
    const input = $("#qrInput");
    const data = (input && input.value.trim()) || "https://milli-kit.pages.dev/nengajo/";
    if (data.length > 280) { toast("QRの内容が長すぎます（280文字以内）", true); return; }
    try {
      window.QREncoder.encode(data);
    } catch (err) {
      toast("QRに収まらない内容です。短くしてください", true);
      return;
    }
    addItem(D.qr({ data: data, x: W - 158, y: H - 164, w: 118, h: 118 }), "QRコードを追加しました");
  }

  function readFileAsDataURL(file) {
    return new Promise(function (resolve, reject) {
      const reader = new FileReader();
      reader.onload = function () { resolve(reader.result); };
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  }
  function loadDataUrl(src) {
    return new Promise(function (resolve, reject) {
      const img = new Image();
      img.onload = function () { resolve(img); };
      img.onerror = reject;
      img.src = src;
    });
  }
  function compressUpload(file) {
    return readFileAsDataURL(file).then(function (src) {
      if (/^image\/svg/i.test(file.type) || /^data:image\/svg/i.test(src)) {
        return loadDataUrl(src).then(function (img) {
          return { src: src, width: img.width || 600, height: img.height || 600 };
        });
      }
      return loadDataUrl(src).then(function (img) {
        const max = 1400;
        const scale = Math.min(1, max / Math.max(img.width, img.height));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const c = document.createElement("canvas");
        c.width = w; c.height = h;
        const g = c.getContext("2d");
        g.imageSmoothingQuality = "high";
        g.drawImage(img, 0, 0, w, h);
        let out = c.toDataURL("image/webp", 0.9);
        if (out.indexOf("data:image/webp") !== 0) out = c.toDataURL("image/jpeg", 0.88);
        return { src: out, width: w, height: h };
      });
    });
  }
  function handleUpload(file) {
    if (!file) return;
    if (!/^image\//.test(file.type)) { toast("画像ファイルを選んでください", true); return; }
    if (file.size > 20 * 1024 * 1024) { toast("20MB以下の画像を選んでください", true); return; }
    toast("画像を読み込んでいます…");
    compressUpload(file).then(function (res) {
      if (state.replaceImageId) {
        const item = getItem(state.replaceImageId);
        state.replaceImageId = null;
        if (item) {
          item.src = res.src;
          item.name = file.name;
          item.imgScale = 1; item.imgX = 0; item.imgY = 0;
          if (!item.w || !item.h) { item.w = 320; item.h = 320; }
          state.selectedId = item.id;
          pushHistory(); buildProps(); paintCanvas(); markSaved();
          toast("画像を差し替えました");
        }
      } else {
        const targetW = Math.min(360, W - 160);
        const targetH = targetW * res.height / res.width;
        const h = Math.min(targetH, 430);
        const w = targetH > 430 ? h * res.width / res.height : targetW;
        const item = D.image({
          kind: "upload", src: res.src, name: file.name,
          x: (W - w) / 2, y: 360, w: w, h: h,
          frame: "rounded", radius: 18, imgScale: 1, imgX: 0, imgY: 0, border: 0
        });
        addItem(item, "画像を追加しました");
      }
    }).catch(function () {
      toast("画像を読み込めませんでした", true);
      state.replaceImageId = null;
    });
    imageInput.value = "";
  }

  function applyTemplate(id) {
    const keepAddress = state.side === "omote" ? readAddressData() : null;
    const next = state.side === "ura" ? D.makeBack(id) : D.makeOmote(id);
    state.cards[state.side] = next;
    if (keepAddress) writeAddressData(keepAddress);
    state.selectedId = null;
    pushHistory();
    buildTemplates();
    buildLayers();
    buildProps();
    syncAddressForm();
    paintCanvas();
    markSaved();
    closeSheet();
  }
  function setPattern(id) {
    currentCard().pattern = id;
    pushHistory();
    syncPatternActive();
    paintCanvas();
    markSaved();
  }
  function setPalette(id) {
    currentCard().palette = id;
    pushHistory();
    buildPatterns();
    buildPalettes();
    buildStamps();
    buildProps();
    paintCanvas();
    markSaved();
  }

  /* ---------------------------------------------------------
     宛名フォーム
     --------------------------------------------------------- */
  function omoteItem(id) {
    const card = state.cards.omote;
    for (let i = 0; i < card.items.length; i++) if (card.items[i].id === id) return card.items[i];
    return null;
  }
  function postalFrame() {
    const card = state.cards.omote;
    for (let i = 0; i < card.items.length; i++) {
      if (card.items[i].type === "frame" && card.items[i].style === "postal") return card.items[i];
    }
    return null;
  }
  function digitsOf(value) {
    return String(value == null ? "" : value).replace(/\D/g, "");
  }
  function postalDisplay(value) {
    const d = digitsOf(value).slice(0, 7);
    if (!d) return "";
    return "〒" + (d.length > 3 ? d.slice(0, 3) + "-" + d.slice(3) : d);
  }
  function withoutHonorific(value) {
    return String(value == null ? "" : value)
      .replace(/(\s*(様|さま|殿|御中)\s*)+$/g, "")
      .trim();
  }
  function splitAddress(value) {
    const lines = String(value == null ? "" : value).split("\n");
    return [String(lines[0] || "").trim(), String(lines.slice(1).join(" ") || "").trim()];
  }
  function readAddressData() {
    const postal = postalFrame();
    const to = omoteItem("omote-to");
    const address = omoteItem("omote-address");
    const fromPostal = omoteItem("omote-from-postal");
    const fromAddress = omoteItem("omote-from-address");
    const from = omoteItem("omote-from");
    const toLines = splitAddress(address && address.text);
    const fromLines = splitAddress(fromAddress && fromAddress.text);
    return {
      toPostal: digitsOf(postal && postal.value).slice(0, 7),
      toName: withoutHonorific(to && to.text),
      toAddress1: toLines[0],
      toAddress2: toLines[1],
      fromPostal: digitsOf(fromPostal && fromPostal.text).slice(0, 7),
      fromName: String((from && from.text) || "").trim(),
      fromAddress1: fromLines[0],
      fromAddress2: fromLines[1]
    };
  }
  function writeAddressData(data) {
    const postal = postalFrame();
    if (postal) postal.value = digitsOf(data.toPostal).slice(0, 7);
    const to = omoteItem("omote-to");
    if (to) {
      const name = withoutHonorific(data.toName);
      to.text = name ? name + " 様" : "";
    }
    const address = omoteItem("omote-address");
    if (address) {
      address.text = [data.toAddress1, data.toAddress2]
        .map(function (s) { return String(s || "").trim(); })
        .filter(Boolean).join("\n");
    }
    const fromPostal = omoteItem("omote-from-postal");
    if (fromPostal) fromPostal.text = postalDisplay(data.fromPostal);
    const fromAddress = omoteItem("omote-from-address");
    if (fromAddress) {
      fromAddress.text = [data.fromAddress1, data.fromAddress2]
        .map(function (s) { return String(s || "").trim(); })
        .filter(Boolean).join("\n");
    }
    const from = omoteItem("omote-from");
    if (from) from.text = String(data.fromName || "").trim();
  }
  function syncAddressForm() {
    const data = readAddressData();
    const values = {
      "#addrPostal": data.toPostal,
      "#addrTo": data.toName,
      "#addrAddress1": data.toAddress1,
      "#addrAddress2": data.toAddress2,
      "#addrFromPostal": data.fromPostal,
      "#addrFrom": data.fromName,
      "#addrFromAddress1": data.fromAddress1,
      "#addrFromAddress2": data.fromAddress2
    };
    Object.keys(values).forEach(function (sel) {
      const el = $(sel);
      if (el && document.activeElement !== el) el.value = values[sel];
    });
  }
  function bindAddressForm() {
    const form = $("#addressForm");
    if (!form) return;
    const collect = function () {
      return {
        toPostal: ($("#addrPostal") || {}).value,
        toName: ($("#addrTo") || {}).value,
        toAddress1: ($("#addrAddress1") || {}).value,
        toAddress2: ($("#addrAddress2") || {}).value,
        fromPostal: ($("#addrFromPostal") || {}).value,
        fromName: ($("#addrFrom") || {}).value,
        fromAddress1: ($("#addrFromAddress1") || {}).value,
        fromAddress2: ($("#addrFromAddress2") || {}).value
      };
    };
    const update = function (preview) {
      ["#addrPostal", "#addrFromPostal"].forEach(function (sel) {
        const el = $(sel);
        if (!el) return;
        const digits = digitsOf(el.value).slice(0, 7);
        if (el.value !== digits) el.value = digits;
      });
      writeAddressData(collect());
      paintCanvas();
      markSaved();
      queueHistory();
      if (preview && state.side !== "omote") {
        switchSide("omote");
        switchTab("address");
      }
    };
    form.addEventListener("input", function (e) {
      if (!e.target.matches("input, textarea")) return;
      update(true);
    });
    form.addEventListener("change", function (e) {
      if (!e.target.matches("input, textarea")) return;
      update(false);
      pushHistory();
    });
    form.addEventListener("focusout", function () {
      setTimeout(syncAddressForm, 0);
    });
  }

  /* ---------------------------------------------------------
     タブ・パネル
     --------------------------------------------------------- */
  function switchTab(name) {
    $$(".ng-tab").forEach(function (btn) {
      const on = btn.dataset.tab === name;
      btn.classList.toggle("is-active", on);
      btn.setAttribute("aria-selected", on ? "true" : "false");
      if (on && btn.scrollIntoView) btn.scrollIntoView({ block: "nearest", inline: "center" });
    });
    $$(".ng-panel").forEach(function (panel) {
      panel.classList.toggle("is-active", panel.dataset.panel === name);
    });
  }
  function openSheetPanel() {
    rightPanel.classList.add("is-open");
    sheetBackdrop.hidden = false;
  }
  function closeSheet() {
    rightPanel.classList.remove("is-open");
    sheetBackdrop.hidden = true;
  }
  function switchSide(side) {
    if (side !== "ura" && side !== "omote") return;
    state.side = side;
    state.selectedId = null;
    state.snapLines = [];
    closeSheet();
    syncSideUI();
    const activeTab = $(".ng-tab.is-active");
    const tabName = activeTab ? activeTab.dataset.tab : "";
    if (side === "omote") switchTab("address");
    else if (tabName === "address") switchTab("templates");
    buildTemplates();
    buildLayers();
    buildProps();
    syncAddressForm();
    paintCanvas();
    markSaved();
  }

  function initPanels() {
    buildTemplates();
    buildPatterns();
    buildPalettes();
    buildStamps();
    buildTalents();
    buildTextPresets();
    buildLayers();
    buildProps();
    syncSideUI();
    syncAddressForm();
  }
  /* ---------------------------------------------------------
     プロパティ操作
     --------------------------------------------------------- */
  function applyProp(item, input, commit) {
    const prop = input.dataset.prop;
    if (!prop) return;
    let value;
    if (input.type === "checkbox") value = input.checked;
    else if (input.type === "range" || input.type === "number") {
      value = parseFloat(input.value);
      if (isNaN(value)) value = 0;
      if (input.min !== "") value = Math.max(parseFloat(input.min), value);
      if (input.max !== "") value = Math.min(parseFloat(input.max), value);
    } else value = input.value;

    if (prop === "customColor") {
      item.autoColor = false;
      item.customColor = value;
      item.color = value;
    } else if (prop === "value") {
      item.value = String(value).replace(/\D/g, "").slice(0, 7);
      if (input.value !== item.value) input.value = item.value;
    } else {
      item[prop] = value;
    }

    const out = input.parentElement && input.parentElement.querySelector('[data-out="' + prop + '"]');
    if (out) out.textContent = Math.round(value * 100) / 100;

    paintCanvas();
    buildLayers();
    markSaved();
    if (commit) pushHistory();
  }

  function handlePropEvent(e, commit) {
    const item = selectedItem();
    if (!item) return;
    const colorBtn = e.target.closest("[data-color]");
    if (colorBtn) {
      item.autoColor = true;
      item.color = colorBtn.dataset.color;
      delete item.customColor;
      pushHistory();
      buildProps();
      paintCanvas();
      markSaved();
      return;
    }
    const segBtn = e.target.closest("[data-seg-value]");
    if (segBtn) {
      const seg = segBtn.closest("[data-seg]");
      if (!seg) return;
      item[seg.dataset.seg] = segBtn.dataset.segValue;
      pushHistory();
      buildProps();
      buildLayers();
      paintCanvas();
      markSaved();
      return;
    }
    const actionBtn = e.target.closest("[data-action]");
    if (actionBtn) {
      runAction(actionBtn.dataset.action);
      return;
    }
    const input = e.target.closest("[data-prop]");
    if (!input) return;
    applyProp(item, input, commit);
  }

  function runAction(action) {
    const item = selectedItem();
    const card = currentCard();
    if (action === "reset") {
      if (!window.confirm("この端末の下書きを消して、最初からやり直しますか？")) return;
      state.cards = { ura: D.initialCard("ura"), omote: D.initialCard("omote") };
      state.side = "ura";
      state.selectedId = null;
      state.zoom = 1;
      pushHistory();
      syncSideUI();
      buildTemplates(); buildPatterns(); buildPalettes(); buildStamps();
      buildLayers(); buildProps(); syncAddressForm(); layoutCanvas(); paintCanvas(); saveDraft();
      closeSheet();
      toast("最初からやり直しました");
      return;
    }
    if (!item) return;
    if (action === "duplicate") {
      const clone = deepCopy(item);
      clone.id = D.nid(item.type === "text" ? "tx" : "it");
      clone.x += 20; clone.y += 20;
      if (clone.x + clone.w > W) clone.x = W - clone.w - 20;
      if (clone.y + clone.h > H) clone.y = H - clone.h - 20;
      card.items.push(clone);
      state.selectedId = clone.id;
      pushHistory(); buildLayers(); buildProps(); paintCanvas(); markSaved();
      toast("複製しました");
    } else if (action === "front") {
      const i = card.items.indexOf(item);
      if (i < card.items.length - 1) { card.items.splice(i, 1); card.items.push(item); }
      pushHistory(); buildLayers(); paintCanvas(); markSaved();
    } else if (action === "back") {
      const i = card.items.indexOf(item);
      if (i > 0) { card.items.splice(i, 1); card.items.unshift(item); }
      pushHistory(); buildLayers(); paintCanvas(); markSaved();
    } else if (action === "delete") {
      const i = card.items.indexOf(item);
      if (i >= 0) card.items.splice(i, 1);
      state.selectedId = null;
      pushHistory(); buildLayers(); buildProps(); paintCanvas(); markSaved(); closeSheet();
      toast("削除しました");
    } else if (action === "qr-update") {
      try {
        window.QREncoder.encode(item.data || "");
      } catch (err) {
        toast("QRに収まらない内容です。短くしてください", true);
        return;
      }
      pushHistory();
      paintCanvas();
      toast("QRコードを更新しました");
    } else if (action === "replace-image") {
      state.replaceImageId = item.id;
      imageInput.value = "";
      imageInput.click();
    }
  }

  function handleLayerClick(e) {
    const row = e.target.closest("[data-layer]");
    if (!row) return;
    const id = row.dataset.layer;
    const actionBtn = e.target.closest("[data-laction]");
    if (actionBtn) {
      const item = getItem(id);
      if (!item) return;
      const card = currentCard();
      const action = actionBtn.dataset.laction;
      const i = card.items.indexOf(item);
      if (action === "up" && i < card.items.length - 1) {
        card.items.splice(i, 1); card.items.splice(i + 1, 0, item);
      } else if (action === "down" && i > 0) {
        card.items.splice(i, 1); card.items.splice(i - 1, 0, item);
      } else if (action === "hide") {
        item.hidden = !item.hidden;
      } else if (action === "delete") {
        card.items.splice(i, 1);
        if (state.selectedId === id) state.selectedId = null;
      }
      pushHistory();
      buildLayers();
      if (state.selectedId === id) buildProps();
      paintCanvas();
      markSaved();
      return;
    }
    selectItem(id, true);
  }

  /* ---------------------------------------------------------
     イベント接続
     --------------------------------------------------------- */
  function bindPanels() {
    $$(".ng-tab").forEach(function (btn) {
      btn.addEventListener("click", function () { switchTab(btn.dataset.tab); });
    });
    templateGrid.addEventListener("click", function (e) {
      const btn = e.target.closest("[data-template]");
      if (!btn) return;
      applyTemplate(btn.dataset.template);
    });
    patternGrid.addEventListener("click", function (e) {
      const btn = e.target.closest("[data-pattern]");
      if (!btn) return;
      setPattern(btn.dataset.pattern);
    });
    paletteList.addEventListener("click", function (e) {
      const btn = e.target.closest("[data-palette]");
      if (!btn) return;
      setPalette(btn.dataset.palette);
    });
    stampGrid.addEventListener("click", function (e) {
      const btn = e.target.closest("[data-stamp]");
      if (!btn) return;
      addStamp(btn.dataset.stamp);
    });
    talentGrid.addEventListener("click", function (e) {
      const btn = e.target.closest("[data-talent]");
      if (!btn) return;
      addTalent(btn.dataset.talent);
    });
    textPresetList.addEventListener("click", function (e) {
      const btn = e.target.closest("[data-preset]");
      if (!btn) return;
      addTextPreset(parseInt(btn.dataset.preset, 10));
    });
    $("#addTextBtn").addEventListener("click", addBlankText);
    $("#uploadBtn").addEventListener("click", function () { imageInput.value = ""; imageInput.click(); });
    $("#addQrBtn").addEventListener("click", addQr);
    $("#switchOmoteBtn").addEventListener("click", function () { switchSide("omote"); switchTab("address"); });
    imageInput.addEventListener("change", function () { handleUpload(imageInput.files && imageInput.files[0]); });

    $$(".ng-side-switch button").forEach(function (btn) {
      btn.addEventListener("click", function () { switchSide(btn.dataset.side); });
    });
    $$(".ng-quick-actions button").forEach(function (btn) {
      btn.addEventListener("click", function () {
        const q = btn.dataset.quick;
        if (q === "text") { addBlankText(); switchTab("text"); }
        else if (q === "stamp") switchTab("stamps");
        else if (q === "talent") switchTab("talent");
        else if (q === "image") { switchTab("image"); imageInput.value = ""; imageInput.click(); }
      });
    });

    layerList.addEventListener("click", handleLayerClick);
    propsBody.addEventListener("input", function (e) { handlePropEvent(e, false); });
    propsBody.addEventListener("change", function (e) { handlePropEvent(e, true); });
    propsBody.addEventListener("click", function (e) {
      if (e.target.closest("[data-color],[data-seg-value],[data-action]")) handlePropEvent(e, true);
    });

    undoBtn.addEventListener("click", undo);
    redoBtn.addEventListener("click", redo);
    guideBtn.addEventListener("click", function () {
      state.showGuides = !state.showGuides;
      guideBtn.classList.toggle("is-active", state.showGuides);
      guideBtn.setAttribute("aria-pressed", state.showGuides ? "true" : "false");
      paintCanvas();
    });
    $("#zoomInBtn").addEventListener("click", function () {
      state.zoom = clamp(state.zoom + 0.1, 0.5, 1.8); layoutCanvas();
    });
    $("#zoomOutBtn").addEventListener("click", function () {
      state.zoom = clamp(state.zoom - 0.1, 0.5, 1.8); layoutCanvas();
    });
    $("#sheetCloseBtn").addEventListener("click", closeSheet);
    sheetBackdrop.addEventListener("click", closeSheet);
  }

  function bindExportUi() {
    const open = function () { exportModal.hidden = false; syncSideUI(); };
    const close = function () { exportModal.hidden = true; };
    $("#headSaveBtn").addEventListener("click", function () { exportPng("print", state.side); });
    $("#headShareBtn").addEventListener("click", open);
    $("#headPdfBtn").addEventListener("click", function () { exportPdf(); });
    $("#headSaveBtn").setAttribute("aria-haspopup", "false");
    $("#exportCloseBtn").addEventListener("click", close);
    exportModal.addEventListener("click", function (e) { if (e.target === exportModal) close(); });
    $("#savePngBtn").addEventListener("click", function () { exportPng("print", state.side); });
    $("#saveSharePngBtn").addEventListener("click", function () { exportPng("share", state.side); });
    $("#savePdfBtn").addEventListener("click", exportPdf);
    $("#shareBtn").addEventListener("click", shareCard);
    $("#xBtn").addEventListener("click", postToX);
    $("#modalSavePng").addEventListener("click", function () { exportPng("print", state.side); });
    $("#modalSaveSharePng").addEventListener("click", function () { exportPng("share", state.side); });
    $("#modalSaveBoth").addEventListener("click", function () {
      exportPng("print", "ura", true).then(function () { return exportPng("print", "omote", true); });
    });
    $("#modalSavePdf").addEventListener("click", exportPdf);
    $("#modalShare").addEventListener("click", shareCard);
    $("#modalX").addEventListener("click", postToX);
  }

  function bindKeyboard() {
    document.addEventListener("keydown", function (e) {
      const tag = (e.target.tagName || "").toLowerCase();
      const editing = tag === "input" || tag === "textarea" || tag === "select" || e.target.isContentEditable;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
        if (editing) return;
        e.preventDefault();
        if (e.shiftKey) redo(); else undo();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "d") {
        if (editing) return;
        e.preventDefault();
        runAction("duplicate");
        return;
      }
      if (editing) return;
      if (e.key === "Escape") {
        if (!exportModal.hidden) { exportModal.hidden = true; return; }
        if (rightPanel.classList.contains("is-open")) { closeSheet(); return; }
        if (state.selectedId) selectItem(null);
        return;
      }
      if (!state.selectedId) return;
      const item = selectedItem();
      if (!item) return;
      const step = e.shiftKey ? 10 : 1;
      if (e.key === "ArrowLeft") { e.preventDefault(); item.x -= step; paintCanvas(); markSaved(); queueHistory(); }
      else if (e.key === "ArrowRight") { e.preventDefault(); item.x += step; paintCanvas(); markSaved(); queueHistory(); }
      else if (e.key === "ArrowUp") { e.preventDefault(); item.y -= step; paintCanvas(); markSaved(); queueHistory(); }
      else if (e.key === "ArrowDown") { e.preventDefault(); item.y += step; paintCanvas(); markSaved(); queueHistory(); }
      else if (e.key === "Delete" || e.key === "Backspace") {
        e.preventDefault();
        runAction("delete");
      }
    });
  }
  /* ---------------------------------------------------------
     キャンバスのレイアウトと操作
     --------------------------------------------------------- */
  function scheduleRender() {
    if (rafId) return;
    rafId = requestAnimationFrame(function () {
      rafId = 0;
      paintCanvas();
    });
  }

  function layoutCanvas() {
    const cs = window.getComputedStyle(canvasShell);
    const padX = (parseFloat(cs.paddingLeft) || 0) + (parseFloat(cs.paddingRight) || 0);
    const avail = Math.max(240, canvasShell.clientWidth - padX);
    state.mobile = window.matchMedia("(max-width:1024px)").matches;
    const base = state.mobile ? avail / W : Math.min(avail / W, 0.92);
    const scale = clamp(base * state.zoom, 0.18, 2.2);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const k = scale * dpr;
    const cssW = Math.round(W * scale);
    const cssH = Math.round(H * scale);
    canvas.style.width = cssW + "px";
    canvas.style.height = cssH + "px";
    const targetW = Math.round(W * k);
    const targetH = Math.round(H * k);
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }
    state.displayScale = cssW / W;
    state.pixelRatio = k;
    zoomLabel.textContent = Math.round(state.displayScale * 100) + "%";
    paintCanvas();
  }

  function toDesign(e) {
    const r = canvas.getBoundingClientRect();
    return {
      x: (e.clientX - r.left) * W / r.width,
      y: (e.clientY - r.top) * H / r.height
    };
  }
  function toLocal(item, p) {
    const cx = item.x + item.w / 2, cy = item.y + item.h / 2;
    const a = -rad(item.rotation || 0);
    const dx = p.x - cx, dy = p.y - cy;
    return { x: dx * Math.cos(a) - dy * Math.sin(a), y: dx * Math.sin(a) + dy * Math.cos(a) };
  }
  function hitItem(p) {
    const items = currentCard().items;
    for (let i = items.length - 1; i >= 0; i--) {
      const item = items[i];
      if (item.hidden || item.locked) continue;
      const l = toLocal(item, p);
      if (Math.abs(l.x) <= item.w / 2 && Math.abs(l.y) <= item.h / 2) return item;
    }
    return null;
  }
  function hitHandle(item, p) {
    const l = toLocal(item, p);
    const hs = handleSize();
    const th = Math.max(hs * 2.4, 9 / (state.displayScale || 1));
    const corners = [
      [-item.w / 2, -item.h / 2], [item.w / 2, -item.h / 2],
      [item.w / 2, item.h / 2], [-item.w / 2, item.h / 2]
    ];
    for (let i = 0; i < corners.length; i++) {
      if (Math.abs(l.x - corners[i][0]) <= th && Math.abs(l.y - corners[i][1]) <= th) {
        return { mode: "resize", handle: corners[i] };
      }
    }
    const ro = rotOffset();
    if (Math.abs(l.x) <= th && Math.abs(l.y + item.h / 2 + ro) <= th) {
      return { mode: "rotate" };
    }
    return null;
  }
  function snapMove(item) {
    state.snapLines = [];
    const th = 7 / (state.displayScale || 1);
    const targetsX = [W / 2, 42, W - 42];
    const pointsX = [item.x, item.x + item.w / 2, item.x + item.w];
    for (let t = 0; t < targetsX.length; t++) {
      for (let p = 0; p < pointsX.length; p++) {
        if (Math.abs(pointsX[p] - targetsX[t]) <= th) {
          item.x += targetsX[t] - pointsX[p];
          state.snapLines.push({ x: targetsX[t] });
          t = targetsX.length;
          break;
        }
      }
    }
    const targetsY = [H / 2, 42, H - 42];
    const pointsY = [item.y, item.y + item.h / 2, item.y + item.h];
    for (let t = 0; t < targetsY.length; t++) {
      for (let p = 0; p < pointsY.length; p++) {
        if (Math.abs(pointsY[p] - targetsY[t]) <= th) {
          item.y += targetsY[t] - pointsY[p];
          state.snapLines.push({ y: targetsY[t] });
          t = targetsY.length;
          break;
        }
      }
    }
  }

  function onPointerDown(e) {
    if (e.button != null && e.button !== 0) return;
    const p = toDesign(e);
    const active = selectedItem();
    if (active) {
      const handle = hitHandle(active, p);
      if (handle) {
        state.drag = {
          mode: handle.mode, item: active, handle: handle.handle,
          start: p, startAngle: Math.atan2(p.y - (active.y + active.h / 2), p.x - (active.x + active.w / 2)),
          orig: { x: active.x, y: active.y, w: active.w, h: active.h, rotation: active.rotation || 0 },
          moved: false
        };
        canvas.setPointerCapture && canvas.setPointerCapture(e.pointerId);
        e.preventDefault();
        return;
      }
    }
    const item = hitItem(p);
    if (item) {
      if (state.selectedId !== item.id) selectItem(item.id, false);
      state.drag = {
        mode: "move", item: item, start: p,
        orig: { x: item.x, y: item.y, w: item.w, h: item.h, rotation: item.rotation || 0 },
        moved: false
      };
      canvas.setPointerCapture && canvas.setPointerCapture(e.pointerId);
      canvas.style.cursor = "grabbing";
      e.preventDefault();
    } else {
      state.drag = null;
      selectItem(null);
    }
  }

  function onPointerMove(e) {
    const drag = state.drag;
    if (!drag) {
      const p = toDesign(e);
      const active = selectedItem();
      const h = active ? hitHandle(active, p) : null;
      if (h) canvas.style.cursor = h.mode === "rotate" ? "grab" : "nwse-resize";
      else canvas.style.cursor = hitItem(p) ? "move" : "default";
      return;
    }
    const p = toDesign(e);
    const item = drag.item;
    if (drag.mode === "move") {
      item.x = drag.orig.x + (p.x - drag.start.x);
      item.y = drag.orig.y + (p.y - drag.start.y);
      snapMove(item);
      if (Math.abs(p.x - drag.start.x) + Math.abs(p.y - drag.start.y) > 1.5) drag.moved = true;
    } else if (drag.mode === "resize") {
      const l = toLocal({ x: drag.orig.x, y: drag.orig.y, w: drag.orig.w, h: drag.orig.h, rotation: drag.orig.rotation }, p);
      const sx = drag.handle[0] >= 0 ? 1 : -1;
      const sy = drag.handle[1] >= 0 ? 1 : -1;
      const fx = -sx * drag.orig.w / 2;
      const fy = -sy * drag.orig.h / 2;
      let nw = Math.max(24, Math.abs(l.x - fx));
      let nh = Math.max(24, Math.abs(l.y - fy));
      if (e.shiftKey && drag.orig.w > 0 && drag.orig.h > 0) {
        const ratio = drag.orig.w / drag.orig.h;
        if (nw / nh > ratio) nh = nw / ratio;
        else nw = nh * ratio;
      }
      const midLocalX = fx + sx * nw / 2;
      const midLocalY = fy + sy * nh / 2;
      const cx0 = drag.orig.x + drag.orig.w / 2;
      const cy0 = drag.orig.y + drag.orig.h / 2;
      const c = Math.cos(rad(drag.orig.rotation)), s = Math.sin(rad(drag.orig.rotation));
      const cx = cx0 + midLocalX * c - midLocalY * s;
      const cy = cy0 + midLocalX * s + midLocalY * c;
      item.w = nw;
      item.h = nh;
      item.x = cx - nw / 2;
      item.y = cy - nh / 2;
      drag.moved = true;
    } else if (drag.mode === "rotate") {
      const cx = drag.orig.x + drag.orig.w / 2;
      const cy = drag.orig.y + drag.orig.h / 2;
      const a = Math.atan2(p.y - cy, p.x - cx);
      let next = drag.orig.rotation + deg(a - drag.startAngle);
      if (e.shiftKey) next = Math.round(next / 15) * 15;
      next = ((next + 180) % 360 + 360) % 360 - 180;
      item.rotation = next;
      drag.moved = true;
    }
    paintCanvas();
  }

  function endDrag(e, cancelled) {
    if (!state.drag) return;
    const drag = state.drag;
    state.drag = null;
    state.snapLines = [];
    canvas.style.cursor = "default";
    if (drag.moved && !cancelled) {
      pushHistory();
      saveDraftSoon();
      buildLayers();
      if (state.selectedId) buildProps();
    }
    paintCanvas();
    if (!drag.moved && state.mobile && state.selectedId) {
      setTimeout(openSheetPanel, 60);
    }
  }

  function bindCanvas() {
    canvas.addEventListener("pointerdown", onPointerDown);
    canvas.addEventListener("pointermove", onPointerMove);
    canvas.addEventListener("pointerup", function (e) { endDrag(e, false); });
    canvas.addEventListener("pointercancel", function (e) { endDrag(e, true); });
    canvas.addEventListener("dblclick", function (e) {
      const item = hitItem(toDesign(e));
      if (!item) return;
      selectItem(item.id, false);
      if (state.mobile) openSheetPanel();
      setTimeout(function () {
        const ta = propsBody.querySelector('textarea[data-prop="text"]');
        if (ta && item.type === "text") ta.focus();
      }, 40);
    });
  }

  /* ---------------------------------------------------------
     書き出し・共有
     --------------------------------------------------------- */
  function renderToCanvas(side, targetW) {
    const card = state.cards[side];
    const scale = targetW / W;
    const c = document.createElement("canvas");
    c.width = Math.round(W * scale);
    c.height = Math.round(H * scale);
    const g = c.getContext("2d");
    g.setTransform(scale, 0, 0, scale, 0, 0);
    g.fillStyle = "#ffffff";
    g.fillRect(0, 0, W, H);
    renderCard(g, card, { fresh: true });
    return c;
  }
  function canvasBlob(c, type, quality) {
    return new Promise(function (resolve, reject) {
      c.toBlob(function (blob) {
        if (blob) resolve(blob); else reject(new Error("blob failed"));
      }, type, quality);
    });
  }
  function downloadBlob(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.style.display = "none";
    document.body.appendChild(a);
    a.click();
    setTimeout(function () {
      if (a.parentNode) a.parentNode.removeChild(a);
      URL.revokeObjectURL(url);
    }, 5000);
  }
  function waitForAssets(side) {
    const fonts = document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve();
    return fonts.then(function () {
      return preloadCardImages(state.cards[side]);
    }).then(function () {
      return new Promise(function (resolve) { setTimeout(resolve, 30); });
    });
  }

  function exportPng(kind, side, silent) {
    const cardSide = side === "omote" ? "omote" : "ura";
    toast("PNGを書き出しています…");
    return waitForAssets(cardSide).then(function () {
      const c = renderToCanvas(cardSide, kind === "share" ? 1080 : 1378);
      return canvasBlob(c, "image/png");
    }).then(function (blob) {
      downloadBlob(blob, "milli-letter-2027-" + cardSide + "-" + (kind === "share" ? "share" : "print") + ".png");
      if (!silent) toast(kind === "share" ? "共有用PNGを保存しました" : "印刷用PNGを保存しました");
    }).catch(function (err) {
      console.error(err);
      toast("PNGの書き出しに失敗しました", true);
    });
  }

  const MM_TO_PT = 72 / 25.4;
  function buildPdf(images) {
    const enc = new TextEncoder();
    const chunks = [];
    let length = 0;
    const push = function (data) {
      const b = typeof data === "string" ? enc.encode(data) : data;
      chunks.push(b);
      length += b.length;
    };
    const offsets = [];
    const obj = function (num, body) {
      offsets[num] = length;
      push(num + " 0 obj\n");
      body();
      push("\nendobj\n");
    };
    push("%PDF-1.4\n%\u00e2\u00e3\u00cf\u00d3\n");
    const n = images.length;
    const pageBase = 3;
    const contentBase = 3 + n;
    const imageBase = 3 + 2 * n;
    const pw = 100 * MM_TO_PT;
    const ph = 148 * MM_TO_PT;
    obj(1, function () { push("<< /Type /Catalog /Pages 2 0 R >>"); });
    const kids = images.map(function (_, i) { return (pageBase + i) + " 0 R"; }).join(" ");
    obj(2, function () { push("<< /Type /Pages /Kids [" + kids + "] /Count " + n + " >>"); });
    images.forEach(function (img, i) {
      obj(pageBase + i, function () {
        push("<< /Type /Page /Parent 2 0 R /MediaBox [0 0 " + pw.toFixed(2) + " " + ph.toFixed(2) +
          "] /Resources << /XObject << /Im0 " + (imageBase + i) + " 0 R >> >> /Contents " + (contentBase + i) + " 0 R >>");
      });
    });
    images.forEach(function (img, i) {
      const stream = "q\n" + pw.toFixed(2) + " 0 0 " + ph.toFixed(2) + " 0 0 cm\n/Im0 Do\nQ\n";
      obj(contentBase + i, function () {
        push("<< /Length " + enc.encode(stream).length + " >>\nstream\n");
        push(stream);
        push("endstream");
      });
    });
    images.forEach(function (img, i) {
      obj(imageBase + i, function () {
        push("<< /Type /XObject /Subtype /Image /Width " + img.width + " /Height " + img.height +
          " /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length " + img.jpeg.length + " >>\nstream\n");
        push(img.jpeg);
        push("\nendstream");
      });
    });
    const maxObj = 2 + 3 * n;
    const xref = length;
    push("xref\n0 " + (maxObj + 1) + "\n");
    push("0000000000 65535 f \n");
    for (let i = 1; i <= maxObj; i++) push(String(offsets[i]).padStart(10, "0") + " 00000 n \n");
    push("trailer\n<< /Size " + (maxObj + 1) + " /Root 1 0 R >>\nstartxref\n" + xref + "\n%%EOF\n");
    return new Blob(chunks, { type: "application/pdf" });
  }

  function exportPdf() {
    toast("PDFを書き出しています…");
    const fonts = document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve();
    return fonts.then(function () {
      return Promise.all([preloadCardImages(state.cards.ura), preloadCardImages(state.cards.omote)]);
    }).then(function () {
      const c1 = renderToCanvas("ura", 1378);
      const c2 = renderToCanvas("omote", 1378);
      return Promise.all([
        canvasBlob(c1, "image/jpeg", 0.92).then(function (b) { return b.arrayBuffer(); }),
        canvasBlob(c2, "image/jpeg", 0.92).then(function (b) { return b.arrayBuffer(); })
      ]).then(function (bufs) {
        return buildPdf([
          { jpeg: new Uint8Array(bufs[0]), width: c1.width, height: c1.height },
          { jpeg: new Uint8Array(bufs[1]), width: c2.width, height: c2.height }
        ]);
      });
    }).then(function (blob) {
      downloadBlob(blob, "milli-letter-2027.pdf");
      toast("PDF（両面）を保存しました");
    }).catch(function (err) {
      console.error(err);
      toast("PDFの書き出しに失敗しました", true);
    });
  }

  function shareText() {
    return "Milli Letterで2027年の年賀状をつくりました。 #MilliKit #BRANDNEWYEARS2027";
  }
  function shareCard() {
    toast("共有用の画像を準備しています…");
    const fonts = document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve();
    return fonts.then(function () {
      return Promise.all([preloadCardImages(state.cards.ura), preloadCardImages(state.cards.omote)]);
    }).then(function () {
      const sides = ["ura", "omote"];
      const jobs = sides.map(function (side) {
        const c = renderToCanvas(side, 1080);
        return canvasBlob(c, "image/png").then(function (blob) {
          return new File([blob], "milli-letter-2027-" + side + "-share.png", { type: "image/png" });
        });
      });
      return Promise.all(jobs);
    }).then(function (files) {
      const data = {
        title: "Milli Letter 年賀状メーカー",
        text: shareText(),
        files: files,
        url: "https://milli-kit.pages.dev/nengajo/"
      };
      if (navigator.canShare && navigator.canShare({ files: files })) return navigator.share(data);
      if (navigator.share) return navigator.share({ title: data.title, text: data.text, url: data.url });
      throw new Error("share unsupported");
    }).catch(function (err) {
      if (err && err.name === "AbortError") return;
      exportPng("share", state.side, true).then(function () {
        toast("この環境では共有に未対応です。保存したPNGをX/LINEに添付してください。");
      });
    });
  }
  function postToX() {
    const text = shareText();
    const url = "https://milli-kit.pages.dev/nengajo/";
    const intent = "https://x.com/intent/post?text=" + encodeURIComponent(text) + "&url=" + encodeURIComponent(url);
    const win = window.open(intent, "_blank", "noopener,noreferrer");
    exportPng("share", state.side, true).then(function () {
      if (!win) toast("Xを開けませんでした。共有用PNGを保存しました。", true);
      else toast("共有用PNGを保存しました。Xの投稿画面で添付してください。");
    });
  }

  /* ---------------------------------------------------------
     初期化
     --------------------------------------------------------- */
  function init() {
    state.mobile = window.matchMedia("(max-width:1024px)").matches;
    const restored = restoreDraft();
    initPanels();
    bindPanels();
    bindExportUi();
    bindKeyboard();
    bindCanvas();
    bindAddressForm();
    resetHistory();
    layoutCanvas();
    syncSideUI();
    if (restored) {
      saveState.textContent = "下書きを復元しました";
      toast("前回の下書きを復元しました。");
    } else {
      saveState.textContent = "下書きは自動保存されます";
    }
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(function () {
        paintCanvas();
        buildTemplates();
        buildPatterns();
        buildStamps();
      });
    }
    if ("ResizeObserver" in window) {
      const ro = new ResizeObserver(function () {
        const w = canvasShell.clientWidth;
        if (Math.abs(w - state.lastShellWidth) > 1) {
          state.lastShellWidth = w;
          layoutCanvas();
        }
      });
      ro.observe(canvasShell);
    }
    let resizeTimer = 0;
    window.addEventListener("resize", function () {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(layoutCanvas, 120);
    });
    if (window.matchMedia) {
      const mq = window.matchMedia("(max-width:1024px)");
      const onChange = function () {
        state.mobile = mq.matches;
        if (!state.mobile) closeSheet();
        layoutCanvas();
      };
      if (mq.addEventListener) mq.addEventListener("change", onChange);
      else if (mq.addListener) mq.addListener(onChange);
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
