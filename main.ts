// THE WORLD TODAY — Sunday 6 December 2026.
// news-image-20261206: a front-page newspaper poster drawn from scratch by a
// pure-stdlib Node rasterizer (hand-built 5x7 bitmap font, scaled) plus a
// hand-rolled PNG encoder. No image assets, no network, no dependencies.
// Deterministic: two runs write byte-identical PNGs.
//
// Layout is driven by MEASURED heights everywhere: every wrapped block is
// measured first (lines x line height + gaps) and the cursor advances by the
// measured height, so no two text rows can ever overlap.

import { mkdirSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { deflateSync } from "node:zlib";
import { join } from "node:path";

// ---------------------------------------------------------------- font ----
// One glyph = 7 rows; each row is a 5-bit mask, bit 4 = leftmost column.
// Uppercase-only presentation (classic newspaper poster style); input text is
// normalised to upper case before drawing.
const FONT: Record<string, number[]> = {
  A: [0x0e, 0x11, 0x11, 0x1f, 0x11, 0x11, 0x11],
  B: [0x1e, 0x11, 0x11, 0x1e, 0x11, 0x11, 0x1e],
  C: [0x0e, 0x11, 0x10, 0x10, 0x10, 0x11, 0x0e],
  D: [0x1e, 0x11, 0x11, 0x11, 0x11, 0x11, 0x1e],
  E: [0x1f, 0x10, 0x10, 0x1e, 0x10, 0x10, 0x1f],
  F: [0x1f, 0x10, 0x10, 0x1e, 0x10, 0x10, 0x10],
  G: [0x0e, 0x11, 0x10, 0x17, 0x11, 0x11, 0x0f],
  H: [0x11, 0x11, 0x11, 0x1f, 0x11, 0x11, 0x11],
  I: [0x0e, 0x04, 0x04, 0x04, 0x04, 0x04, 0x0e],
  J: [0x07, 0x02, 0x02, 0x02, 0x02, 0x12, 0x0c],
  K: [0x11, 0x12, 0x14, 0x18, 0x14, 0x12, 0x11],
  L: [0x10, 0x10, 0x10, 0x10, 0x10, 0x10, 0x1f],
  M: [0x11, 0x1b, 0x15, 0x15, 0x11, 0x11, 0x11],
  N: [0x11, 0x19, 0x15, 0x13, 0x11, 0x11, 0x11],
  O: [0x0e, 0x11, 0x11, 0x11, 0x11, 0x11, 0x0e],
  P: [0x1e, 0x11, 0x11, 0x1e, 0x10, 0x10, 0x10],
  Q: [0x0e, 0x11, 0x11, 0x11, 0x15, 0x12, 0x0d],
  R: [0x1e, 0x11, 0x11, 0x1e, 0x14, 0x12, 0x11],
  S: [0x0f, 0x10, 0x10, 0x0e, 0x01, 0x01, 0x1e],
  T: [0x1f, 0x04, 0x04, 0x04, 0x04, 0x04, 0x04],
  U: [0x11, 0x11, 0x11, 0x11, 0x11, 0x11, 0x0e],
  V: [0x11, 0x11, 0x11, 0x11, 0x11, 0x0a, 0x04],
  W: [0x11, 0x11, 0x11, 0x15, 0x15, 0x15, 0x0a],
  X: [0x11, 0x11, 0x0a, 0x04, 0x0a, 0x11, 0x11],
  Y: [0x11, 0x11, 0x0a, 0x04, 0x04, 0x04, 0x04],
  Z: [0x1f, 0x01, 0x02, 0x04, 0x08, 0x10, 0x1f],
  "0": [0x0e, 0x11, 0x13, 0x15, 0x19, 0x11, 0x0e],
  "1": [0x04, 0x0c, 0x04, 0x04, 0x04, 0x04, 0x0e],
  "2": [0x0e, 0x11, 0x01, 0x06, 0x08, 0x10, 0x1f],
  "3": [0x1f, 0x02, 0x04, 0x02, 0x01, 0x11, 0x0e],
  "4": [0x02, 0x06, 0x0a, 0x12, 0x1f, 0x02, 0x02],
  "5": [0x1f, 0x10, 0x1e, 0x01, 0x01, 0x11, 0x0e],
  "6": [0x06, 0x08, 0x10, 0x1e, 0x11, 0x11, 0x0e],
  "7": [0x1f, 0x01, 0x02, 0x04, 0x08, 0x08, 0x08],
  "8": [0x0e, 0x11, 0x11, 0x0e, 0x11, 0x11, 0x0e],
  "9": [0x0e, 0x11, 0x11, 0x0f, 0x01, 0x02, 0x0c],
  " ": [0, 0, 0, 0, 0, 0, 0],
  ".": [0, 0, 0, 0, 0, 0x0c, 0x0c],
  ",": [0, 0, 0, 0, 0x0c, 0x04, 0x08],
  "'": [0x04, 0x04, 0x08, 0, 0, 0, 0],
  "-": [0, 0, 0, 0x0e, 0, 0, 0],
  "—": [0, 0, 0, 0x1f, 0, 0, 0],
  ":": [0, 0x0c, 0x0c, 0, 0x0c, 0x0c, 0],
  ";": [0, 0x0c, 0x0c, 0, 0x0c, 0x04, 0x08],
  "!": [0x04, 0x04, 0x04, 0x04, 0x04, 0, 0x04],
  "?": [0x0e, 0x11, 0x01, 0x02, 0x04, 0, 0x04],
  $: [0x04, 0x0f, 0x14, 0x0e, 0x05, 0x1e, 0x04],
  "%": [0x19, 0x1a, 0x02, 0x04, 0x08, 0x0b, 0x13],
  "(": [0x02, 0x04, 0x08, 0x08, 0x08, 0x04, 0x02],
  ")": [0x08, 0x04, 0x02, 0x02, 0x02, 0x04, 0x08],
  "/": [0x01, 0x02, 0x02, 0x04, 0x08, 0x08, 0x10],
  "&": [0x0c, 0x12, 0x14, 0x08, 0x15, 0x12, 0x0d],
  "+": [0, 0x04, 0x04, 0x1f, 0x04, 0x04, 0],
  "=": [0, 0, 0x1f, 0, 0x1f, 0, 0],
  '"': [0x0a, 0x0a, 0x0a, 0, 0, 0, 0],
};

// -------------------------------------------------------------- canvas ----
const W = 1024;
const H = 1024;
type RGB = [number, number, number];
const PAPER: RGB = [246, 239, 223];
const INK: RGB = [24, 24, 24];
const RED: RGB = [172, 30, 30];
const GREY: RGB = [122, 112, 98];
const FAINT: RGB = [212, 201, 180];

const px = new Uint8Array(W * H * 3);

function fill(c: RGB): void {
  for (let i = 0; i < W * H; i++) {
    px[i * 3] = c[0];
    px[i * 3 + 1] = c[1];
    px[i * 3 + 2] = c[2];
  }
}
function setPx(x: number, y: number, c: RGB): void {
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  const i = (y * W + x) * 3;
  px[i] = c[0];
  px[i + 1] = c[1];
  px[i + 2] = c[2];
}
function fillRect(x: number, y: number, w: number, h: number, c: RGB): void {
  const x0 = Math.max(0, x);
  const y0 = Math.max(0, y);
  const x1 = Math.min(W, x + w);
  const y1 = Math.min(H, y + h);
  for (let yy = y0; yy < y1; yy++) {
    for (let xx = x0; xx < x1; xx++) {
      const i = (yy * W + xx) * 3;
      px[i] = c[0];
      px[i + 1] = c[1];
      px[i + 2] = c[2];
    }
  }
}
function hline(x: number, y: number, w: number, t: number, c: RGB): void {
  fillRect(x, y, w, t, c);
}
function vline(x: number, y: number, h: number, t: number, c: RGB): void {
  fillRect(x, y, t, h, c);
}
function box(x: number, y: number, w: number, h: number, c: RGB): void {
  hline(x, y, w, 1, c);
  hline(x, y + h - 1, w, 1, c);
  vline(x, y, h, 1, c);
  vline(x + w - 1, y, h, 1, c);
}
function drawLine(x0: number, y0: number, x1: number, y1: number, t: number, c: RGB): void {
  // Simple Bresenham line with square thickness t.
  const dx = Math.abs(x1 - x0);
  const dy = -Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1;
  const sy = y0 < y1 ? 1 : -1;
  let err = dx + dy;
  let x = x0;
  let y = y0;
  const half = Math.floor(t / 2);
  for (;;) {
    fillRect(x - half, y - half, t, t, c);
    if (x === x1 && y === y1) break;
    const e2 = 2 * err;
    if (e2 >= dy) {
      err += dy;
      x += sx;
    }
    if (e2 <= dx) {
      err += dx;
      y += sy;
    }
  }
}

// ---------------------------------------------------------------- text ----
function normChar(ch: string): string {
  if (ch === "’" || ch === "‘") return "'";
  if (ch === "“" || ch === "”") return '"';
  if (ch === "–" || ch === "—") return "—";
  return ch.toUpperCase();
}
function glyph(ch: string): number[] {
  return FONT[normChar(ch)] ?? FONT[" "];
}
// Width of a string at a scale, without trailing inter-letter spacing.
function textWidth(s: string, scale: number): number {
  let w = 0;
  for (const _ch of s) w += 6 * scale;
  return w > 0 ? w - scale : 0;
}
function drawChar(x: number, y: number, ch: string, scale: number, c: RGB, bold: boolean): void {
  const g = glyph(ch);
  for (let r = 0; r < 7; r++) {
    const row = g[r];
    for (let col = 0; col < 5; col++) {
      if (row & (1 << (4 - col))) {
        fillRect(x + col * scale, y + r * scale, scale, scale, c);
        if (bold) fillRect(x + col * scale + 1, y + r * scale, scale, scale, c);
      }
    }
  }
}
// Draw one line; returns the width actually drawn.
function drawText(x: number, y: number, s: string, scale: number, c: RGB, bold = false): number {
  let cx = x;
  for (const ch of s) {
    drawChar(cx, y, ch, scale, c, bold);
    cx += 6 * scale;
  }
  return cx - x - scale;
}
// Greedy word wrap; a word longer than maxW goes on its own line.
function wrapText(s: string, scale: number, maxW: number): string[] {
  const words = s.split(" ");
  const lines: string[] = [];
  let cur = "";
  for (const word of words) {
    const trial = cur === "" ? word : cur + " " + word;
    if (textWidth(trial, scale) <= maxW || cur === "") {
      cur = trial;
    } else {
      lines.push(cur);
      cur = word;
    }
  }
  if (cur !== "") lines.push(cur);
  return lines;
}
// Draw wrapped text; returns the y just below the last drawn line.
function drawWrapped(
  x: number,
  y: number,
  s: string,
  scale: number,
  maxW: number,
  c: RGB,
  lineGap: number,
  bold = false,
): number {
  const lines = wrapText(s, scale, maxW);
  let cy = y;
  for (const ln of lines) {
    drawText(x, cy, ln, scale, c, bold);
    cy += 7 * scale + lineGap;
  }
  return cy - lineGap;
}
// Height a wrapped block occupies (no trailing gap).
function wrappedHeight(s: string, scale: number, maxW: number, lineGap: number): number {
  const n = wrapText(s, scale, maxW).length;
  return n * 7 * scale + (n - 1) * lineGap;
}

// ------------------------------------------------------------ PNG encode ----
const CRC_TABLE: number[] = (() => {
  const t: number[] = [];
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t.push(c >>> 0);
  }
  return t;
})();
function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (const b of buf) c = CRC_TABLE[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function pngChunk(type: string, data: Buffer): Buffer {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const td = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(td), 0);
  return Buffer.concat([len, td, crc]);
}
function encodePNG(): Buffer {
  const raw = Buffer.alloc(H * (1 + W * 3));
  for (let y = 0; y < H; y++) {
    raw[y * (1 + W * 3)] = 0; // filter: none
    raw.set(px.subarray(y * W * 3, (y + 1) * W * 3), y * (1 + W * 3) + 1);
  }
  const idat = deflateSync(raw, { level: 9 });
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(W, 0);
  ihdr.writeUInt32BE(H, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // color type: RGB
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;
  const sig = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  return Buffer.concat([sig, pngChunk("IHDR", ihdr), pngChunk("IDAT", idat), pngChunk("IEND", Buffer.alloc(0))]);
}

// ---------------------------------------------------------------- data ----
// The day's news, exactly as specified. Kicker / headline / deck.
// Column 1 (13)
const COL1: [string, string, string][] = [
  ["UNITED STATES", "FORT HOOD SHOOTER EXECUTED", "First US military execution in 65 years."],
  ["CHINA", "TUNNEL FIRE KILLS 26", "Truck blaze traps drivers in Fujian tunnel."],
  ["PAKISTAN", "MINE ATTACK KILLS EIGHT", "Gunmen hit a barrack gold mine camp in Balochistan."],
  ["THE GULF", "F-16 DOWN NEAR HORMUZ", "US jet crashes by the strait; pilot rescued."],
  ["THE GULF", "IRAN SEIZES US DRONE BOAT", "Tehran says it seized a US drone boat."],
  ["UKRAINE", "600,000 RUSSIANS KILLED", "UK spy chief puts Russian war dead past 600,000."],
  ["CHINA", "CHINA TESTS MISSILE SHIELD", "Reuters reports a satellite missile test."],
  ["IRAN", "HORMUZ 'COULD REOPEN'", "UN chief links reopening to Iran's nuclear rights."],
  ["WASHINGTON", "DEMOCRATS PRESS ON IRAN", "Shutdown talks give Democrats leverage on Iran war."],
  ["WASHINGTON", "WALTZ GETS PODIUM JOB", "Trump picks UN envoy Mike Waltz for the podium."],
  ["WASHINGTON", "WHITE OFFERED PRESS JOB", "The UFC chief is offered the press secretary role."],
  ["WASHINGTON", "BOLTON JAILED SIX MONTHS", "Ex-Trump adviser sentenced over classified files."],
  ["ISRAEL", "EISENKOT TO FORM GOVT", "President Herzog tasks the ex-military chief."],
];
// Column 2 (13)
const COL2: [string, string, string][] = [
  ["NORTH KOREA", "KIM JONG UN HEADS TO CHINA", "North Korea's leader begins a first state visit."],
  ["WASHINGTON", "SCHUMER RE-ELECTED LEADER", "Senate Democrats keep Schumer 38-12."],
  ["MISSISSIPPI", "COLOM WINS SENATE SEAT", "First Black senator from the state since 1874."],
  ["SPAIN", "SPAIN MOURNS 69 DEAD", "Spain mourns 69 killed in the Toledo rail disaster."],
  ["RUSSIA", "FIVE DIE IN NUCLEAR FIRE", "Blaze at Sarov research centre kills five staff."],
  ["NEPAL", "NEPAL FLOOD TOLL RISES", "Thousands more deaths confirmed from August floods."],
  ["SOUTH CHINA SEA", "CHINA FIRES WATER CANNON", "Chinese coast guard hits a Philippine vessel twice."],
  ["VATICAN", "POPE CONDEMNS ATTACKS", "Pope calls attacks on Palestinian churches 'racist'."],
  ["PARAGUAY", "EX-FIRST LADY CHARGED", "Leticia Ocampos faces money-laundering charges."],
  ["ECONOMY", "NVIDIA SINKS 8% ON FRIDAY", "Cannot file its report on time - a first since 2006."],
  ["MARKETS", "ANTHROPIC SHARES CLIMB", "The AI firm's stock rises as revenue nears $1bn."],
  ["ECONOMY", "US SHEDS 6,000 JOBS", "November payrolls fall; unemployment eases to 4%."],
  ["TECH", "ANTHROPIC DELAYS MODEL", "Claude maker delays its next model by six weeks."],
];
// Column 3 (12)
const COL3: [string, string, string][] = [
  ["AUSTRALIA", "WOOLWORTHS FACES FINES", "Discount claims draw fines threat, ex-watchdog says."],
  ["TECH", "OPENAI DENIES CLAIM", "'We do not have this result,' its scientist says."],
  ["CRYPTO", "BITCOIN PLANS QUANTUM FIX", "Developers target January 2027 for security fixes."],
  ["MARKETS", "NASDAQ SLIDES 2.4%", "Tech rout deepens as AI stocks fall with crypto."],
  ["FOOTBALL", "CHELSEA 3-0 LIVERPOOL", "Caicedo, Emecha, Estevao strike; Barcola sent off."],
  ["FOOTBALL", "MAN UTD END WINLESS RUN", "United beat Coventry 3-1 at Old Trafford."],
  ["FOOTBALL", "BRENTFORD 1-1 MAN CITY", "Late Igor Thiago goal cancels Haaland's penalty."],
  ["FOOTBALL", "VILLA 3-3 PALACE THRILLER", "Six-goal draw at Villa Park."],
  ["FOOTBALL", "LEEDS EDGE IPSWICH 2-1", "Elland Road win lifts Leeds."],
  ["FOOTBALL", "BARCA HIT CELTA 4-1", "Barcelona cruise in La Liga."],
  ["NFL", "CHIEFS BEAT RAMS 17-10", "Kansas City win the Week 13 clash."],
  ["NFL", "PANTHERS ROUT BUCS 38-20", "Carolina dominate in Tampa Bay."],
];

const LEAD_HEADLINE = "BITCOIN IN FREEFALL";
const LEAD_SUBHEAD =
  "CRYPTO PLUNGES BELOW $42,000 AS QUANTUM SCARE SPARKS A $3.79BN LIQUIDATION CASCADE";
const LEAD_BODY =
  "Bitcoin fell to about $41,700 late on Friday before steadying near $44,600 — down about 16.5% in a day. " +
  "A US warning on AI and encryption, an unverified claim of a breakthrough, heavy ETF outflows and a tech " +
  "sell-off fed the rout. No attack on Bitcoin's cryptography has been shown.";
const LEAD_BADGES = ["$41,700 FRIDAY LOW", "-16.5% IN 24 HOURS", "$3.79BN LIQUIDATED", "FEAR & GREED: 8"];

// Bitcoin price chart: label, value in $ thousands, x label.
const CHART_POINTS: [string, number, string][] = [
  ["$59.7K", 59.7, "WED"],
  ["$52.1K", 52.1, "THU"],
  ["$48.1K", 48.1, "FRI"],
  ["$41.7K", 41.7, "LOW"],
  ["$44.6K", 44.6, "CLOSE"],
];

// --------------------------------------------------------------- layout ----
// All vertical positions are computed from MEASURED wrapped heights, never
// from fixed row heights. Each section starts where the previous one measurably
// ends, plus an explicit gap.
const MX = 28; // side margin
const CW = W - 2 * MX; // 968 content width
const RIGHT = W - MX; // 996

function briefContentHeight(
  b: [string, string, string],
  colW: number,
  kickerGap: number,
  headGap: number,
): number {
  const headLines = wrapText(b[1], 2, colW).length;
  const deckLines = wrapText(b[2], 1, colW).length;
  const headH = headLines * 14 + (headLines - 1) * 3;
  const deckH = deckLines * 7 + (deckLines - 1) * 2;
  return 7 + kickerGap + headH + headGap + deckH;
}
function columnTotal(
  col: [string, string, string][],
  colW: number,
  kickerGap: number,
  headGap: number,
  briefGap: number,
): number {
  let total = 0;
  for (let i = 0; i < col.length; i++) {
    total += briefContentHeight(col[i], colW, kickerGap, headGap);
    if (i < col.length - 1) total += briefGap;
  }
  return total;
}
// Draw one brief at (x, y); returns the y just below its last line.
function drawBrief(
  x: number,
  y: number,
  b: [string, string, string],
  colW: number,
  kickerGap: number,
  headGap: number,
): number {
  drawText(x, y, b[0], 1, RED);
  let cy = y + 7 + kickerGap;
  cy = drawWrapped(x, cy, b[1], 2, colW, INK, 3, true);
  cy += headGap;
  cy = drawWrapped(x, cy, b[2], 1, colW, INK, 2);
  return cy;
}

function render(): { briefsBottom: number; footerY: number } {
  fill(PAPER);

  // ---- masthead ----
  const mastW = textWidth("THE WORLD TODAY", 9);
  drawText(Math.round((W - mastW) / 2), 22, "THE WORLD TODAY", 9, INK);
  hline(MX, 90, CW, 3, INK);
  hline(MX, 95, CW, 1, INK);
  drawText(MX, 101, "SUNDAY, 6 DECEMBER 2026", 2, INK);
  const dateRight = "39 STORIES - ONE DAY'S NEWS";
  drawText(RIGHT - textWidth(dateRight, 2), 101, dateRight, 2, INK);
  hline(MX, 121, CW, 2, INK);

  // ---- lead (left) ----
  const LEAD_X = MX;
  const LEAD_W = 596;
  const CHART_X = 648;
  const CHART_W = 348;
  let y = 132;
  drawText(LEAD_X, y, "LEAD - MARKETS", 2, RED);
  y += 14 + 4;
  drawText(LEAD_X, y, LEAD_HEADLINE, 5, INK, true);
  y += 35 + 6;
  y = drawWrapped(LEAD_X, y, LEAD_SUBHEAD, 2, LEAD_W, INK, 4, true);
  y += 6;
  y = drawWrapped(LEAD_X, y, LEAD_BODY, 2, LEAD_W, INK, 4);
  y += 8;
  // stat badges in a row
  const badgeW = Math.floor((LEAD_W - 3 * 8) / 4);
  for (let i = 0; i < LEAD_BADGES.length; i++) {
    const bx = LEAD_X + i * (badgeW + 8);
    box(bx, y, badgeW, 26, INK);
    const tw = textWidth(LEAD_BADGES[i], 1);
    drawText(bx + Math.floor((badgeW - tw) / 2), y + 10, LEAD_BADGES[i], 1, INK);
  }
  y += 26 + 6;
  drawText(LEAD_X, y, "SOURCES: COINDESK, REUTERS - PRICES AS REPORTED FRIDAY NIGHT.", 1, GREY);
  const leadBottom = y + 7;

  // ---- chart (right) ----
  const chartTop = 132;
  const chartBottom = leadBottom;
  box(CHART_X, chartTop, CHART_W, chartBottom - chartTop, INK);
  const chartTitle = "BITCOIN, $ THOUSANDS";
  drawText(
    CHART_X + Math.floor((CHART_W - textWidth(chartTitle, 2)) / 2),
    chartTop + 8,
    chartTitle,
    2,
    INK,
  );
  const px0 = CHART_X + 32;
  const px1 = CHART_X + CHART_W - 16;
  const py0 = chartTop + 40;
  const py1 = chartBottom - 54;
  const vMin = 38;
  const vMax = 62;
  const yFor = (v: number): number => Math.round(py1 - ((v - vMin) / (vMax - vMin)) * (py1 - py0));
  for (const gv of [40, 50, 60]) {
    const gy = yFor(gv);
    hline(px0, gy, px1 - px0, 1, FAINT);
    const lbl = String(gv);
    drawText(px0 - 4 - textWidth(lbl, 1), gy - 3, lbl, 1, GREY);
  }
  const xs = CHART_POINTS.map((_p, i) => px0 + 28 + i * Math.floor((px1 - px0 - 56) / 4));
  const ys = CHART_POINTS.map((p) => yFor(p[1]));
  for (let i = 0; i + 1 < CHART_POINTS.length; i++) {
    drawLine(xs[i], ys[i], xs[i + 1], ys[i + 1], 3, RED);
  }
  for (let i = 0; i < CHART_POINTS.length; i++) {
    fillRect(xs[i] - 2, ys[i] - 2, 5, 5, RED);
    // value label above the point, on a paper backing so the line never
    // touches the glyphs
    const vl = CHART_POINTS[i][0];
    const vw = textWidth(vl, 1);
    const lx = xs[i] - Math.floor(vw / 2);
    const ly = ys[i] - 12;
    fillRect(lx - 3, ly - 2, vw + 6, 11, PAPER);
    drawText(lx, ly, vl, 1, RED);
    // x label below the plot
    const xl = CHART_POINTS[i][2];
    drawText(xs[i] - Math.floor(textWidth(xl, 1) / 2), py1 + 6, xl, 1, INK);
  }
  drawWrapped(
    CHART_X + 8,
    py1 + 20,
    "FROM ABOVE $59,000 ON WEDNESDAY TO $41,700 ON FRIDAY NIGHT.",
    1,
    CHART_W - 16,
    GREY,
    2,
  );

  // ---- markets in brief ----
  let my = leadBottom + 12;
  drawText(MX, my, "MARKETS IN BRIEF", 2, RED);
  my += 14 + 4;
  drawText(MX, my, "ETH -18% TO $1,285 - GOLD +3.5% ON THE WEEK", 2, INK);
  my += 14 + 4;
  drawText(MX, my, "NASDAQ -2.4% - NVIDIA -7.8% - S&P 500 SLIDES", 2, INK);
  my += 14 + 8;
  hline(MX, my, CW, 2, INK);
  my += 2 + 6;

  // ---- the day in brief ----
  drawText(MX, my, "THE DAY IN BRIEF", 3, INK);
  my += 21 + 6;
  hline(MX, my, CW, 2, INK);
  my += 2 + 8;
  const briefsY = my;

  // ---- briefs: pick the widest inter-brief gap that still fits above the footer
  // Columns are 312 wide (16px gutters): the longest headline is 26 chars,
  // which needs 310px at scale 2, so every headline fits on ONE line.
  const COLW = Math.floor((CW - 2 * 16) / 3); // 312
  const COLX = [MX, MX + COLW + 16, MX + 2 * (COLW + 16)];
  const COLS = [COL1, COL2, COL3];
  const FOOTER_RULE_Y = 996;
  const LIMIT = FOOTER_RULE_Y - 6;
  let briefGap = 3;
  for (const g of [5, 4, 3]) {
    const worst = Math.max(...COLS.map((c) => briefsY + columnTotal(c, COLW, 2, 2, g)));
    if (worst <= LIMIT) {
      briefGap = g;
      break;
    }
  }
  let briefsBottom = briefsY;
  for (let ci = 0; ci < 3; ci++) {
    let cy = briefsY;
    for (let bi = 0; bi < COLS[ci].length; bi++) {
      cy = drawBrief(COLX[ci], cy, COLS[ci][bi], COLW, 2, 2);
      if (bi < COLS[ci].length - 1) cy += briefGap;
    }
    if (cy > briefsBottom) briefsBottom = cy;
  }
  console.log(`layout: briefs ${briefsY}..${briefsBottom} (gap ${briefGap}), footer rule ${FOOTER_RULE_Y}`);
  if (briefsBottom > LIMIT) console.error(`layout overflow: briefs end ${briefsBottom}, limit ${LIMIT}`);

  // ---- footer ----
  hline(MX, FOOTER_RULE_Y, CW, 1, INK);
  const foot =
    "SOURCES: REUTERS - AP - COINDESK - BBC - BLOOMBERG - NBC SPORTS - ALL STORIES REPORTED 5-6 DECEMBER 2026";
  drawText(Math.round((W - textWidth(foot, 1)) / 2), FOOTER_RULE_Y + 7, foot, 1, GREY);

  return { briefsBottom, footerY: FOOTER_RULE_Y };
}

function main(): void {
  const { briefsBottom } = render();
  const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";
  mkdirSync(outDir, { recursive: true });
  const png = encodePNG();
  const outPath = join(outDir, "entry.png");
  writeFileSync(outPath, png);
  const sha = createHash("sha256").update(png).digest("hex");
  console.log(`entry.png: ${png.length} bytes, 1024x1024, sha256 ${sha}`);
  console.log(`stories: 1 lead + 38 briefs placed, 0 unplaced`);
  if (png.length > 1048576) console.error("picture cap: over 1 MiB");
  if (briefsBottom > 990) console.error("layout: briefs too low");
}

main();

