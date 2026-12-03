// MilliProf Maker — テンプレート定義
// 公式ミリプロフィールの画像・レイアウトは権利確認が取れるまで取り込みません。
// ここにあるのは Milli Kit オリジナルの台紙です。
"use strict";

const PROF_TALENTS = [
  {
    id: "basic",
    label: "ベーシック",
    short: "Basic",
    talentName: "フリー",
    talentEn: "Free",
    gen: "Milli Kit オリジナル",
    fanName: "ファン",
    fanMark: "✦",
    copy: "好きを、1枚に。",
    hashtag: "#MilliProfMaker #ミリプロ",
    colors: {
      accent: "#7c5fd0",
      accent2: "#e889bd",
      soft: "#f0e9ff",
      paper: "#fbf9ff",
      card: "#ffffff",
      ink: "#332b4a",
      muted: "#7d739b",
      line: "#e7dcfb",
      tape: "rgba(232,137,189,.42)"
    },
    deco: [
      { type: "spark", x: 972, y: 300, s: 150, a: 0.10, rot: 0 },
      { type: "heart", x: 70, y: 890, s: 48, a: 0.13, rot: -12 },
      { type: "star", x: 1006, y: 1080, s: 34, a: 0.16, rot: 8 },
      { type: "circle", x: 60, y: 250, s: 26, a: 0.12, rot: 0 }
    ]
  },
  {
    id: "raco",
    label: "らっ子",
    short: "Rakko",
    talentName: "音ノ瀬らこ",
    talentEn: "Otonose Raco",
    gen: "ミリプロNOVA",
    fanName: "らっ子",
    fanMark: "🦦💛",
    copy: "君に元気をおすそ分け！",
    hashtag: "#MilliProfMaker #ミリプロ #音ノ瀬らこ",
    colors: {
      accent: "#d39700",
      accent2: "#bb8e76",
      soft: "#fff1c9",
      paper: "#fffaf0",
      card: "#fffdf8",
      ink: "#4b3526",
      muted: "#8a6f5c",
      line: "#f0dfb5",
      tape: "rgba(255,217,74,.50)"
    },
    deco: [
      { type: "sun", x: 975, y: 292, s: 168, a: 0.11, rot: 0 },
      { type: "note", x: 58, y: 888, s: 54, a: 0.16, rot: -12 },
      { type: "shell", x: 1006, y: 1130, s: 58, a: 0.14, rot: 12 },
      { type: "star", x: 78, y: 250, s: 30, a: 0.17, rot: 0 },
      { type: "heart", x: 520, y: 1190, s: 32, a: 0.13, rot: 8 }
    ]
  },
  {
    id: "yura",
    label: "ゆらふぃら",
    short: "Yurafira",
    talentName: "ゆらぎゆら",
    talentEn: "Yuragi Yura",
    gen: "ミリプロNOVA",
    fanName: "ゆらふぃら",
    fanMark: "🌙🫧",
    copy: "あなたの心が休まる居場所に。",
    hashtag: "#MilliProfMaker #ミリプロ #ゆらぎゆら",
    colors: {
      accent: "#6f88b8",
      accent2: "#ab94d6",
      soft: "#e8f0fb",
      paper: "#f9fbff",
      card: "#ffffff",
      ink: "#2c3550",
      muted: "#6c7694",
      line: "#dbe6f7",
      tape: "rgba(171,148,214,.38)"
    },
    deco: [
      { type: "moon", x: 968, y: 286, s: 158, a: 0.10, rot: -12 },
      { type: "bubble", x: 58, y: 760, s: 68, a: 0.15, rot: 0 },
      { type: "bubble", x: 1010, y: 1080, s: 42, a: 0.15, rot: 0 },
      { type: "star", x: 80, y: 258, s: 30, a: 0.17, rot: 0 },
      { type: "jelly", x: 986, y: 930, s: 74, a: 0.11, rot: 0 }
    ]
  },
  {
    id: "konomi",
    label: "このっ子",
    short: "Kono-kko",
    talentName: "甘狼このみ",
    talentEn: "Amakami Konomi",
    gen: "0期生・創設メンバー",
    fanName: "このっ子",
    fanMark: "🐺🍫",
    copy: "えへへ、一緒に推し活しよう！",
    hashtag: "#MilliProfMaker #ミリプロ #甘狼このみ",
    colors: {
      accent: "#4f8794",
      accent2: "#a9714f",
      soft: "#dceff3",
      paper: "#f7fcfd",
      card: "#ffffff",
      ink: "#233a40",
      muted: "#5e7880",
      line: "#d4e9ed",
      tape: "rgba(169,113,79,.36)"
    },
    deco: [
      { type: "paw", x: 968, y: 286, s: 138, a: 0.10, rot: 14 },
      { type: "choco", x: 58, y: 878, s: 62, a: 0.13, rot: -10 },
      { type: "heart", x: 1008, y: 1090, s: 42, a: 0.15, rot: 8 },
      { type: "tulip", x: 82, y: 256, s: 44, a: 0.13, rot: -4 },
      { type: "spark", x: 520, y: 1200, s: 30, a: 0.14, rot: 0 }
    ]
  }
];

// 近日追加（選択不可のティザー表示）
const PROF_COMING_SOON = [
  { name: "ののの隊", talent: "音ノ乃のの" },
  { name: "こまめいと", talent: "小廻こま" },
  { name: "びぃの一族", talent: "あくび・でもんすぺーど" }
];

// 公式ミリプロフィール風テンプレートの受け入れ枠（保留中）
// 公式テンプレートは「再配布・自作発言・営利利用」が禁止されているため、
// 許諾が取れるまでリポジトリに画像・レイアウトを含めません。
// 許諾後は、この配列に { id, background, fields, ... } を追加し、
// profile.js に専用の描画処理を足して拡張します。
const PROF_OFFICIAL_TEMPLATES = [];

// 共有プロフィール（Milli Orbis）の推しID → このサイトのタレントID
const PROF_OSHI_ALIAS = {
  rako: "raco",
  rizu: "liz",
  tukuri: "tsukuri"
};

const PROF_TEMPLATE_MAP = PROF_TALENTS.reduce(function (map, t) {
  map[t.id] = t;
  return map;
}, {});

const PROF_DEFAULT_TEMPLATE = "raco";

const PROF_SHARE_URL = "https://milli-kit.pages.dev/profile/";

const PROF_DRAFT_KEY = "milliprof-draft-v1";

const PROF_HISTORY_SUGGESTIONS = [
  "半年未満",
  "半年〜1年",
  "1年",
  "2年",
  "3年以上"
];
