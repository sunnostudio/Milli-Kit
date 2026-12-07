/* =========================================================
   Milli Letter — 年賀状メーカー データ定義
   - 100mm × 148mm（縦）を 700 × 1036 の設計座標で扱う
   - すべてオリジナル。公式素材は使用しない。
   ========================================================= */
"use strict";

(function () {
  const W = 700;
  const H = 1036;
  const YEAR = "2027";

  const PALETTES = {
    shu: {
      id: "shu", name: "生成り×朱",
      bg: "#fbf4e6", paper: "#fffaf0", ink: "#2b2521", accent: "#b5382e",
      gold: "#b8912f", sub: "#e8d9c0", pattern: "#d8c3a2", bright: "#d9534a"
    },
    kin: {
      id: "kin", name: "藍×金",
      bg: "#17233a", paper: "#1d2b45", ink: "#f7efdc", accent: "#d8b25a",
      gold: "#e6c87a", sub: "#2a3b5b", pattern: "#3a4f73", bright: "#f0d38a"
    },
    shiro: {
      id: "shiro", name: "白×朱",
      bg: "#fffdf8", paper: "#ffffff", ink: "#24211e", accent: "#b5382e",
      gold: "#b8912f", sub: "#f1eadc", pattern: "#e5ddcd", bright: "#d9534a"
    },
    midori: {
      id: "midori", name: "若草×金",
      bg: "#eef2e6", paper: "#f8faf2", ink: "#22302a", accent: "#2f6b4f",
      gold: "#b8912f", sub: "#dce6d2", pattern: "#c6d5ba", bright: "#4f8a68"
    },
    momo: {
      id: "momo", name: "桃×金",
      bg: "#f9e9e7", paper: "#fff7f5", ink: "#3a2323", accent: "#a52a2a",
      gold: "#c09a4a", sub: "#f0d5d2", pattern: "#e3bdb8", bright: "#c94f4f"
    },
    yoru: {
      id: "yoru", name: "夜藍×金",
      bg: "#101820", paper: "#16222c", ink: "#f2ead8", accent: "#d8b25a",
      gold: "#e6c87a", sub: "#1e2b36", pattern: "#2a3b49", bright: "#f0d38a"
    },
    ao: {
      id: "ao", name: "青×金",
      bg: "#eaf2f4", paper: "#f6fbfc", ink: "#1f2d33", accent: "#2c6e7f",
      gold: "#b8912f", sub: "#d5e6ea", pattern: "#b9d4da", bright: "#4b93a5"
    },
    pop: {
      id: "pop", name: "推し色ポップ",
      bg: "#eef0ff", paper: "#ffffff", ink: "#2a2440", accent: "#e05a7a",
      gold: "#f2b544", sub: "#dfe3ff", pattern: "#cfd5f5", bright: "#ff8aa0"
    }
  };

  const PATTERNS = [
    { id: "washi", name: "和紙" },
    { id: "asanoha", name: "麻の葉" },
    { id: "seigaiha", name: "青海波" },
    { id: "ichimatsu", name: "市松" },
    { id: "shippo", name: "七宝" },
    { id: "gold", name: "金箔" },
    { id: "sunrise", name: "日の出" },
    { id: "kasumi", name: "霞" },
    { id: "suira", name: "流水" },
    { id: "gradient", name: "グラデーション" },
    { id: "plain", name: "無地" }
  ];

  const FONTS = {
    mincho: { id: "mincho", name: "明朝", stack: '"Shippori Mincho","Zen Old Mincho","Noto Serif JP","Yu Mincho",YuMincho,serif' },
    rounded: { id: "rounded", name: "丸ゴシック", stack: '"Zen Maru Gothic","M PLUS Rounded 1c","Hiragino Maru Gothic ProN","Yu Gothic",YuGothic,sans-serif' },
    gothic: { id: "gothic", name: "ゴシック", stack: '"Noto Sans JP","Hiragino Kaku Gothic ProN","Yu Gothic",YuGothic,Meiryo,sans-serif' }
  };

  const TEXT_PRESETS = [
    "謹賀新年",
    "新年あけましておめでとうございます\n本年もどうぞよろしく\nお願い申し上げます",
    "本年もどうぞよろしくお願い申し上げます",
    "2027年 元旦",
    "Happy New Year",
    "推しと迎える、新しい一年。"
  ];

  const MEMBERS = [
    { id: "konomi", name: "甘狼このみ", short: "このみ", color: "#5f97a4", img: "../images/talents/konomi.webp" },
    { id: "nono", name: "音ノ乃のの", short: "のの", color: "#6d609d", img: "../images/talents/nono.webp" },
    { id: "akubi", name: "あくび・でもんすぺーど", short: "あくび", color: "#5c1125", img: "../images/talents/akubi.webp" },
    { id: "koma", name: "小廻こま", short: "こま", color: "#d09559", img: "../images/talents/koma.webp" },
    { id: "raco", name: "音ノ瀬らこ", short: "らこ", color: "#cba60b", img: "../images/talents/rako.webp" },
    { id: "yura", name: "ゆらぎゆら", short: "ゆら", color: "#7f96bf", img: "../images/talents/yura.webp" },
    { id: "nuhu", name: "虹深°ぬふ", short: "ぬふ", color: "#c6989a", img: "../images/talents/nuhu.webp" },
    { id: "tsukuri", name: "眠雲ツクリ", short: "つくり", color: "#a8a6ab", img: "../images/talents/tukuri.webp" },
    { id: "rizu", name: "雨夜リズ", short: "りず", color: "#617a7a", img: "../images/talents/rizu.webp" },
    { id: "rei", name: "夕霧レイ", short: "レイ", color: "#7e97b1", img: "../images/talents/rei.webp" },
    { id: "mahoro", name: "鹿乃まほろ", short: "まほろ", color: "#EF454A", img: "../images/talents/mahoro.webp" },
    { id: "aoi", name: "海琳あおい", short: "あおい", color: "#7BC043", img: "../images/talents/aoi.webp" }
  ];

  /* ---------------------------------------------------------
     スタンプ SVG（viewBox 0 0 100 100）
     {c}=メイン色 / {a}=金 / {i}=墨 / {w}=白
     --------------------------------------------------------- */
  const STAMPS = [
    {
      id: "fuji", name: "富士", color: "accent",
      svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><circle cx="73" cy="24" r="11" fill="{a}" opacity=".9"/><path d="M8 84 L37 30 Q41 23 45 30 L57 52 L63 43 Q67 37 71 45 L92 84 Z" fill="{c}"/><path d="M29 47 L37 30 Q41 23 45 30 L53 45 L47 49 L41 42 L36 48 Z" fill="{w}"/><path d="M7 84 H93" stroke="{i}" stroke-width="3" stroke-linecap="round"/><path d="M17 73 Q29 67 41 73 M59 73 Q71 67 83 73" fill="none" stroke="{i}" stroke-width="2" stroke-linecap="round" opacity=".28"/></svg>`
    },
    {
      id: "sunrise", name: "初日の出", color: "accent",
      svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><circle cx="50" cy="50" r="17" fill="{c}"/><path d="M20 68 H80" stroke="{i}" stroke-width="3" stroke-linecap="round"/><path d="M18 80 Q31 72 44 80 T70 80 T96 80" fill="none" stroke="{a}" stroke-width="3" stroke-linecap="round"/><g fill="none" stroke="{a}" stroke-width="3" stroke-linecap="round"><path d="M50 16v9"/><path d="M26 27l6 6"/><path d="M74 27l-6 6"/><path d="M16 50h9"/><path d="M75 50h9"/></g></svg>`
    },
    {
      id: "kadomatsu", name: "門松", color: "accent",
      svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><path d="M38 86V34 M50 86V24 M62 86V38" stroke="{c}" stroke-width="7" stroke-linecap="round"/><path d="M30 52 Q48 42 68 52 M26 64 Q48 54 72 64" fill="none" stroke="{a}" stroke-width="3" stroke-linecap="round"/><path d="M28 86H72" stroke="{i}" stroke-width="3" stroke-linecap="round"/><path d="M36 28 Q49 16 62 28 Q49 35 36 28" fill="{a}"/><path d="M42 28 Q49 23 56 28" fill="none" stroke="{i}" stroke-width="1.6" opacity=".4"/></svg>`
    },
    {
      id: "ume", name: "梅", color: "accent",
      svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><path d="M16 86 Q30 62 48 54 Q68 45 84 22" fill="none" stroke="{i}" stroke-width="4" stroke-linecap="round"/><path d="M39 62 Q31 48 40 40 M59 51 Q64 37 76 36" fill="none" stroke="{i}" stroke-width="3" stroke-linecap="round"/><g fill="{c}"><g transform="translate(30 36)"><ellipse cy="-7" rx="4.4" ry="7"/><ellipse cy="-7" rx="4.4" ry="7" transform="rotate(72)"/><ellipse cy="-7" rx="4.4" ry="7" transform="rotate(144)"/><ellipse cy="-7" rx="4.4" ry="7" transform="rotate(216)"/><ellipse cy="-7" rx="4.4" ry="7" transform="rotate(288)"/></g><g transform="translate(66 28) scale(.8)"><ellipse cy="-7" rx="4.4" ry="7"/><ellipse cy="-7" rx="4.4" ry="7" transform="rotate(72)"/><ellipse cy="-7" rx="4.4" ry="7" transform="rotate(144)"/><ellipse cy="-7" rx="4.4" ry="7" transform="rotate(216)"/><ellipse cy="-7" rx="4.4" ry="7" transform="rotate(288)"/></g><g transform="translate(76 58) scale(.7)"><ellipse cy="-7" rx="4.4" ry="7"/><ellipse cy="-7" rx="4.4" ry="7" transform="rotate(72)"/><ellipse cy="-7" rx="4.4" ry="7" transform="rotate(144)"/><ellipse cy="-7" rx="4.4" ry="7" transform="rotate(216)"/><ellipse cy="-7" rx="4.4" ry="7" transform="rotate(288)"/></g></g><g fill="{a}"><circle cx="30" cy="36" r="3"/><circle cx="66" cy="28" r="2.5"/><circle cx="76" cy="58" r="2.2"/></g></svg>`
    },
    {
      id: "tsubaki", name: "椿", color: "accent",
      svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><path d="M18 80 Q34 62 46 52 Q62 38 84 34" fill="none" stroke="{i}" stroke-width="4" stroke-linecap="round"/><path d="M40 66 Q30 50 42 38 Q54 26 68 36 Q82 46 72 62 Q62 78 46 72 Z" fill="{c}"/><path d="M52 52 Q60 44 68 50 Q74 56 66 62 Q58 68 52 60 Z" fill="{w}" opacity=".55"/><path d="M28 74 Q20 62 26 52 Q38 52 42 64 Q42 74 28 74 Z" fill="{a}" opacity=".9"/><circle cx="58" cy="54" r="3" fill="{a}"/><path d="M58 57v10" stroke="{i}" stroke-width="2" stroke-linecap="round"/></svg>`
    },
    {
      id: "crane", name: "鶴", color: "accent",
      svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><path d="M50 46 L66 60 L48 72 L30 60 Z" fill="{c}"/><path d="M50 46 L22 28 L14 52 L30 60 Z" fill="{a}" opacity=".55"/><path d="M50 46 L64 24 L72 32 L64 58 Z" fill="{c}"/><path d="M64 24 L78 20 L72 34 Z" fill="{a}"/><path d="M30 60 L10 78 L28 78 L44 66 Z" fill="{c}"/><path d="M48 72 L42 90 M56 70 L60 88" fill="none" stroke="{i}" stroke-width="3" stroke-linecap="round"/><path d="M50 46 L34 58 L48 72" fill="none" stroke="{w}" stroke-width="2" opacity=".65"/><path d="M50 46 L55 58 L48 72" fill="none" stroke="{i}" stroke-width="1.4" opacity=".28"/><circle cx="70" cy="28" r="1.8" fill="{i}"/><path d="M72 34 L78 38" fill="none" stroke="{i}" stroke-width="1.6" opacity=".5"/></svg>`
    },
    {
      id: "turtle", name: "亀", color: "accent",
      svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><path d="M22 58 Q22 34 50 34 Q78 34 78 58 Q78 76 50 80 Q22 76 22 58 Z" fill="{c}"/><path d="M34 50 Q50 42 66 50 M30 62 Q50 54 70 62 M42 72 Q50 66 58 72" fill="none" stroke="{w}" stroke-width="3" stroke-linecap="round" opacity=".7"/><path d="M78 56 Q92 52 90 42 Q88 34 82 42 Q78 48 78 56 Z" fill="{a}"/><circle cx="85" cy="45" r="2" fill="{i}"/><path d="M28 74 L18 84 M36 78 L30 90 M64 78 L70 90 M72 74 L82 84" stroke="{i}" stroke-width="4" stroke-linecap="round"/></svg>`
    },
    {
      id: "fan", name: "扇", color: "accent",
      svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><path d="M50 84 L16 42 Q50 8 84 42 Z" fill="{c}"/><path d="M50 84 L16 42 Q50 8 84 42 Z" fill="none" stroke="{i}" stroke-width="2" opacity=".3"/><path d="M50 84 L28 44 M50 84 L38 32 M50 84 L50 28 M50 84 L62 32 M50 84 L72 44" stroke="{a}" stroke-width="2.4" stroke-linecap="round"/><path d="M50 84 L16 42 M50 84 L84 42" stroke="{i}" stroke-width="3" stroke-linecap="round"/><circle cx="50" cy="84" r="4" fill="{a}"/></svg>`
    },
    {
      id: "treasure", name: "宝船", color: "accent",
      svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><path d="M14 70 Q50 86 86 70 L78 88 H22 Z" fill="{c}"/><path d="M50 18 V62" stroke="{i}" stroke-width="3"/><path d="M50 22 Q74 34 68 58 H50 Z" fill="{w}" stroke="{i}" stroke-width="1.6" opacity=".85"/><path d="M50 28 Q32 40 36 58 H50 Z" fill="{a}" opacity=".85"/><path d="M30 70 Q50 78 70 70" fill="none" stroke="{a}" stroke-width="3"/><circle cx="50" cy="14" r="3" fill="{a}"/></svg>`
    },
    {
      id: "mochi", name: "鏡餅", color: "accent",
      svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><path d="M22 74 Q22 62 34 62 H66 Q78 62 78 74 Q78 86 66 86 H34 Q22 86 22 74 Z" fill="{w}" stroke="{i}" stroke-width="2"/><path d="M30 62 Q30 44 50 44 Q70 44 70 62 Z" fill="{w}" stroke="{i}" stroke-width="2"/><path d="M38 44 Q42 30 50 30 Q58 30 62 44" fill="{c}"/><path d="M50 18 Q62 18 62 30 Q50 32 50 18 Z" fill="{a}"/><path d="M24 84 H76" stroke="{i}" stroke-width="2" opacity=".3"/><circle cx="50" cy="32" r="3" fill="{i}"/></svg>`
    },
    {
      id: "daruma", name: "だるま", color: "accent",
      svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><path d="M50 14 Q78 14 80 50 Q82 86 50 88 Q18 86 20 50 Q22 14 50 14 Z" fill="{c}"/><path d="M34 36 Q42 30 46 38 Q42 44 34 36 Z" fill="{w}"/><path d="M66 36 Q58 30 54 38 Q58 44 66 36 Z" fill="{w}"/><circle cx="40" cy="36" r="2.4" fill="{i}"/><circle cx="60" cy="36" r="2.4" fill="{i}"/><path d="M38 54 Q50 48 62 54" fill="none" stroke="{i}" stroke-width="3" stroke-linecap="round"/><path d="M42 64 Q50 70 58 64" fill="none" stroke="{i}" stroke-width="3" stroke-linecap="round"/><path d="M50 52 Q52 58 50 62" stroke="{i}" stroke-width="2" stroke-linecap="round"/><path d="M26 72 Q50 80 74 72" fill="none" stroke="{a}" stroke-width="3" opacity=".7"/></svg>`
    },
    {
      id: "shimenawa", name: "しめ縄", color: "accent",
      svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><path d="M12 40 Q50 18 88 40" fill="none" stroke="{c}" stroke-width="9" stroke-linecap="round"/><path d="M16 42 Q50 24 84 42" fill="none" stroke="{i}" stroke-width="1.4" opacity=".25"/><path d="M30 36 L36 54 L42 36 L48 54 L54 36 L60 54 L66 36" fill="none" stroke="{w}" stroke-width="4" stroke-linejoin="round"/><path d="M20 50 Q18 64 26 72 M80 50 Q82 64 74 72" fill="none" stroke="{a}" stroke-width="3" stroke-linecap="round"/><circle cx="50" cy="58" r="4" fill="{a}"/></svg>`
    },
    {
      id: "snowflake", name: "雪花", color: "accent",
      svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><g fill="none" stroke="{c}" stroke-width="4" stroke-linecap="round"><path d="M50 10V90 M15 30L85 70 M15 70L85 30"/><path d="M50 22l-8-8M50 22l8-8M50 78l-8 8M50 78l8 8M24 38l-10-2M24 38l-2-10M76 62l10 2M76 62l2 10M24 62l-10 2M24 62l-2 10M76 38l10-2M76 38l2-10"/></g><circle cx="50" cy="50" r="5" fill="{a}"/></svg>`
    },
    {
      id: "cloud", name: "雲", color: "accent",
      svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><path d="M20 66 Q10 66 10 54 Q10 42 24 42 Q28 26 46 26 Q64 26 68 42 Q86 40 90 54 Q94 68 78 68 Z" fill="{c}"/><path d="M28 56 Q34 48 42 54 M52 50 Q60 44 68 52" fill="none" stroke="{w}" stroke-width="3" stroke-linecap="round" opacity=".75"/><path d="M20 76 Q34 70 48 76 T76 76" fill="none" stroke="{a}" stroke-width="3" stroke-linecap="round"/></svg>`
    },
    {
      id: "pine", name: "松", color: "accent",
      svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><path d="M20 84 Q44 66 54 44 Q62 26 82 18" fill="none" stroke="{i}" stroke-width="4" stroke-linecap="round"/><g fill="{c}"><path d="M54 44 Q34 36 24 48 Q42 52 54 44 Z"/><path d="M60 34 Q44 22 30 30 Q46 38 60 34 Z"/><path d="M68 26 Q58 12 44 16 Q54 28 68 26 Z"/><path d="M76 20 Q74 6 60 8 Q64 20 76 20 Z"/><path d="M46 58 Q28 58 20 70 Q38 70 46 58 Z"/></g><g fill="{a}"><circle cx="40" cy="30" r="3"/><circle cx="66" cy="20" r="2.5"/><circle cx="34" cy="62" r="2.5"/></g></svg>`
    },
    {
      id: "bamboo", name: "竹", color: "accent",
      svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><path d="M38 90V16 M56 90V26 M72 90V36" stroke="{c}" stroke-width="7" stroke-linecap="round"/><path d="M32 40h12M32 62h12M32 82h12M50 48h12M50 70h12M50 86h12M66 56h12M66 78h12" stroke="{i}" stroke-width="2" opacity=".3"/><g fill="{c}"><path d="M38 36 Q18 30 12 40 Q28 46 38 36 Z"/><path d="M56 46 Q76 38 84 48 Q68 54 56 46 Z"/><path d="M38 60 Q20 58 14 70 Q30 72 38 60 Z"/><path d="M72 66 Q90 62 94 74 Q78 76 72 66 Z"/></g></svg>`
    },
    {
      id: "sheep", name: "未（ひつじ）", color: "accent",
      svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><g fill="{w}" stroke="{i}" stroke-width="2"><circle cx="34" cy="44" r="12"/><circle cx="50" cy="34" r="13"/><circle cx="66" cy="44" r="12"/><circle cx="40" cy="60" r="13"/><circle cx="60" cy="60" r="13"/><circle cx="50" cy="48" r="14"/></g><path d="M40 46 Q50 38 60 46 Q66 54 60 62 Q50 70 40 62 Q34 54 40 46 Z" fill="{c}"/><circle cx="46" cy="50" r="2" fill="{i}"/><circle cx="54" cy="50" r="2" fill="{i}"/><path d="M46 58 Q50 62 54 58" fill="none" stroke="{i}" stroke-width="2" stroke-linecap="round"/><path d="M34 34 Q24 28 24 18 Q34 20 38 28 M66 34 Q76 28 76 18 Q66 20 62 28" fill="{a}"/><path d="M42 72v12M58 72v12" stroke="{i}" stroke-width="3" stroke-linecap="round"/></svg>`
    },
    {
      id: "mizuhiki", name: "水引", color: "accent",
      svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><path d="M50 50 Q20 20 18 38 Q16 56 50 50 Q80 20 82 38 Q84 56 50 50 Q20 80 18 62 Q16 44 50 50 Q80 80 82 62 Q84 44 50 50" fill="none" stroke="{c}" stroke-width="4" stroke-linecap="round"/><path d="M50 50 V78 M50 78 Q42 88 34 82 M50 78 Q58 88 66 82" fill="none" stroke="{a}" stroke-width="3" stroke-linecap="round"/><circle cx="50" cy="50" r="5" fill="{a}"/></svg>`
    },
    {
      id: "bell", name: "鈴", color: "accent",
      svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><path d="M32 66 Q28 34 50 26 Q72 34 68 66 Z" fill="{c}"/><path d="M32 66 Q50 74 68 66" fill="none" stroke="{i}" stroke-width="3"/><path d="M50 26 Q50 14 60 14" fill="none" stroke="{a}" stroke-width="3" stroke-linecap="round"/><circle cx="62" cy="14" r="4" fill="{a}"/><path d="M50 70 V80" stroke="{i}" stroke-width="3"/><circle cx="50" cy="84" r="5" fill="{a}"/><path d="M38 50 Q50 44 62 50" fill="none" stroke="{w}" stroke-width="2.4" opacity=".5"/></svg>`
    },
    {
      id: "kite", name: "凧", color: "accent",
      svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><path d="M50 10 L82 42 L50 82 L18 42 Z" fill="{c}"/><path d="M50 10 V82 M18 42 H82" stroke="{w}" stroke-width="2.4" opacity=".65"/><path d="M50 82 Q42 90 34 86 Q26 82 22 90" fill="none" stroke="{a}" stroke-width="3" stroke-linecap="round"/><circle cx="50" cy="42" r="5" fill="{a}"/><path d="M30 26 Q50 18 70 26" fill="none" stroke="{a}" stroke-width="2" opacity=".7"/></svg>`
    },
    {
      id: "torii", name: "鳥居", color: "accent",
      svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><path d="M14 26 Q50 18 86 26" fill="none" stroke="{c}" stroke-width="8" stroke-linecap="round"/><path d="M20 42 H80" stroke="{c}" stroke-width="6" stroke-linecap="round"/><path d="M30 26 V86 M70 26 V86" stroke="{c}" stroke-width="7" stroke-linecap="round"/><path d="M22 86 H78" stroke="{i}" stroke-width="3" stroke-linecap="round"/><path d="M30 54 H70" stroke="{a}" stroke-width="2.4"/><circle cx="50" cy="42" r="3" fill="{a}"/></svg>`
    },
    {
      id: "hagoita", name: "羽子板", color: "accent",
      svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><path d="M50 10 Q74 18 74 44 Q74 70 50 78 Q26 70 26 44 Q26 18 50 10 Z" fill="{c}"/><path d="M42 36 Q50 30 58 36 Q64 44 58 52 Q50 58 42 52 Q36 44 42 36 Z" fill="{w}"/><circle cx="46" cy="42" r="2" fill="{i}"/><circle cx="54" cy="42" r="2" fill="{i}"/><path d="M47 49 Q50 51 53 49" fill="none" stroke="{i}" stroke-width="1.6" stroke-linecap="round"/><path d="M50 78 V94" stroke="{i}" stroke-width="4" stroke-linecap="round"/><path d="M34 22 Q50 14 66 22" fill="none" stroke="{a}" stroke-width="3" opacity=".8"/></svg>`
    },
    {
      id: "bny-logo", name: "Brand New Years", color: "accent",
      src: "logos/brand-new-years.webp", logo: true, w: 268, h: 160
    },
    {
      id: "milli-kit-logo", name: "Milli Kit", color: "accent",
      src: "logos/milli-kit.webp", logo: true, w: 282, h: 75
    }
  ];

  const STAMP_MAP = {};
  STAMPS.forEach(function (s) { STAMP_MAP[s.id] = s; });

  /* ---------------------------------------------------------
     テンプレート
     --------------------------------------------------------- */
  let seq = 0;
  function nid(prefix) {
    seq += 1;
    return (prefix || "it") + "-" + Date.now().toString(36) + "-" + seq;
  }

  function text(opts) {
    return Object.assign({
      id: nid("tx"), type: "text", text: "謹賀新年",
      x: 60, y: 80, w: 300, h: 120,
      font: "mincho", size: 30, color: "ink", autoColor: true,
      vertical: false, align: "left", lineHeight: 1.6, letterSpacing: 0,
      weight: 700, rotation: 0, opacity: 1
    }, opts);
  }
  function stamp(id, opts) {
    return Object.assign({
      id: nid("st"), type: "stamp", stampId: id,
      x: 60, y: 60, w: 120, h: 120,
      color: "accent", autoColor: true, rotation: 0, opacity: 1
    }, opts);
  }
  function seal(opts) {
    return Object.assign({
      id: nid("se"), type: "seal", text: "寿",
      x: 560, y: 780, w: 80, h: 80,
      color: "accent", textColor: "#fff7ec", vertical: false,
      rotation: 0, opacity: 1
    }, opts);
  }
  function image(opts) {
    return Object.assign({
      id: nid("im"), type: "image", kind: "upload", src: "", name: "",
      x: 180, y: 400, w: 340, h: 300,
      frame: "rounded", radius: 18, imgScale: 1, imgX: 0, imgY: 0,
      border: 0, borderColor: "#ffffff", rotation: 0, opacity: 1
    }, opts);
  }
  function qr(opts) {
    return Object.assign({
      id: nid("qr"), type: "qr", data: "https://milli-kit.pages.dev/nengajo/",
      x: 520, y: 820, w: 120, h: 120, rotation: 0, opacity: 1
    }, opts);
  }
  function frame(opts) {
    return Object.assign({
      id: nid("fr"), type: "frame", style: "stamp",
      x: 560, y: 60, w: 92, h: 112, color: "gold", value: "",
      rotation: 0, opacity: 1
    }, opts);
  }
  function wordmark(opts) {
    return Object.assign({
      id: nid("wm"), type: "wordmark", text: "BRAND NEW YEARS 2027",
      x: 70, y: 824, w: 480, h: 30, color: "gold", size: 16,
      letterSpacing: 4, align: "left", rotation: 0, opacity: 1
    }, opts);
  }

  function backTemplate(id) {
    switch (id) {
      case "shu":
        return {
          id: "shu", name: "謹賀新年・朱", side: "ura",
          pattern: "washi", palette: "shu",
          frame: { x: 28, y: 28, w: 644, h: 980, color: "gold", width: 1, opacity: 0.5 },
          items: [
            text({ text: "2027", x: 60, y: 58, w: 200, h: 38, font: "gothic", size: 18, color: "gold", letterSpacing: 4, weight: 600 }),
            text({ text: "謹賀新年", x: 522, y: 112, w: 110, h: 420, font: "mincho", size: 74, color: "accent", vertical: true, align: "center", lineHeight: 1.1, weight: 800 }),
            text({ text: "新年あけまして\nおめでとうございます\n本年もどうぞ\nよろしくお願い申し上げます", x: 70, y: 560, w: 300, h: 220, font: "mincho", size: 21, color: "ink", lineHeight: 1.85, weight: 500 }),
            stamp("fuji", { x: 72, y: 748, w: 158, h: 158, color: "accent" }),
            stamp("sunrise", { x: 404, y: 776, w: 94, h: 94, color: "gold" }),
            seal({ text: "寿", x: 522, y: 760, w: 78, h: 78 }),
            wordmark({ x: 70, y: 930, w: 500, h: 24, size: 12, color: "gold", text: "BRAND NEW YEARS 2027" })
          ]
        };
      case "kin":
        return {
          id: "kin", name: "金彩・富士", side: "ura",
          pattern: "gold", palette: "kin",
          frame: { x: 34, y: 34, w: 632, h: 968, color: "gold", width: 1, opacity: 0.65 },
          items: [
            stamp("fuji", { x: 200, y: 600, w: 300, h: 300, color: "gold" }),
            stamp("sunrise", { x: 270, y: 526, w: 120, h: 120, color: "accent" }),
            text({ text: "BRAND NEW YEARS", x: 80, y: 92, w: 540, h: 26, font: "gothic", size: 14, color: "gold", letterSpacing: 7, align: "center", weight: 600 }),
            text({ text: "2027", x: 80, y: 128, w: 540, h: 98, font: "mincho", size: 72, color: "gold", align: "center", letterSpacing: 8, weight: 800 }),
            text({ text: "あけまして\nおめでとうございます", x: 80, y: 270, w: 540, h: 120, font: "mincho", size: 30, color: "ink", align: "center", lineHeight: 1.7, weight: 600 }),
            text({ text: "本年もよろしくお願いいたします", x: 80, y: 430, w: 540, h: 40, font: "mincho", size: 17, color: "ink", align: "center", letterSpacing: 2, weight: 500 }),
            stamp("ume", { x: 72, y: 770, w: 110, h: 110, color: "accent" }),
            seal({ text: "寿", x: 540, y: 800, w: 80, h: 80 }),
            wordmark({ x: 80, y: 916, w: 540, h: 24, size: 11, color: "gold", text: "MILLI KIT — HAPPY NEW YEAR", align: "center" })
          ]
        };
      case "simple":
        return {
          id: "simple", name: "余白・モダン", side: "ura",
          pattern: "plain", palette: "shiro",
          frame: { x: 38, y: 38, w: 624, h: 960, color: "gold", width: 1, opacity: 0.7 },
          items: [
            text({ text: "新年", x: 412, y: 150, w: 180, h: 500, font: "mincho", size: 108, color: "accent", vertical: true, align: "center", lineHeight: 1.1, weight: 800 }),
            text({ text: "あけまして\nおめでとうございます", x: 330, y: 190, w: 54, h: 430, font: "mincho", size: 22, color: "ink", vertical: true, align: "center", lineHeight: 1.5, weight: 500 }),
            text({ text: "2027", x: 84, y: 842, w: 200, h: 60, font: "gothic", size: 32, color: "gold", letterSpacing: 6, weight: 500 }),
            seal({ text: "寿", x: 92, y: 748, w: 68, h: 68 }),
            stamp("ume", { x: 96, y: 120, w: 104, h: 104, color: "accent" }),
            text({ text: "Milli Letter", x: 84, y: 912, w: 240, h: 26, font: "gothic", size: 13, color: "ink", letterSpacing: 3, weight: 500 }),
            wordmark({ x: 330, y: 912, w: 280, h: 22, size: 10, color: "gold", text: "BRAND NEW YEARS 2027", align: "right" })
          ]
        };
      case "pop":
        return {
          id: "pop", name: "推しと新年", side: "ura",
          pattern: "gradient", palette: "pop",
          frame: { x: 26, y: 26, w: 648, h: 984, color: "gold", width: 1, opacity: 0.55 },
          items: [
            image({
              kind: "talent", src: MEMBERS[4].img, name: MEMBERS[4].name,
              x: 360, y: 410, w: 300, h: 570, frame: "none", radius: 0,
              imgScale: 1, imgX: 0, imgY: 0, border: 0
            }),
            text({ text: "HAPPY\nNEW YEAR", x: 54, y: 92, w: 310, h: 150, font: "gothic", size: 46, color: "accent", lineHeight: 1.05, weight: 800, letterSpacing: 1 }),
            text({ text: "2027", x: 56, y: 258, w: 220, h: 58, font: "gothic", size: 34, color: "gold", letterSpacing: 8, weight: 700 }),
            text({ text: "推しと迎える、\n新しい一年。", x: 56, y: 344, w: 270, h: 100, font: "rounded", size: 22, color: "ink", lineHeight: 1.7, weight: 700 }),
            seal({ text: "推", x: 56, y: 470, w: 62, h: 62, color: "accent" }),
            wordmark({ x: 56, y: 900, w: 300, h: 24, size: 11, color: "gold", text: "MILLI KIT × BRAND NEW YEARS" }),
            text({ text: "#MilliKit", x: 56, y: 932, w: 200, h: 26, font: "gothic", size: 13, color: "accent", letterSpacing: 1, weight: 600 })
          ]
        };
      case "ume":
        return {
          id: "ume", name: "和モダン・梅", side: "ura",
          pattern: "asanoha", palette: "momo",
          frame: { x: 30, y: 30, w: 640, h: 976, color: "gold", width: 1, opacity: 0.55 },
          items: [
            stamp("ume", { x: 54, y: 64, w: 150, h: 150, color: "accent" }),
            text({ text: "新春", x: 520, y: 96, w: 130, h: 260, font: "mincho", size: 58, color: "accent", vertical: true, align: "center", lineHeight: 1.2, weight: 800 }),
            text({ text: "あけまして\nおめでとうございます", x: 86, y: 290, w: 360, h: 100, font: "mincho", size: 25, color: "ink", lineHeight: 1.8, weight: 600 }),
            text({ text: "本年もどうぞ\nよろしくお願い申し上げます", x: 86, y: 430, w: 330, h: 100, font: "mincho", size: 17, color: "ink", lineHeight: 1.9, weight: 500 }),
            stamp("pine", { x: 72, y: 760, w: 130, h: 130, color: "midori" }),
            stamp("crane", { x: 468, y: 690, w: 120, h: 120, color: "accent" }),
            text({ text: "2027", x: 86, y: 896, w: 220, h: 50, font: "gothic", size: 26, color: "gold", letterSpacing: 6, weight: 500 }),
            seal({ text: "寿", x: 526, y: 846, w: 70, h: 70 }),
            wordmark({ x: 86, y: 948, w: 400, h: 22, size: 10, color: "gold", text: "BRAND NEW YEARS 2027" })
          ]
        };
      default:
        return backTemplate("shu");
    }
  }

  function omoteTemplate(id) {
    const baseItems = function (opts) {
      const p = opts || {};
      return [
        /* 郵便はがきの表面に合わせた固定レイアウト。
           ここに含まれるアイテムは locked とし、ドラッグ・削除の対象外にする。 */
        frame({ style: "stamp", x: 52, y: 58, w: 86, h: 106, color: "accent", locked: true }),
        frame({ style: "postal", x: 376, y: 64, w: 248, h: 72, color: "ink", value: "1234567", locked: true }),
        text({ text: "〒", x: 340, y: 76, w: 30, h: 36, font: "gothic", size: 19, color: "ink", autoColor: true, weight: 500, locked: true }),
        text({ id: "omote-to", text: "山田 太郎 様", x: 566, y: 172, w: 108, h: 566, font: "mincho", size: 30, color: "ink", autoColor: true, vertical: true, align: "right", lineHeight: 1.55, weight: 600, locked: true }),
        text({ id: "omote-address", text: "東京都〇〇区〇〇 1-2-3\n〇〇マンション 101", x: 346, y: 182, w: 196, h: 610, font: "mincho", size: 19, color: "ink", autoColor: true, vertical: true, align: "right", lineHeight: 1.7, weight: 500, locked: true }),
        text({ text: "差出人", x: 54, y: 736, w: 120, h: 24, font: "gothic", size: 10, color: "muted", autoColor: true, letterSpacing: 3, weight: 600, locked: true }),
        text({ id: "omote-from-postal", text: "〒000-0000", x: 54, y: 762, w: 286, h: 24, font: "gothic", size: 11.5, color: "ink", autoColor: true, letterSpacing: 1, weight: 500, locked: true }),
        text({ id: "omote-from-address", text: "東京都〇〇区〇〇 4-5-6\n〇〇ビル 2F", x: 54, y: 790, w: 292, h: 58, font: "mincho", size: 12.5, color: "ink", autoColor: true, lineHeight: 1.7, weight: 500, locked: true }),
        text({ id: "omote-from", text: "Milli Kit ファン", x: 54, y: 856, w: 292, h: 32, font: "mincho", size: 16, color: "ink", autoColor: true, weight: 600, locked: true }),
        text({ text: "2027", x: 54, y: 922, w: 180, h: 30, font: "gothic", size: 15, color: "gold", autoColor: true, letterSpacing: 5, weight: 500, locked: true }),
        wordmark({ text: "MILLI LETTER — BRAND NEW YEARS 2027", x: 54, y: 960, w: 300, h: 20, size: 8.5, color: "gold", letterSpacing: 1.5, locked: true })
      ];
    };

    if (id === "modern") {
      return {
        id: "modern", name: "和モダン", side: "omote",
        pattern: "washi", palette: "shu",
        frame: { x: 28, y: 28, w: 644, h: 980, color: "gold", width: 1, opacity: 0.5 },
        items: baseItems()
      };
    }
    if (id === "minimal") {
      return {
        id: "minimal", name: "シンプル", side: "omote",
        pattern: "plain", palette: "shiro",
        frame: null,
        items: baseItems()
      };
    }
    return {
      id: "standard", name: "標準", side: "omote",
      pattern: "plain", palette: "shiro",
      frame: { x: 26, y: 26, w: 648, h: 984, color: "gold", width: 1, opacity: 0.5 },
      items: baseItems()
    };
  }

  const BACK_TEMPLATES = ["shu", "kin", "simple", "pop", "ume"];
  const OMOTE_TEMPLATES = ["standard", "modern", "minimal"];

  function makeBack(id) {
    const t = backTemplate(id);
    return {
      id: t.id, name: t.name, pattern: t.pattern, palette: t.palette,
      frame: t.frame, items: t.items, guides: []
    };
  }
  function makeOmote(id) {
    const t = omoteTemplate(id);
    return {
      id: t.id, name: t.name, pattern: t.pattern, palette: t.palette,
      frame: t.frame, items: t.items, guides: []
    };
  }

  /* 初期データ */
  function initialCard(side) {
    return side === "omote" ? makeOmote("standard") : makeBack("shu");
  }

  window.NG_DATA = {
    W: W, H: H, YEAR: YEAR,
    PALETTES: PALETTES,
    PATTERNS: PATTERNS,
    FONTS: FONTS,
    TEXT_PRESETS: TEXT_PRESETS,
    MEMBERS: MEMBERS,
    STAMPS: STAMPS,
    STAMP_MAP: STAMP_MAP,
    BACK_TEMPLATES: BACK_TEMPLATES,
    OMOTE_TEMPLATES: OMOTE_TEMPLATES,
    makeBack: makeBack,
    makeOmote: makeOmote,
    initialCard: initialCard,
    text: text, stamp: stamp, seal: seal, image: image, qr: qr, frame: frame, wordmark: wordmark,
    nid: nid
  };
})();
