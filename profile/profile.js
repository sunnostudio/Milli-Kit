// MilliProf Maker — 入力・描画・保存
"use strict";

(function () {
  const W = 1080;
  const H = 1350;
  const PAD = 70;

  const FONT_BODY = '"Zen Maru Gothic","Hiragino Sans","Hiragino Kaku Gothic ProN","Noto Sans JP","Yu Gothic",YuGothic,Meiryo,sans-serif';
  const FONT_DISPLAY = '"M PLUS Rounded 1c","Zen Maru Gothic","Hiragino Sans","Noto Sans JP",sans-serif';
  const FONT_EN = '"Barlow Condensed","Zen Maru Gothic",sans-serif';

  const DRAFT_KEY = (typeof PROF_DRAFT_KEY !== "undefined") ? PROF_DRAFT_KEY : "milliprof-draft-v1";

  const canvas = document.getElementById("card");
  const mainCtx = canvas.getContext("2d");
  let ctx = mainCtx;

  let state = {
    templateId: (typeof PROF_DEFAULT_TEMPLATE !== "undefined") ? PROF_DEFAULT_TEMPLATE : "raco",
    name: "",
    handle: "",
    fanName: "",
    fanMark: "",
    history: "",
    stream: "",
    song: "",
    message: "",
    photo: null,
    photoName: ""
  };

  let photoObjectUrl = "";
  let lastAuto = { fanName: "", fanMark: "" };
  let renderQueued = false;
  let saveTimer = 0;
  let toastTimer = 0;
  let importing = false;
  const bgCache = {};

  const els = {
    form: document.getElementById("profileForm"),
    talentChips: document.getElementById("talentChips"),
    comingSoon: document.getElementById("comingSoon"),
    name: document.getElementById("fieldName"),
    handle: document.getElementById("fieldHandle"),
    handlePrefix: document.getElementById("handlePrefix"),
    history: document.getElementById("fieldHistory"),
    historyList: document.getElementById("historyList"),
    fanName: document.getElementById("fieldFanName"),
    fanMark: document.getElementById("fieldFanMark"),
    stream: document.getElementById("fieldStream"),
    song: document.getElementById("fieldSong"),
    message: document.getElementById("fieldMessage"),
    messageCount: document.getElementById("messageCount"),
    photoBtn: document.getElementById("photoBtn"),
    photoClear: document.getElementById("photoClear"),
    photoName: document.getElementById("photoName"),
    photoInput: document.getElementById("photoInput"),
    saveBtn: document.getElementById("saveBtn"),
    headSave: document.getElementById("headSave"),
    shareBtn: document.getElementById("shareBtn"),
    xBtn: document.getElementById("xBtn"),
    resetBtn: document.getElementById("resetBtn"),
    linkerBtn: document.getElementById("linkerBtn"),
    linkerStatus: document.getElementById("linkerStatus"),
    toast: document.getElementById("toast"),
    themeColor: document.getElementById("themeColor")
  };

  /* =========================================================
     初期化
     ========================================================= */
  function init() {
    buildTalentChips();
    buildComingSoon();
    buildHistoryList();
    bindForm();
    bindPhoto();
    bindActions();
    bindLinker();
    loadDraft();

    const t = getTemplate(state.templateId);
    if (!state.fanName) state.fanName = t.fanName;
    if (!state.fanMark) state.fanMark = t.fanMark;
    lastAuto = { fanName: t.fanName, fanMark: t.fanMark };

    syncForm();
    applyTheme();
    updateCounter();
    render();

    // Webフォントは待てる範囲で待つ（失敗してもフォールバックで描画）
    const specs = [
      '700 20px "Zen Maru Gothic"',
      '900 64px "Zen Maru Gothic"',
      '800 64px "M PLUS Rounded 1c"',
      '700 20px "Barlow Condensed"'
    ];
    try {
      Promise.all(specs.map(function (s) { return document.fonts.load(s).catch(function () { return null; }); }))
        .then(function () { render(); });
      if (document.fonts && document.fonts.ready) {
        document.fonts.ready.then(function () { render(); });
      }
    } catch (e) { /* no-op */ }

    window.addEventListener("beforeunload", saveDraft);
    document.addEventListener("visibilitychange", function () {
      if (document.visibilityState === "hidden") saveDraft();
    });
  }

  function getTemplate(id) {
    return PROF_TEMPLATE_MAP[id] || PROF_TEMPLATE_MAP[PROF_DEFAULT_TEMPLATE] || PROF_TALENTS[0];
  }

  /* =========================================================
     UI構築
     ========================================================= */
  function buildTalentChips() {
    if (!els.talentChips) return;
    els.talentChips.innerHTML = "";
    PROF_TALENTS.forEach(function (t) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "talent-chip";
      btn.dataset.template = t.id;
      btn.setAttribute("role", "radio");
      btn.setAttribute("aria-checked", "false");
      btn.innerHTML =
        '<span class="talent-swatch" style="background:linear-gradient(135deg,' + t.colors.accent + ',' + t.colors.accent2 + ')">' + (t.id === "basic" ? "✦" : "") + '</span>' +
        '<span class="talent-meta">' +
          '<span class="talent-name">' + escapeHtml(t.label) + '</span>' +
          '<span class="talent-fan">' + escapeHtml(t.talentName) + '</span>' +
        '</span>';
      btn.addEventListener("click", function () { selectTemplate(t.id); });
      els.talentChips.appendChild(btn);
    });
    updateChips();
  }

  function buildComingSoon() {
    if (!els.comingSoon) return;
    const names = PROF_COMING_SOON.map(function (x) { return x.name; }).join("・");
    els.comingSoon.innerHTML = "<strong>他のタレントも順次追加予定：</strong>" + escapeHtml(names);
  }

  function buildHistoryList() {
    if (!els.historyList) return;
    els.historyList.innerHTML = "";
    PROF_HISTORY_SUGGESTIONS.forEach(function (v) {
      const o = document.createElement("option");
      o.value = v;
      els.historyList.appendChild(o);
    });
  }

  function updateChips() {
    if (!els.talentChips) return;
    Array.prototype.forEach.call(els.talentChips.querySelectorAll(".talent-chip"), function (b) {
      const on = b.dataset.template === state.templateId;
      b.classList.toggle("active", on);
      b.setAttribute("aria-checked", on ? "true" : "false");
    });
  }

  function applyTheme() {
    const t = getTemplate(state.templateId);
    const c = t.colors;
    const root = document.documentElement.style;
    root.setProperty("--accent", c.accent);
    root.setProperty("--accent2", c.accent2);
    root.setProperty("--soft", c.soft);
    root.setProperty("--paper", c.paper);
    root.setProperty("--card", c.card);
    root.setProperty("--ink", c.ink);
    root.setProperty("--muted", c.muted);
    root.setProperty("--line", c.line);
    if (els.themeColor) els.themeColor.setAttribute("content", c.accent);
  }

  function selectTemplate(id, opts) {
    opts = opts || {};
    const prev = getTemplate(state.templateId);
    const next = getTemplate(id);
    if (!next) return;

    // 自動入力のままなら新しいテンプレートの値に追従。手入力があれば尊重。
    if (!state.fanName || state.fanName === prev.fanName || state.fanName === lastAuto.fanName) {
      state.fanName = next.fanName;
    }
    if (!state.fanMark || state.fanMark === prev.fanMark || state.fanMark === lastAuto.fanMark) {
      state.fanMark = next.fanMark;
    }
    lastAuto = { fanName: next.fanName, fanMark: next.fanMark };
    state.templateId = next.id;

    syncForm();
    applyTheme();
    updateChips();
    scheduleRender();
    saveDraft();
    if (!opts.silent) {
      // テンプレート切替は静かに。トーストは出さない。
    }
  }

  /* =========================================================
     フォーム
     ========================================================= */
  function bindForm() {
    if (!els.form) return;
    els.form.addEventListener("submit", function (e) { e.preventDefault(); });

    els.form.addEventListener("input", function (e) {
      const key = e.target && e.target.dataset ? e.target.dataset.field : "";
      if (!key) return;
      state[key] = e.target.value;
      if (key === "handle") updateHandlePrefix();
      if (key === "message") updateCounter();
      scheduleRender();
      scheduleSave();
    });

    els.form.addEventListener("change", function (e) {
      const key = e.target && e.target.dataset ? e.target.dataset.field : "";
      if (key === "handle") {
        state.handle = normalizeHandle(state.handle);
        els.handle.value = state.handle;
        updateHandlePrefix();
        scheduleRender();
        scheduleSave();
      }
    });

    if (els.handle) {
      els.handle.addEventListener("blur", function () {
        state.handle = normalizeHandle(state.handle);
        els.handle.value = state.handle;
        updateHandlePrefix();
        scheduleRender();
        saveDraft();
      });
    }
  }

  function syncForm() {
    setInput(els.name, state.name);
    setInput(els.handle, state.handle);
    updateHandlePrefix();
    setInput(els.history, state.history);
    setInput(els.fanName, state.fanName);
    setInput(els.fanMark, state.fanMark);
    setInput(els.stream, state.stream);
    setInput(els.song, state.song);
    setInput(els.message, state.message);
    if (els.photoName) els.photoName.textContent = state.photo ? (state.photoName || "選択済み") : "未選択";
    if (els.photoClear) els.photoClear.hidden = !state.photo;
    updateChips();
    updateCounter();
  }

  function setInput(el, value) {
    if (!el) return;
    const v = value == null ? "" : String(value);
    if (el.value !== v) el.value = v;
  }

  function updateCounter() {
    if (els.messageCount) els.messageCount.textContent = String((state.message || "").length);
  }

  function updateHandlePrefix() {
    if (!els.handlePrefix || !els.handle) return;
    const v = String(els.handle.value || "").trim();
    const isUrl = /^(https?:\/\/|(?:www\.)?(?:x|twitter)\.com\/)/i.test(v);
    els.handlePrefix.hidden = isUrl;
  }

  function normalizeHandle(v) {
    v = String(v == null ? "" : v).trim();
    v = v.replace(/^https?:\/\/(?:www\.)?(?:x|twitter)\.com\//i, "");
    v = v.replace(/^@+/, "");
    v = v.replace(/[/?#].*$/, "");
    return v.trim().slice(0, 20);
  }

  function scheduleRender() {
    if (renderQueued) return;
    renderQueued = true;
    requestAnimationFrame(function () {
      renderQueued = false;
      render();
    });
  }

  function scheduleSave() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(saveDraft, 350);
  }

  /* =========================================================
     写真
     ========================================================= */
  function bindPhoto() {
    if (!els.photoBtn || !els.photoInput) return;
    els.photoBtn.addEventListener("click", function () { els.photoInput.click(); });
    els.photoInput.addEventListener("change", function (e) {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      if (!/^image\//.test(file.type)) {
        toast("画像ファイルを選んでください。");
        return;
      }
      if (file.size > 12 * 1024 * 1024) {
        toast("12MB以下の画像を選んでください。");
        return;
      }
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = function () {
        if (photoObjectUrl) URL.revokeObjectURL(photoObjectUrl);
        photoObjectUrl = url;
        state.photo = img;
        state.photoName = file.name;
        syncForm();
        render();
        saveDraft();
      };
      img.onerror = function () {
        URL.revokeObjectURL(url);
        toast("この画像は読み込めませんでした。別の形式でお試しください。");
      };
      img.src = url;
    });

    if (els.photoClear) {
      els.photoClear.addEventListener("click", function () {
        clearPhoto();
        render();
        saveDraft();
      });
    }
  }

  function clearPhoto() {
    if (photoObjectUrl) {
      URL.revokeObjectURL(photoObjectUrl);
      photoObjectUrl = "";
    }
    state.photo = null;
    state.photoName = "";
    if (els.photoInput) els.photoInput.value = "";
    syncForm();
  }

  /* =========================================================
     アクション
     ========================================================= */
  function bindActions() {
    [els.saveBtn, els.headSave].forEach(function (b) {
      if (b) b.addEventListener("click", function () { savePNG(); });
    });
    if (els.shareBtn) els.shareBtn.addEventListener("click", sharePNG);
    if (els.xBtn) els.xBtn.addEventListener("click", shareX);
    if (els.resetBtn) els.resetBtn.addEventListener("click", resetAll);
  }

  function canvasToBlob() {
    return new Promise(function (resolve, reject) {
      try {
        canvas.toBlob(function (blob) {
          if (blob) resolve(blob);
          else reject(new Error("toBlob returned null"));
        }, "image/png");
      } catch (e) {
        reject(e);
      }
    });
  }

  function fileName() {
    const t = getTemplate(state.templateId);
    const safe = String(state.name || "profile").replace(/[\\/:*?"<>|]/g, "").replace(/\s+/g, "-").slice(0, 40);
    return "milliprof-" + t.id + "-" + (safe || "profile") + ".png";
  }

  function downloadBlob(blob, name) {
    const a = document.createElement("a");
    const url = URL.createObjectURL(blob);
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
  }

  async function savePNG(silent) {
    try {
      render();
      const blob = await canvasToBlob();
      downloadBlob(blob, fileName());
      if (!silent) toast("PNGを保存しました。Xに添付して投稿できます。");
      return blob;
    } catch (e) {
      console.warn(e);
      toast("画像の保存に失敗しました。ページを再読み込みしてお試しください。");
      return null;
    }
  }

  async function sharePNG() {
    if (!navigator.share) {
      toast("このブラウザは共有に未対応です。PNGを保存してXに添付してください。");
      return;
    }
    try {
      render();
      const blob = await canvasToBlob();
      const file = new File([blob], fileName(), { type: "image/png" });
      if (navigator.canShare && !navigator.canShare({ files: [file] })) {
        toast("この端末は画像共有に未対応です。PNGを保存しました。");
        downloadBlob(blob, fileName());
        return;
      }
      await navigator.share({
        files: [file],
        text: shareText()
      });
      toast("共有メニューを開きました。");
    } catch (e) {
      if (e && e.name === "AbortError") return;
      console.warn(e);
      toast("共有に失敗しました。PNGを保存してお試しください。");
    }
  }

  function shareText() {
    const t = getTemplate(state.templateId);
    const name = String(state.name || "").trim();
    const who = name ? name + "の" : "";
    const shareUrl = (typeof PROF_SHARE_URL !== "undefined") ? PROF_SHARE_URL : "https://milli-kit.pages.dev/profile/";
    return who + (t.fanName || "ファン") + "プロフィールを作りました！ " + t.hashtag + "\n" + shareUrl;
  }

  function shareX() {
    const url = "https://x.com/intent/tweet?text=" + encodeURIComponent(shareText());
    window.open(url, "_blank", "noopener");
    toast("Xの投稿画面を開きました。保存したPNGを添付してください。");
  }

  function resetAll() {
    if (!confirm("入力内容と下書きをリセットしますか？")) return;
    try { localStorage.removeItem(DRAFT_KEY); } catch (e) {}
    clearPhoto();
    state = {
      templateId: (typeof PROF_DEFAULT_TEMPLATE !== "undefined") ? PROF_DEFAULT_TEMPLATE : "raco",
      name: "",
      handle: "",
      fanName: "",
      fanMark: "",
      history: "",
      stream: "",
      song: "",
      message: "",
      photo: null,
      photoName: ""
    };
    const t = getTemplate(state.templateId);
    state.fanName = t.fanName;
    state.fanMark = t.fanMark;
    lastAuto = { fanName: t.fanName, fanMark: t.fanMark };
    setLinkerStatus("");
    syncForm();
    applyTheme();
    render();
    saveDraft();
    toast("リセットしました。");
  }

  /* =========================================================
     下書き
     ========================================================= */
  function saveDraft() {
    try {
      const data = {
        templateId: state.templateId,
        name: state.name,
        handle: state.handle,
        fanName: state.fanName,
        fanMark: state.fanMark,
        history: state.history,
        stream: state.stream,
        song: state.song,
        message: state.message
      };
      localStorage.setItem(DRAFT_KEY, JSON.stringify(data));
    } catch (e) { /* quota / private mode */ }
  }

  function loadDraft() {
    try {
      const raw = localStorage.getItem(DRAFT_KEY);
      if (!raw) return;
      const d = JSON.parse(raw);
      if (!d || typeof d !== "object") return;
      if (d.templateId && PROF_TEMPLATE_MAP[d.templateId]) state.templateId = d.templateId;
      ["name", "handle", "fanName", "fanMark", "history", "stream", "song", "message"].forEach(function (k) {
        if (typeof d[k] === "string") state[k] = d[k];
      });
      const t = getTemplate(state.templateId);
      if (!state.fanName) state.fanName = t.fanName;
      if (!state.fanMark) state.fanMark = t.fanMark;
      lastAuto = { fanName: t.fanName, fanMark: t.fanMark };
    } catch (e) { /* ignore broken draft */ }
  }

  /* =========================================================
     Linker 読み込み
     ========================================================= */
  function bindLinker() {
    if (els.linkerBtn) els.linkerBtn.addEventListener("click", importFromLinker);
  }

  function setLinkerStatus(msg) {
    if (els.linkerStatus) els.linkerStatus.textContent = msg || "";
  }

  function loadScript(src) {
    return new Promise(function (resolve, reject) {
      const exists = Array.prototype.some.call(document.scripts, function (s) { return s.src === src; });
      if (exists) { resolve(); return; }
      const s = document.createElement("script");
      s.src = src;
      s.async = true;
      s.onload = function () { resolve(); };
      s.onerror = function () { reject(new Error("failed to load " + src)); };
      document.head.appendChild(s);
    });
  }

  async function ensureFirebase() {
    if (window.firebase && firebase.apps && firebase.apps.length) return;
    await loadScript("https://www.gstatic.com/firebasejs/10.12.2/firebase-app-compat.js");
    await loadScript("https://www.gstatic.com/firebasejs/10.12.2/firebase-auth-compat.js");
    await loadScript("https://www.gstatic.com/firebasejs/10.12.2/firebase-database-compat.js");
    if (!firebase.apps.length) {
      if (typeof firebaseConfig === "undefined") throw new Error("firebaseConfig is missing");
      firebase.initializeApp(firebaseConfig);
    }
  }

  function getAuthUser() {
    return new Promise(function (resolve) {
      let done = false;
      let unsub = null;
      const finish = function (u) {
        if (done) return;
        done = true;
        try { if (unsub) unsub(); } catch (e) {}
        resolve(u || null);
      };
      try {
        unsub = firebase.auth().onAuthStateChanged(function (u) { finish(u); });
      } catch (e) {
        finish(null);
        return;
      }
      setTimeout(function () {
        try { finish(firebase.auth().currentUser || null); } catch (e) { finish(null); }
      }, 3000);
    });
  }

  function extractHandle(v) {
    if (!v) return "";
    v = String(v).trim();
    const m = v.match(/(?:x|twitter)\.com\/([A-Za-z0-9_]+)/i);
    if (m) return m[1];
    v = v.replace(/^https?:\/\/[^/]+\//i, "");
    return normalizeHandle(v);
  }

  function resolveImageUrl(u) {
    if (!u) return "";
    u = String(u);
    if (/^(https?:|data:|blob:)/i.test(u)) return u;
    if (u.charAt(0) === "/") return u;
    if (u.indexOf("../") === 0) return u;
    return "../" + u.replace(/^\.\//, "");
  }

  function loadRemoteImage(src) {
    return new Promise(function (resolve, reject) {
      const img = new Image();
      img.crossOrigin = "anonymous";
      let settled = false;
      const timer = setTimeout(function () {
        if (settled) return;
        settled = true;
        reject(new Error("image timeout"));
      }, 7000);
      img.onload = function () {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        resolve(img);
      };
      img.onerror = function () {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        reject(new Error("image load error"));
      };
      img.src = src;
    });
  }

  async function importFromLinker() {
    if (importing) return;
    importing = true;
    if (els.linkerBtn) {
      els.linkerBtn.disabled = true;
      els.linkerBtn.textContent = "読み込み中…";
    }
    setLinkerStatus("Linkerのデータを確認しています…");

    try {
      await ensureFirebase();
      const user = await getAuthUser();
      if (!user) {
        setLinkerStatus("ログインが見つかりません。トップページでOrbisアカウントにログインしてから開いてください。");
        return;
      }

      const db = firebase.database();
      const results = await Promise.all([
        db.ref("millipro/users/" + user.uid + "/profile").once("value"),
        db.ref("millipro/linker/" + user.uid).once("value")
      ]);
      const p = results[0].val() || {};
      const l = results[1].val() || {};

      // Linker の ultimate はこのサイトのID、Orbis の ultimateOshi は共有ID。
      // 共有ID（rako など）は PROF_OSHI_ALIAS でこのサイトのIDに寄せる。
      const alias = (typeof PROF_OSHI_ALIAS !== "undefined") ? PROF_OSHI_ALIAS : {};
      const oshiCandidates = [l.ultimate, alias[p.ultimateOshi], p.ultimateOshi];
      const oshiId = oshiCandidates.find(function (id) {
        return id && PROF_TEMPLATE_MAP[id];
      }) || "";
      if (oshiId && oshiId !== state.templateId) {
        selectTemplate(oshiId, { silent: true });
      }

      const name = p.playerName || p.name || l.name || "";
      if (name) state.name = String(name).slice(0, 24);

      const handle = extractHandle(p.xUrl || l.xUrl || p.xId || p.xHandle || "");
      if (handle) state.handle = handle;

      const history = p.oshiHistory || l.oshiHistory || "";
      if (history) state.history = String(history).slice(0, 20);

      const kami = Array.isArray(l.kamiRows) && l.kamiRows.length ? l.kamiRows[0] : null;
      if (kami) {
        const stream = kami.title || kami.comment || "";
        if (stream) state.stream = String(stream).slice(0, 46);
      }

      const song = Array.isArray(l.songRows) && l.songRows.length ? l.songRows[0] : null;
      if (song) {
        const songText = song.title || song.comment || "";
        if (songText) state.song = String(songText).slice(0, 46);
      }

      const message = p.free || l.free || p.comment || p.playerMessage || "";
      if (message) state.message = String(message).slice(0, 140);

      const icon = p.icon || p.playerIcon || l.icon || user.photoURL || "";
      const iconStr = String(icon || "");
      const iconIsImage = /^(https?:|data:|\/|\.\.?\/)/i.test(iconStr) ||
        /\.(png|jpe?g|webp|gif|svg)(\?|#|$)/i.test(iconStr);
      let iconNote = "";
      if (iconIsImage) {
        try {
          const img = await loadRemoteImage(resolveImageUrl(iconStr));
          if (photoObjectUrl) URL.revokeObjectURL(photoObjectUrl);
          photoObjectUrl = "";
          state.photo = img;
          state.photoName = "Linkerアイコン";
        } catch (e) {
          iconNote = "（アイコン画像は読み込めませんでした）";
        }
      }

      syncForm();
      render();
      saveDraft();
      setLinkerStatus("読み込みました。内容を確認して整えてください。" + iconNote);
      toast("Milli Linkerから読み込みました。");
    } catch (e) {
      console.warn(e);
      setLinkerStatus("読み込みに失敗しました。通信環境を確認して再試行してください。");
    } finally {
      importing = false;
      if (els.linkerBtn) {
        els.linkerBtn.disabled = false;
        els.linkerBtn.textContent = "読み込む";
      }
    }
  }

  /* =========================================================
     描画ユーティリティ
     ========================================================= */
  function escapeHtml(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  function parseHex(hex) {
    let h = String(hex || "#000").replace("#", "").trim();
    if (h.length === 3) h = h.charAt(0) + h.charAt(0) + h.charAt(1) + h.charAt(1) + h.charAt(2) + h.charAt(2);
    const n = parseInt(h, 16);
    if (isNaN(n)) return { r: 0, g: 0, b: 0 };
    return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
  }

  function rgba(hex, a) {
    const c = parseHex(hex);
    return "rgba(" + c.r + "," + c.g + "," + c.b + "," + a + ")";
  }

  function mixHex(a, b, t) {
    const ca = parseHex(a);
    const cb = parseHex(b);
    return "rgb(" + Math.round(ca.r + (cb.r - ca.r) * t) + "," + Math.round(ca.g + (cb.g - ca.g) * t) + "," + Math.round(ca.b + (cb.b - ca.b) * t) + ")";
  }

  function roundRectPath(x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function wrapText(text, maxWidth) {
    const out = [];
    String(text).split("\n").forEach(function (para) {
      if (para === "") { out.push(""); return; }

      // 日本語は1文字、英数字は単語単位で折る。
      // 長い英単語だけは、枠に収まらない場合に1文字ずつに分解する。
      const units = [];
      const chars = Array.from(para);
      for (let i = 0; i < chars.length; i++) {
        const ch = chars[i];
        if (/[A-Za-z0-9_@#&.'’+\-]/.test(ch)) {
          let word = ch;
          while (i + 1 < chars.length && /[A-Za-z0-9_@#&.'’+\-]/.test(chars[i + 1])) {
            word += chars[++i];
          }
          if (word.length > 1 && ctx.measureText(word).width > maxWidth) {
            Array.from(word).forEach(function (w) { units.push(w); });
          } else {
            units.push(word);
          }
        } else {
          units.push(ch);
        }
      }

      let line = "";
      units.forEach(function (unit) {
        if (/^\s+$/.test(unit) && line === "") return;
        const test = line + unit;
        if (line && ctx.measureText(test).width > maxWidth) {
          out.push(line.replace(/\s+$/, ""));
          line = /^\s+$/.test(unit) ? "" : unit;
        } else {
          line = test;
        }
      });
      if (line) out.push(line.replace(/\s+$/, ""));
    });
    return out;
  }

  function fitText(text, box, opt) {
    opt = opt || {};
    const str = String(text == null ? "" : text).trim();
    if (!str || !box || box.w <= 0 || box.h <= 0) return;

    const max = opt.max || 40;
    const min = opt.min || 12;
    const lhRatio = opt.lineHeight || 1.35;
    const weight = opt.weight || 700;
    const family = opt.family || FONT_BODY;
    const color = opt.color || "#333";
    const align = opt.align || "left";
    const valign = opt.valign || "top";

    let size = max;
    let lines = [];
    let lh = 0;
    for (; size >= min; size--) {
      ctx.font = weight + " " + size + "px " + family;
      lines = wrapText(str, box.w);
      lh = size * lhRatio;
      if (lines.length * lh <= box.h) break;
    }
    if (size < min) {
      size = min;
      ctx.font = weight + " " + size + "px " + family;
      lines = wrapText(str, box.w);
      lh = size * lhRatio;
    }

    const total = lines.length * lh;
    ctx.save();
    ctx.translate(box.x + box.w / 2, box.y + box.h / 2);
    if (box.rot) ctx.rotate(box.rot * Math.PI / 180);
    ctx.beginPath();
    ctx.rect(-box.w / 2, -box.h / 2, box.w, box.h);
    ctx.clip();

    ctx.fillStyle = color;
    ctx.textBaseline = "middle";
    ctx.textAlign = align;

    const tx = align === "center" ? 0 : (align === "right" ? box.w / 2 : -box.w / 2);
    let startY;
    if (valign === "middle") startY = -total / 2 + lh / 2;
    else if (valign === "bottom") startY = box.h / 2 - total + lh / 2;
    else startY = -box.h / 2 + lh / 2;

    for (let i = 0; i < lines.length; i++) {
      ctx.fillText(lines[i], tx, startY + i * lh);
    }
    ctx.restore();
  }

  function fitLine(text, maxWidth, max, min, weight, family) {
    const str = String(text == null ? "" : text);
    let size = max;
    for (; size > min; size--) {
      ctx.font = weight + " " + size + "px " + family;
      if (ctx.measureText(str).width <= maxWidth) break;
    }
    return Math.max(size, min);
  }

  function drawPill(x, y, text, opt) {
    opt = opt || {};
    const size = opt.size || 17;
    const weight = opt.weight || 800;
    const family = opt.family || FONT_BODY;
    const padX = opt.padX || 15;
    const h = opt.h || 38;
    ctx.font = weight + " " + size + "px " + family;
    const tw = ctx.measureText(text).width;
    const w = tw + padX * 2;
    roundRectPath(x, y, w, h, h / 2);
    ctx.fillStyle = opt.bg || "rgba(0,0,0,.05)";
    ctx.fill();
    if (opt.border) {
      ctx.strokeStyle = opt.border;
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
    ctx.fillStyle = opt.color || "#333";
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText(text, x + padX, y + h / 2 + 1);
    return w;
  }

  function drawCover(img, x, y, w, h, r) {
    if (!img || !img.width || !img.height) return;
    const scale = Math.max(w / img.width, h / img.height);
    const dw = img.width * scale;
    const dh = img.height * scale;
    ctx.save();
    roundRectPath(x, y, w, h, r || 0);
    ctx.clip();
    ctx.drawImage(img, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
    ctx.restore();
  }

  /* =========================================================
     モチーフ
     ========================================================= */
  function drawStar(cx, cy, r) {
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const rr = i % 2 === 0 ? r : r * 0.44;
      const a = -Math.PI / 2 + i * Math.PI / 5;
      const x = cx + Math.cos(a) * rr;
      const y = cy + Math.sin(a) * rr;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
  }

  function drawSpark(cx, cy, r) {
    ctx.beginPath();
    ctx.moveTo(cx, cy - r);
    ctx.quadraticCurveTo(cx + r * 0.18, cy - r * 0.18, cx + r, cy);
    ctx.quadraticCurveTo(cx + r * 0.18, cy + r * 0.18, cx, cy + r);
    ctx.quadraticCurveTo(cx - r * 0.18, cy + r * 0.18, cx - r, cy);
    ctx.quadraticCurveTo(cx - r * 0.18, cy - r * 0.18, cx, cy - r);
    ctx.closePath();
  }

  function drawHeart(cx, cy, r) {
    ctx.beginPath();
    ctx.moveTo(cx, cy + r * 0.55);
    ctx.bezierCurveTo(cx - r * 1.2, cy - r * 0.15, cx - r * 0.55, cy - r * 0.95, cx, cy - r * 0.35);
    ctx.bezierCurveTo(cx + r * 0.55, cy - r * 0.95, cx + r * 1.2, cy - r * 0.15, cx, cy + r * 0.55);
    ctx.closePath();
  }

  function drawMoon(cx, cy, r) {
    ctx.beginPath();
    ctx.arc(cx, cy, r, Math.PI * 0.28, Math.PI * 1.72, false);
    ctx.arc(cx + r * 0.45, cy - r * 0.12, r * 0.82, Math.PI * 1.55, Math.PI * 0.45, true);
    ctx.closePath();
  }

  function drawNote(cx, cy, r) {
    ctx.beginPath();
    ctx.ellipse(cx - r * 0.25, cy + r * 0.55, r * 0.34, r * 0.25, -0.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(cx + r * 0.05, cy + r * 0.5);
    ctx.lineTo(cx + r * 0.05, cy - r * 0.55);
    ctx.quadraticCurveTo(cx + r * 0.58, cy - r * 0.35, cx + r * 0.58, cy + r * 0.02);
    ctx.lineWidth = r * 0.16;
    ctx.stroke();
  }

  function drawPaw(cx, cy, r) {
    ctx.beginPath();
    ctx.ellipse(cx, cy + r * 0.25, r * 0.46, r * 0.38, 0, 0, Math.PI * 2);
    ctx.fill();
    const toes = [
      { x: -0.42, y: -0.25, rx: 0.20, ry: 0.25, rot: -0.3 },
      { x: -0.14, y: -0.48, rx: 0.19, ry: 0.24, rot: -0.1 },
      { x: 0.16, y: -0.48, rx: 0.19, ry: 0.24, rot: 0.1 },
      { x: 0.44, y: -0.24, rx: 0.20, ry: 0.25, rot: 0.3 }
    ];
    toes.forEach(function (t) {
      ctx.beginPath();
      ctx.ellipse(cx + r * t.x, cy + r * t.y, r * t.rx, r * t.ry, t.rot, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  function drawChoco(cx, cy, r) {
    const s = r * 0.78;
    roundRectPath(cx - s, cy - s, s * 2, s * 2, r * 0.12);
    ctx.fill();
    ctx.save();
    ctx.globalAlpha *= 0.55;
    ctx.strokeStyle = "rgba(255,255,255,.9)";
    ctx.lineWidth = Math.max(1.5, r * 0.06);
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.moveTo(cx - s + (i + 1) * (s * 2 / 3), cy - s);
      ctx.lineTo(cx - s + (i + 1) * (s * 2 / 3), cy + s);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx - s, cy - s + (i + 1) * (s * 2 / 3));
      ctx.lineTo(cx + s, cy - s + (i + 1) * (s * 2 / 3));
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawShell(cx, cy, r) {
    ctx.beginPath();
    ctx.moveTo(cx - r * 0.85, cy + r * 0.35);
    ctx.quadraticCurveTo(cx - r * 0.95, cy - r * 0.62, cx, cy - r * 0.8);
    ctx.quadraticCurveTo(cx + r * 0.95, cy - r * 0.62, cx + r * 0.85, cy + r * 0.35);
    ctx.quadraticCurveTo(cx, cy + r * 0.92, cx - r * 0.85, cy + r * 0.35);
    ctx.closePath();
    ctx.stroke();
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath();
      ctx.moveTo(cx, cy + r * 0.35);
      ctx.lineTo(cx + i * r * 0.3, cy - r * 0.62);
      ctx.stroke();
    }
  }

  function drawSun(cx, cy, r) {
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.46, 0, Math.PI * 2);
    ctx.stroke();
    for (let i = 0; i < 8; i++) {
      const a = i * Math.PI / 4;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * r * 0.62, cy + Math.sin(a) * r * 0.62);
      ctx.lineTo(cx + Math.cos(a) * r * 0.92, cy + Math.sin(a) * r * 0.92);
      ctx.stroke();
    }
  }

  function drawTulip(cx, cy, r) {
    ctx.beginPath();
    ctx.moveTo(cx, cy + r * 0.55);
    ctx.quadraticCurveTo(cx - r * 0.75, cy + r * 0.1, cx - r * 0.55, cy - r * 0.45);
    ctx.quadraticCurveTo(cx - r * 0.2, cy - r * 0.2, cx, cy - r * 0.55);
    ctx.quadraticCurveTo(cx + r * 0.2, cy - r * 0.2, cx + r * 0.55, cy - r * 0.45);
    ctx.quadraticCurveTo(cx + r * 0.75, cy + r * 0.1, cx, cy + r * 0.55);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(cx, cy + r * 0.5);
    ctx.lineTo(cx, cy + r * 0.95);
    ctx.lineWidth = Math.max(2, r * 0.08);
    ctx.stroke();
  }

  function drawJelly(cx, cy, r) {
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.62, Math.PI, 0);
    ctx.quadraticCurveTo(cx + r * 0.62, cy + r * 0.25, cx + r * 0.4, cy + r * 0.25);
    ctx.quadraticCurveTo(cx, cy + r * 0.4, cx - r * 0.4, cy + r * 0.25);
    ctx.quadraticCurveTo(cx - r * 0.62, cy + r * 0.25, cx - r * 0.62, cy);
    ctx.closePath();
    ctx.stroke();
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.moveTo(cx + i * r * 0.3, cy + r * 0.28);
      ctx.quadraticCurveTo(cx + i * r * 0.36, cy + r * 0.55, cx + i * r * 0.22, cy + r * 0.78);
      ctx.stroke();
    }
  }

  function drawDecoItem(d, t) {
    ctx.save();
    ctx.translate(d.x, d.y);
    ctx.rotate((d.rot || 0) * Math.PI / 180);
    ctx.globalAlpha = d.a == null ? 0.12 : d.a;
    const color = d.color || t.colors.accent;
    const s = d.s || 50;
    ctx.fillStyle = color;
    ctx.strokeStyle = color;
    ctx.lineWidth = Math.max(2, s * 0.055);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    switch (d.type) {
      case "star": drawStar(0, 0, s / 2); ctx.fill(); break;
      case "spark": drawSpark(0, 0, s / 2); ctx.fill(); break;
      case "heart": drawHeart(0, 0, s / 2); ctx.fill(); break;
      case "circle": ctx.beginPath(); ctx.arc(0, 0, s / 2, 0, Math.PI * 2); ctx.stroke(); break;
      case "bubble":
        ctx.beginPath(); ctx.arc(0, 0, s / 2, 0, Math.PI * 2); ctx.stroke();
        ctx.beginPath(); ctx.arc(-s * 0.16, -s * 0.16, s * 0.08, 0, Math.PI * 2); ctx.fill();
        break;
      case "moon": drawMoon(0, 0, s / 2); ctx.fill(); break;
      case "note": drawNote(0, 0, s / 2); break;
      case "paw": drawPaw(0, 0, s / 2); break;
      case "choco": drawChoco(0, 0, s / 2); break;
      case "shell": drawShell(0, 0, s / 2); break;
      case "sun": drawSun(0, 0, s / 2); break;
      case "tulip": drawTulip(0, 0, s / 2); break;
      case "jelly": drawJelly(0, 0, s / 2); break;
      default: break;
    }
    ctx.restore();
  }

  /* =========================================================
     背景
     ========================================================= */
  function drawBackground(t) {
    const c = t.colors;
    ctx.fillStyle = c.paper;
    ctx.fillRect(0, 0, W, H);

    const g1 = ctx.createRadialGradient(90, 70, 0, 90, 70, 640);
    g1.addColorStop(0, rgba(c.accent, 0.12));
    g1.addColorStop(1, rgba(c.accent, 0));
    ctx.fillStyle = g1;
    ctx.fillRect(0, 0, W, H);

    const g2 = ctx.createRadialGradient(1010, 1280, 0, 1010, 1280, 620);
    g2.addColorStop(0, rgba(c.accent2, 0.14));
    g2.addColorStop(1, rgba(c.accent2, 0));
    ctx.fillStyle = g2;
    ctx.fillRect(0, 0, W, H);

    // 方眼ドット
    ctx.fillStyle = rgba(c.ink, 0.05);
    for (let y = 24; y < H; y += 38) {
      for (let x = 24; x < W; x += 38) {
        ctx.beginPath();
        ctx.arc(x, y, 1.15, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    t.deco.forEach(function (d) { drawDecoItem(d, t); });
  }

  function getBackground(t) {
    if (bgCache[t.id]) return bgCache[t.id];
    const off = document.createElement("canvas");
    off.width = W;
    off.height = H;
    const prev = ctx;
    ctx = off.getContext("2d");
    drawBackground(t);
    ctx = prev;
    bgCache[t.id] = off;
    return off;
  }

  /* =========================================================
     カード描画
     ========================================================= */
  function render() {
    const t = getTemplate(state.templateId);
    ctx = mainCtx;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, W, H);
    ctx.drawImage(getBackground(t), 0, 0, W, H);

    drawHeader(t);
    drawPhoto(t);
    drawInfoCards(t);
    drawMessage(t);
    drawFooter(t);
  }

  function drawHeader(t) {
    const c = t.colors;

    ctx.save();
    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";

    ctx.fillStyle = c.accent;
    ctx.font = "700 20px " + FONT_BODY;
    ctx.fillText(t.copy, PAD, 96);

    ctx.fillStyle = c.muted;
    ctx.font = "700 14px " + FONT_EN;
    ctx.fillText("M I L L I P R O   F A N   P R O F I L E", PAD, 126);

    const name = String(state.name || "").trim() || "あなたの名前";
    fitText(name, { x: PAD, y: 136, w: 540, h: 76 }, {
      max: 64, min: 28, weight: 800, family: FONT_DISPLAY,
      color: c.ink, align: "left", valign: "bottom", lineHeight: 1.08
    });

    const handle = normalizeHandle(state.handle);
    ctx.font = "700 22px " + FONT_BODY;
    ctx.fillStyle = handle ? c.muted : rgba(c.muted, 0.55);
    ctx.fillText(handle ? "@" + handle : "@your_id", PAD, 238);

    drawPill(PAD, 262, t.id === "basic" ? "推し活プロフィール" : "推し：" + t.talentName, {
      size: 17, h: 38, padX: 15,
      bg: rgba(c.accent, 0.10),
      border: rgba(c.accent, 0.26),
      color: c.accent
    });

    // 右上：ファンネーム
    ctx.textAlign = "right";
    ctx.textBaseline = "alphabetic";
    ctx.fillStyle = c.muted;
    ctx.font = "700 13px " + FONT_EN;
    ctx.fillText("F A N   N A M E", W - PAD, 96);

    const fanName = String(state.fanName || "").trim() || t.fanName;
    const fanSize = fitLine(fanName, 340, 40, 22, 800, FONT_BODY);
    ctx.font = "800 " + fanSize + "px " + FONT_BODY;
    ctx.fillStyle = c.accent;
    ctx.fillText(fanName, W - PAD, 144, 340);

    const fanMark = String(state.fanMark || "").trim() || t.fanMark;
    ctx.font = "900 32px " + FONT_BODY;
    ctx.fillStyle = c.ink;
    ctx.fillText(fanMark, W - PAD, 190);

    ctx.font = "600 12px " + FONT_EN;
    ctx.fillStyle = c.muted;
    ctx.fillText(t.gen, W - PAD, 218);

    ctx.restore();
  }

  function drawPhoto(t) {
    const c = t.colors;
    const pw = 390;
    const ph = 470;
    const cx = PAD + pw / 2;
    const cy = 322 + ph / 2;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(-2.2 * Math.PI / 180);

    ctx.save();
    ctx.shadowColor = "rgba(50,30,10,.18)";
    ctx.shadowBlur = 30;
    ctx.shadowOffsetY = 16;
    roundRectPath(-pw / 2, -ph / 2, pw, ph, 14);
    ctx.fillStyle = c.card;
    ctx.fill();
    ctx.restore();

    roundRectPath(-pw / 2, -ph / 2, pw, ph, 14);
    ctx.strokeStyle = rgba(c.ink, 0.08);
    ctx.lineWidth = 2;
    ctx.stroke();

    const iw = pw - 40;
    const ih = iw;
    const ix = -pw / 2 + 20;
    const iy = -ph / 2 + 20;

    if (state.photo) {
      drawCover(state.photo, ix, iy, iw, ih, 6);
    } else {
      roundRectPath(ix, iy, iw, ih, 6);
      const grad = ctx.createLinearGradient(ix, iy, ix + iw, iy + ih);
      grad.addColorStop(0, rgba(c.accent, 0.18));
      grad.addColorStop(1, rgba(c.accent2, 0.24));
      ctx.fillStyle = grad;
      ctx.fill();

      ctx.save();
      roundRectPath(ix, iy, iw, ih, 6);
      ctx.clip();
      ctx.strokeStyle = rgba(c.card, 0.45);
      ctx.lineWidth = 1.5;
      for (let d = -ih; d < iw + ih; d += 22) {
        ctx.beginPath();
        ctx.moveTo(ix + d, iy);
        ctx.lineTo(ix + d - ih, iy + ih);
        ctx.stroke();
      }
      ctx.restore();

      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = rgba(c.ink, 0.55);
      ctx.font = "900 64px " + FONT_BODY;
      ctx.fillText(String(state.fanMark || "").trim() || t.fanMark, 0, iy + ih / 2 - 14);

      ctx.font = "700 14px " + FONT_EN;
      ctx.fillStyle = rgba(c.ink, 0.45);
      ctx.fillText("Y O U R   P H O T O", 0, iy + ih / 2 + 58);
    }

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = c.muted;
    ctx.font = "700 16px " + FONT_EN;
    ctx.fillText(t.id === "basic" ? "M Y   P R O F I L E" : "W I T H   " + t.talentEn.toUpperCase(), 0, ph / 2 - 38);

    ctx.strokeStyle = rgba(c.accent, 0.35);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-28, ph / 2 - 20);
    ctx.lineTo(28, ph / 2 - 20);
    ctx.stroke();

    // マスキングテープ
    ctx.save();
    ctx.translate(0, -ph / 2 + 8);
    ctx.rotate(-3 * Math.PI / 180);
    roundRectPath(-72, -17, 144, 34, 3);
    ctx.fillStyle = c.tape;
    ctx.fill();
    ctx.globalAlpha = 0.32;
    ctx.strokeStyle = rgba(c.card, 0.85);
    ctx.lineWidth = 1;
    for (let i = -60; i < 70; i += 10) {
      ctx.beginPath();
      ctx.moveTo(i, -15);
      ctx.lineTo(i + 6, 15);
      ctx.stroke();
    }
    ctx.restore();

    ctx.restore();
  }

  function drawIcon(type, cx, cy, size, color) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = 2.2;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    const r = size / 2;

    if (type === "clock") {
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.78, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.44);
      ctx.lineTo(0, 0);
      ctx.lineTo(r * 0.38, r * 0.2);
      ctx.stroke();
    } else if (type === "play") {
      ctx.beginPath();
      ctx.moveTo(-r * 0.42, -r * 0.6);
      ctx.lineTo(r * 0.62, 0);
      ctx.lineTo(-r * 0.42, r * 0.6);
      ctx.closePath();
      ctx.fill();
    } else if (type === "note") {
      ctx.beginPath();
      ctx.ellipse(-r * 0.2, r * 0.42, r * 0.3, r * 0.22, -0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(r * 0.08, r * 0.36);
      ctx.lineTo(r * 0.08, -r * 0.52);
      ctx.quadraticCurveTo(r * 0.55, -r * 0.34, r * 0.55, 0);
      ctx.stroke();
    } else if (type === "heart") {
      drawHeart(0, 0, r * 0.72);
      ctx.fill();
    } else {
      drawSpark(0, 0, r * 0.8);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawNoteCard(x, y, w, h, card, t) {
    const c = t.colors;
    ctx.save();
    ctx.translate(x + w / 2, y + h / 2);
    ctx.rotate((card.rot || 0) * Math.PI / 180);

    ctx.save();
    ctx.shadowColor = "rgba(50,30,10,.10)";
    ctx.shadowBlur = 20;
    ctx.shadowOffsetY = 9;
    roundRectPath(-w / 2, -h / 2, w, h, 18);
    ctx.fillStyle = c.card;
    ctx.fill();
    ctx.restore();

    roundRectPath(-w / 2, -h / 2, w, h, 18);
    ctx.strokeStyle = rgba(c.ink, 0.08);
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(-w / 2 + 44, 0, 24, 0, Math.PI * 2);
    ctx.fillStyle = rgba(card.tone, 0.14);
    ctx.fill();
    drawIcon(card.icon, -w / 2 + 44, 0, 22, card.tone);

    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";
    ctx.fillStyle = c.muted;
    ctx.font = "700 16px " + FONT_BODY;
    ctx.fillText(card.label, -w / 2 + 84, -h / 2 + 44);

    fitText(card.value, { x: -w / 2 + 84, y: -h / 2 + 54, w: w - 112, h: h - 68 }, {
      max: 28, min: 15, weight: 800, family: FONT_BODY,
      color: card.value === "未入力" ? rgba(c.muted, 0.55) : c.ink,
      align: "left", valign: "top", lineHeight: 1.35
    });

    ctx.restore();
  }

  function drawInfoCards(t) {
    const c = t.colors;
    const cards = [
      { label: "推し歴", value: String(state.history || "").trim() || "未入力", icon: "clock", tone: c.accent, rot: -0.8 },
      { label: "好きな配信・動画", value: String(state.stream || "").trim() || "未入力", icon: "play", tone: c.accent2, rot: 0.6 },
      { label: "好きな曲", value: String(state.song || "").trim() || "未入力", icon: "note", tone: c.accent, rot: -0.5 }
    ];
    cards.forEach(function (card, i) {
      drawNoteCard(500, 322 + i * 166, 510, 140, card, t);
    });
  }

  function drawMessage(t) {
    const c = t.colors;
    const x = PAD;
    const y = 830;
    const w = W - PAD * 2;
    const h = 300;

    ctx.save();
    ctx.translate(x + w / 2, y + h / 2);
    ctx.rotate(0.35 * Math.PI / 180);

    ctx.save();
    ctx.shadowColor = "rgba(50,30,10,.09)";
    ctx.shadowBlur = 22;
    ctx.shadowOffsetY = 10;
    roundRectPath(-w / 2, -h / 2, w, h, 22);
    ctx.fillStyle = c.soft;
    ctx.fill();
    ctx.restore();

    roundRectPath(-w / 2, -h / 2, w, h, 22);
    ctx.strokeStyle = rgba(c.accent, 0.22);
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = rgba(c.accent, 0.14);
    ctx.font = "900 120px Georgia,serif";
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    ctx.fillText("“", -w / 2 + 24, -h / 2 + 2);

    drawIcon("heart", -w / 2 + 52, -h / 2 + 56, 22, c.accent);
    ctx.fillStyle = c.accent;
    ctx.font = "800 18px " + FONT_BODY;
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText("推しのここが好き", -w / 2 + 72, -h / 2 + 56);

    const msg = String(state.message || "").trim();
    fitText(msg || "推しのここが好きなところを書いてみよう。", {
      x: -w / 2 + 56,
      y: -h / 2 + 84,
      w: w - 112,
      h: h - 116
    }, {
      max: 32, min: 15, weight: 700, family: FONT_BODY,
      color: msg ? c.ink : rgba(c.muted, 0.55),
      align: "left", valign: "top", lineHeight: 1.55
    });

    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    ctx.fillStyle = rgba(c.muted, 0.75);
    ctx.font = "700 13px " + FONT_EN;
    ctx.fillText("M I L L I P R O F   M A K E R", w / 2 - 30, h / 2 - 26);

    ctx.restore();
  }

  function drawFooter(t) {
    const c = t.colors;
    const y = 1210;

    ctx.save();
    ctx.strokeStyle = rgba(c.ink, 0.12);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(PAD, y);
    ctx.lineTo(W - PAD, y);
    ctx.stroke();

    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillStyle = c.accent;
    ctx.font = "800 22px " + FONT_DISPLAY;
    ctx.fillText("MilliProf Maker", PAD, y + 34);

    ctx.fillStyle = c.muted;
    ctx.font = "600 12px " + FONT_EN;
    ctx.fillText("B Y   M I L L I   K I T", PAD + 188, y + 35);

    ctx.textAlign = "right";
    ctx.font = "600 12px " + FONT_BODY;
    ctx.fillText("非公式ファンメイド / milli-kit.pages.dev", W - PAD, y + 35);

    ctx.beginPath();
    ctx.arc(W - PAD, y + 58, 3, 0, Math.PI * 2);
    ctx.fillStyle = c.accent;
    ctx.fill();
    ctx.restore();
  }

  /* =========================================================
     トースト
     ========================================================= */
  function toast(msg) {
    if (!els.toast) return;
    els.toast.textContent = msg;
    els.toast.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { els.toast.classList.remove("show"); }, 3600);
  }

  /* =========================================================
     起動
     ========================================================= */
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
