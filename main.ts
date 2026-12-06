// THE WORLD TODAY — front-page newspaper poster for Sunday 6 December 2026.
// Node 22, standard library only. Renders the poster with a hand-built 5x7
// bitmap font and a hand-built PNG encoder (zlib deflate via node:zlib),
// then writes entry.png beside this file and to $MAKEFUN_OUTPUT_DIR.
// No network, no dependencies, fully deterministic: two runs, same bytes.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';
import { join } from 'node:path';

// ---------------------------------------------------------------- font: 5x7
// Each glyph: 7 rows of 5 cells. '#' = ink. All text is rendered uppercase.
const FONT: Record<string, string[]> = {
  A: ['.###.', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'],
  B: ['####.', '#...#', '#...#', '####.', '#...#', '#...#', '####.'],
  C: ['.####', '#....', '#....', '#....', '#....', '#....', '.####'],
  D: ['####.', '#...#', '#...#', '#...#', '#...#', '#...#', '####.'],
  E: ['#####', '#....', '#....', '####.', '#....', '#....', '#####'],
  F: ['#####', '#....', '#....', '####.', '#....', '#....', '#....'],
  G: ['.####', '#....', '#....', '#.###', '#...#', '#...#', '.###.'],
  H: ['#...#', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'],
  I: ['#####', '..#..', '..#..', '..#..', '..#..', '..#..', '#####'],
  J: ['..###', '...#.', '...#.', '...#.', '...#.', '#..#.', '.##..'],
  K: ['#...#', '#..#.', '#.#..', '##...', '#.#..', '#..#.', '#...#'],
  L: ['#....', '#....', '#....', '#....', '#....', '#....', '#####'],
  M: ['#...#', '##.##', '#.#.#', '#.#.#', '#...#', '#...#', '#...#'],
  N: ['#...#', '##..#', '##..#', '#.#.#', '#..##', '#..##', '#...#'],
  O: ['.###.', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'],
  P: ['####.', '#...#', '#...#', '####.', '#....', '#....', '#....'],
  Q: ['.###.', '#...#', '#...#', '#...#', '#.#.#', '#..#.', '.##.#'],
  R: ['####.', '#...#', '#...#', '####.', '#.#..', '#..#.', '#...#'],
  S: ['.####', '#....', '#....', '.###.', '....#', '....#', '####.'],
  T: ['#####', '..#..', '..#..', '..#..', '..#..', '..#..', '..#..'],
  U: ['#...#', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'],
  V: ['#...#', '#...#', '#...#', '#...#', '#...#', '.#.#.', '..#..'],
  W: ['#...#', '#...#', '#...#', '#.#.#', '#.#.#', '##.##', '#...#'],
  X: ['#...#', '#...#', '.#.#.', '..#..', '.#.#.', '#...#', '#...#'],
  Y: ['#...#', '#...#', '.#.#.', '..#..', '..#..', '..#..', '..#..'],
  Z: ['#####', '....#', '...#.', '..#..', '.#...', '#....', '#####'],
  '0': ['.###.', '#...#', '#..##', '#.#.#', '##..#', '#...#', '.###.'],
  '1': ['..#..', '.##..', '..#..', '..#..', '..#..', '..#..', '.###.'],
  '2': ['.###.', '#...#', '....#', '...#.', '..#..', '.#...', '#####'],
  '3': ['####.', '....#', '....#', '.###.', '....#', '....#', '####.'],
  '4': ['...#.', '..##.', '.#.#.', '#..#.', '#####', '...#.', '...#.'],
  '5': ['#####', '#....', '####.', '....#', '....#', '#...#', '.###.'],
  '6': ['.###.', '#....', '#....', '####.', '#...#', '#...#', '.###.'],
  '7': ['#####', '....#', '...#.', '..#..', '..#..', '..#..', '..#..'],
  '8': ['.###.', '#...#', '#...#', '.###.', '#...#', '#...#', '.###.'],
  '9': ['.###.', '#...#', '#...#', '.####', '....#', '....#', '.###.'],
  ' ': ['.....', '.....', '.....', '.....', '.....', '.....', '.....'],
  '.': ['.....', '.....', '.....', '.....', '.....', '.##..', '.##..'],
  ',': ['.....', '.....', '.....', '.....', '.##..', '.##..', '.#...'],
  ':': ['.....', '.##..', '.##..', '.....', '.##..', '.##..', '.....'],
  ';': ['.....', '.##..', '.##..', '.....', '.##..', '.##..', '.#...'],
  "'": ['..#..', '..#..', '.#...', '.....', '.....', '.....', '.....'],
  '"': ['.#.#.', '.#.#.', '.....', '.....', '.....', '.....', '.....'],
  '!': ['..#..', '..#..', '..#..', '..#..', '..#..', '.....', '..#..'],
  '?': ['.###.', '#...#', '....#', '...#.', '..#..', '.....', '..#..'],
  '-': ['.....', '.....', '.....', '.###.', '.....', '.....', '.....'],
  '=': ['.....', '.....', '#####', '.....', '#####', '.....', '.....'],
  '(': ['...##', '..#..', '.#...', '.#...', '.#...', '..#..', '...##'],
  ')': ['##...', '..#..', '...#.', '...#.', '...#.', '..#..', '##...'],
  '/': ['....#', '....#', '...#.', '..#..', '.#...', '#....', '#....'],
  '%': ['##..#', '##.#.', '...#.', '..#..', '.#...', '#.##.', '#..##'],
  $: ['..#..', '.####', '#.#..', '.###.', '..#.#', '####.', '..#..'],
  '&': ['.##..', '#..#.', '#..#.', '.#...', '#.#.#', '#..#.', '.##.#'],
  '+': ['.....', '..#..', '..#..', '#####', '..#..', '..#..', '.....'],
  '*': ['.....', '#.#.#', '.###.', '#####', '.###.', '#.#.#', '.....'],
  '#': ['.#.#.', '.#.#.', '#####', '.#.#.', '#####', '.#.#.', '.#.#.'],
  _: ['.....', '.....', '.....', '.....', '.....', '.....', '#####'],
  '<': ['...#.', '..#..', '.#...', '#....', '.#...', '..#..', '...#.'],
  '>': ['.#...', '..#..', '...#.', '....#', '...#.', '..#..', '.#...'],
  '@': ['.###.', '#...#', '#.###', '#.#.#', '#.###', '#....', '.###.'],
};

// ------------------------------------------------------------- canvas + text
const W = 1024;
const H = 1024;
type RGB = [number, number, number];
const PAPER: RGB = [246, 241, 229];
const INK: RGB = [17, 17, 17];
const RED: RGB = [163, 18, 18];
const BLUE: RGB = [26, 58, 107];
const GREY: RGB = [90, 86, 76];
const LIGHTGREY: RGB = [210, 204, 188];
const CHARTRED: RGB = [178, 24, 24];
const GREEN: RGB = [22, 110, 54];

class Canvas {
  data: Buffer;
  constructor() {
    this.data = Buffer.alloc(W * H * 3);
    this.fillRect(0, 0, W, H, PAPER);
  }
  set(x: number, y: number, c: RGB): void {
    if (x < 0 || y < 0 || x >= W || y >= H) return;
    const i = (y * W + x) * 3;
    this.data[i] = c[0]; this.data[i + 1] = c[1]; this.data[i + 2] = c[2];
  }
  fillRect(x: number, y: number, w: number, h: number, c: RGB): void {
    const x0 = Math.max(0, x), y0 = Math.max(0, y);
    const x1 = Math.min(W, x + w), y1 = Math.min(H, y + h);
    for (let yy = y0; yy < y1; yy++) {
      for (let xx = x0; xx < x1; xx++) {
        const i = (yy * W + xx) * 3;
        this.data[i] = c[0]; this.data[i + 1] = c[1]; this.data[i + 2] = c[2];
      }
    }
  }
  hline(x: number, y: number, w: number, c: RGB, t = 1): void {
    this.fillRect(x, y, w, t, c);
  }
  vline(x: number, y: number, h: number, c: RGB, t = 1): void {
    this.fillRect(x, y, t, h, c);
  }
  // Bresenham line, thickness 1..2
  line(x0: number, y0: number, x1: number, y1: number, c: RGB, t = 1): void {
    const dx = Math.abs(x1 - x0), dy = Math.abs(y1 - y0);
    const sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
    let err = dx - dy, x = x0, y = y0;
    for (;;) {
      if (t === 1) this.set(x, y, c);
      else this.fillRect(x - 1, y - 1, 3, 3, c);
      if (x === x1 && y === y1) break;
      const e2 = 2 * err;
      if (e2 > -dy) { err -= dy; x += sx; }
      if (e2 < dx) { err += dx; y += sy; }
    }
  }
  circle(cx: number, cy: number, r: number, c: RGB): void {
    for (let y = -r; y <= r; y++) {
      for (let x = -r; x <= r; x++) {
        if (x * x + y * y <= r * r) this.set(cx + x, cy + y, c);
      }
    }
  }
  // Draw one glyph at scale s; returns advance width in px.
  glyph(ch: string, x: number, y: number, s: number, c: RGB): number {
    const g = FONT[ch] ?? FONT['?'];
    for (let r = 0; r < 7; r++) {
      for (let col = 0; col < 5; col++) {
        if (g[r][col] === '#') this.fillRect(x + col * s, y + r * s, s, s, c);
      }
    }
    return 5 * s;
  }
  // Width of text at scale s (1px tracking between glyphs).
  textWidth(text: string, s: number): number {
    if (!text) return 0;
    return text.length * (5 * s + s) - s;
  }
  text(text: string, x: number, y: number, s: number, c: RGB): number {
    const up = text.toUpperCase();
    let cx = x;
    for (const ch of up) {
      const g = FONT[ch];
      if (g) this.glyph(ch, cx, y, s, c);
      else this.glyph('?', cx, y, s, c);
      cx += 5 * s + s;
    }
    return cx - x;
  }
  // Word-wrap text to max width px at scale s. Returns array of lines.
  wrap(text: string, s: number, maxW: number): string[] {
    const words = text.toUpperCase().split(/\s+/).filter(Boolean);
    const lines: string[] = [];
    let cur = '';
    for (const w of words) {
      const trial = cur ? cur + ' ' + w : w;
      if (this.textWidth(trial, s) <= maxW || !cur) cur = trial;
      else { lines.push(cur); cur = w; }
    }
    if (cur) lines.push(cur);
    return lines;
  }
  textBlock(text: string, x: number, y: number, s: number, c: RGB, maxW: number, lh: number): number {
    const lines = this.wrap(text, s, maxW);
    for (let i = 0; i < lines.length; i++) {
      this.text(lines[i], x, y + i * lh, s, c);
    }
    return lines.length;
  }
  // Centered single line.
  textCentered(text: string, cx: number, y: number, s: number, c: RGB): void {
    const w = this.textWidth(text.toUpperCase(), s);
    this.text(text, cx - Math.floor(w / 2), y, s, c);
  }
}

// ------------------------------------------------------------ PNG encoding
const CRC_TABLE: Uint32Array = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type: string, data: Buffer): Buffer {
  const out = Buffer.alloc(12 + data.length);
  out.writeUInt32BE(data.length, 0);
  out.write(type, 4, 'ascii');
  data.copy(out, 8);
  const crc = crc32(Buffer.concat([Buffer.from(type, 'ascii'), data]));
  out.writeUInt32BE(crc, 8 + data.length);
  return out;
}

function encodePNG(cv: Canvas): Buffer {
  const raw = Buffer.alloc(H * (1 + W * 3));
  for (let y = 0; y < H; y++) {
    raw[y * (1 + W * 3)] = 0; // filter: none
    cv.data.copy(raw, y * (1 + W * 3) + 1, y * W * 3, (y + 1) * W * 3);
  }
  const idat = deflateSync(raw, { level: 9 });
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(W, 0);
  ihdr.writeUInt32BE(H, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // color type RGB
  ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', idat),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

// Validate a PNG file: signature, IHDR 1024x1024, all chunk CRCs, IEND present.
function validatePNG(buf: Buffer): string | null {
  const sig = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  if (buf.length < 8 || !buf.subarray(0, 8).equals(sig)) return 'bad PNG signature';
  let off = 8;
  let sawIEND = false;
  while (off + 12 <= buf.length) {
    const len = buf.readUInt32BE(off);
    const type = buf.toString('ascii', off + 4, off + 8);
    if (off + 12 + len > buf.length) return `truncated chunk ${type}`;
    const crc = crc32(buf.subarray(off + 4, off + 8 + len));
    if (crc !== buf.readUInt32BE(off + 8 + len)) return `bad CRC in ${type}`;
    if (type === 'IHDR') {
      if (buf.readUInt32BE(off + 8) !== W || buf.readUInt32BE(off + 12) !== H) return 'IHDR not 1024x1024';
      if (buf[off + 16] !== 8 || buf[off + 17] !== 2) return 'unexpected IHDR format';
    }
    if (type === 'IEND') { sawIEND = true; break; }
    off += 12 + len;
  }
  return sawIEND ? null : 'missing IEND';
}

// ------------------------------------------------------------------ stories
// All stories verified against reporting of 5-6 December 2026 (Reuters, AP,
// CoinDesk, BBC, Bloomberg, NBC Sports). Nothing invented: no made-up quote,
// number or casualty figure. Lead confirmed by CoinDesk and Reuters.
const LEAD = {
  kicker: 'LEAD - MARKETS',
  headline: 'BITCOIN IN FREEFALL',
  subhead:
    'CRYPTO PLUNGES BELOW $42,000 AS QUANTUM SCARE SPARKS A $3.79BN LIQUIDATION CASCADE',
  deck: "Bitcoin fell to about $41,700 late on Friday before steadying near $44,600 - down about 16.5% in a day. A US warning on AI and encryption, an unverified claim of a breakthrough, heavy ETF outflows and a tech sell-off fed the rout. No attack on Bitcoin's cryptography has been shown.",
  chips: ['$41,700 FRIDAY LOW', '-16.5% IN 24 HOURS', '$3.79BN LIQUIDATED', 'FEAR & GREED: 8'],
  source: 'SOURCES: COINDESK, REUTERS - PRICES AS REPORTED FRIDAY NIGHT.',
  chartTitle: "BITCOIN, $ THOUSANDS",
  chartCaption: 'FROM ABOVE $59,000 ON WEDNESDAY TO $41,700 ON FRIDAY NIGHT.',
};

type Brief = { k: string; h: string; d: string };
const BRIEFS: Brief[] = [
  { k: 'UNITED STATES', h: 'FORT HOOD SHOOTER EXECUTED', d: 'First US military execution in 65 years.' },
  { k: 'CHINA', h: 'TUNNEL FIRE KILLS 26', d: 'Truck blaze traps drivers in Fujian tunnel.' },
  { k: 'PAKISTAN', h: 'MINE ATTACK KILLS EIGHT', d: 'Gunmen hit a Barrick gold mine camp in Balochistan.' },
  { k: 'THE GULF', h: 'F-16 DOWN NEAR HORMUZ', d: 'US jet crashes by the Strait; pilot rescued.' },
  { k: 'THE GULF', h: 'IRAN SEIZES US DRONE BOAT', d: 'Tehran says it seized a US drone boat.' },
  { k: 'UKRAINE', h: '600,000 RUSSIANS KILLED', d: 'UK spy chief puts Russian war dead past 600,000.' },
  { k: 'CHINA', h: 'CHINA TESTS MISSILE SHIELD', d: 'Reuters reports a satellite missile test.' },
  { k: 'IRAN', h: "HORMUZ 'COULD REOPEN'", d: "UN chief links reopening to Iran's nuclear rights." },
  { k: 'WASHINGTON', h: 'DEMOCRATS PRESS ON IRAN', d: 'Shutdown talks give Democrats leverage on Iran war.' },
  { k: 'WASHINGTON', h: 'WALTZ GETS PODIUM JOB', d: 'Trump picks UN envoy Mike Waltz for the podium.' },
  { k: 'WASHINGTON', h: 'WHITE OFFERED PRESS JOB', d: 'The UFC chief is offered the press secretary role.' },
  { k: 'WASHINGTON', h: 'BOLTON JAILED SIX MONTHS', d: 'Ex-Trump adviser sentenced over classified files.' },
  { k: 'ISRAEL', h: 'EISENKOT TO FORM GOVT', d: 'President Herzog tasks the ex-military chief.' },
  { k: 'NORTH KOREA', h: 'KIM JONG UN HEADS TO CHINA', d: "North Korea's leader begins a first state visit." },
  { k: 'WASHINGTON', h: 'SCHUMER RE-ELECTED LEADER', d: 'Senate Democrats keep Schumer 38-12.' },
  { k: 'MISSISSIPPI', h: 'COLOM WINS SENATE SEAT', d: 'First Black senator from the state since 1874.' },
  { k: 'SPAIN', h: 'SPAIN MOURNS 69 DEAD', d: 'Spain mourns 69 killed in the Toledo rail disaster.' },
  { k: 'RUSSIA', h: 'FIVE DIE IN NUCLEAR FIRE', d: 'Blaze at Sarov research centre kills five staff.' },
  { k: 'NEPAL', h: 'NEPAL FLOOD TOLL RISES', d: 'Thousands more deaths confirmed from August floods.' },
  { k: 'SOUTH CHINA SEA', h: 'CHINA FIRES WATER CANNON', d: 'Chinese coast guard hits a Philippine vessel twice.' },
  { k: 'VATICAN', h: 'POPE CONDEMNS ATTACKS', d: "Pope calls attacks on Palestinian churches 'racist'." },
  { k: 'PARAGUAY', h: 'EX-FIRST LADY CHARGED', d: 'Leticia Ocampos faces money-laundering charges.' },
  { k: 'MARKETS', h: 'NVIDIA SINKS 8% ON FRIDAY', d: 'Cannot file its report on time - a first since 2006.' },
  { k: 'MARKETS', h: 'ANTHROPIC SHARES CLIMB', d: "The AI firm's stock rises as revenue nears $81bn." },
  { k: 'ECONOMY', h: 'US SHEDS 6,000 JOBS', d: 'November payrolls fall; unemployment eases to 4%.' },
  { k: 'TECH', h: 'ANTHROPIC DELAYS MODEL', d: 'Claude maker delays its next model by six weeks.' },
  { k: 'AUSTRALIA', h: 'WOOLWORTHS FACES FINES', d: 'Discount claims draw fines threat, ex-watchdog says.' },
  { k: 'TECH', h: 'OPENAI DENIES CLAIM', d: "'We do not have this result,' its scientist says." },
  { k: 'CRYPTO', h: 'BITCOIN PLANS QUANTUM FIX', d: 'Developers target January 2027 for security fixes.' },
  { k: 'MARKETS', h: 'NASDAQ SLIDES 2.4%', d: 'Tech rout deepens as AI stocks fall with crypto.' },
  { k: 'FOOTBALL', h: 'CHELSEA 3-0 LIVERPOOL', d: 'Caicedo, Emegha, Estevao strike; Barcola sent off.' },
  { k: 'FOOTBALL', h: 'MAN UTD END WINLESS RUN', d: 'United beat Coventry 3-1 at Old Trafford.' },
  { k: 'FOOTBALL', h: 'BRENTFORD 1-1 MAN CITY', d: "Late Igor Thiago goal cancels Haaland's penalty." },
  { k: 'FOOTBALL', h: 'VILLA 3-3 PALACE THRILLER', d: 'Six-goal draw at Villa Park.' },
  { k: 'FOOTBALL', h: 'LEEDS EDGE IPSWICH 2-1', d: 'Elland Road win lifts Leeds.' },
  { k: 'FOOTBALL', h: 'BARCA HIT CELTA 4-1', d: 'Barcelona cruise in La Liga.' },
  { k: 'NFL', h: 'CHIEFS BEAT RAMS 17-10', d: 'Kansas City win the Week 13 clash.' },
  { k: 'NFL', h: 'PANTHERS ROUT BUCS 38-20', d: 'Carolina dominate in Tampa Bay.' },
];

// ------------------------------------------------------------------- layout
const MARGIN = 28;
const RIGHT = W - MARGIN;
const COL_X = [MARGIN, 355, 682];
const COL_W = 313;
const BRIEFS_Y0 = 440;
const BRIEFS_Y1 = 978;

type Placed = { b: Brief; x: number; y: number; hLines: number; dLines: number; h: number };

// Measure every brief row's real wrapped height and flow across columns.
// Never a fixed row height: the cursor advances by the measured height.
function layoutBriefs(cv: Canvas): { placed: Placed[]; unplaced: number } {
  const placed: Placed[] = [];
  let unplaced = 0;
  let col = 0;
  let y = BRIEFS_Y0;
  for (const b of BRIEFS) {
    const hLines = cv.wrap(b.h, 2, COL_W).length;
    const dLines = b.d ? cv.wrap(b.d, 1, COL_W).length : 0;
    const rowH = 9 + hLines * 16 + dLines * 9 + 6;
    if (y + rowH > BRIEFS_Y1) {
      col += 1;
      y = BRIEFS_Y0;
      if (col > 2) { unplaced += 1; continue; }
    }
    placed.push({ b, x: COL_X[col], y, hLines, dLines, h: rowH });
    y += rowH;
  }
  return { placed, unplaced };
}

function drawBrief(cv: Canvas, p: Placed): void {
  let y = p.y;
  cv.text(p.b.k, p.x, y, 1, RED);
  y += 9;
  for (let i = 0; i < p.hLines; i++) {
    const line = cv.wrap(p.b.h, 2, COL_W)[i];
    cv.text(line, p.x, y + i * 16, 2, INK);
  }
  y += p.hLines * 16;
  if (p.dLines > 0) {
    const lines = cv.wrap(p.b.d, 1, COL_W);
    for (let i = 0; i < lines.length; i++) cv.text(lines[i], p.x, y + i * 9, 1, GREY);
  }
}

function drawChart(cv: Canvas): void {
  const bx = 672, by = 114, bw = 324, bh = 240;
  cv.fillRect(bx, by, bw, 2, INK);
  cv.fillRect(bx, by + bh - 2, bw, 2, INK);
  cv.fillRect(bx, by, 2, bh, INK);
  cv.fillRect(bx + bw - 2, by, 2, bh, INK);
  cv.text(LEAD.chartTitle, bx + 10, by + 10, 1, INK);
  // Plot area.
  const px0 = 706, px1 = 980, pyTop = 148, pyBot = 300;
  const vMin = 40, vMax = 62;
  const yOf = (v: number) => Math.round(pyBot - ((v - vMin) / (vMax - vMin)) * (pyBot - pyTop));
  for (const g of [40, 50, 60]) {
    const gy = yOf(g);
    cv.hline(px0, gy, px1 - px0, LIGHTGREY, 1);
    cv.text(String(g), bx + 8, gy - 3, 1, GREY);
  }
  const pts: [number, string, string][] = [
    [59.7, 'WED', '$59.7K'],
    [52.1, 'THU', '$52.1K'],
    [48.1, 'FRI', '$48.1K'],
    [41.7, 'LOW', '$41.7K'],
    [44.6, 'CLOSE', '$44.6K'],
  ];
  const xs = pts.map((_, i) => px0 + Math.round((i * (px1 - px0)) / (pts.length - 1)));
  for (let i = 0; i < pts.length - 1; i++) {
    cv.line(xs[i], yOf(pts[i][0]), xs[i + 1], yOf(pts[i + 1][0]), CHARTRED, 2);
  }
  for (let i = 0; i < pts.length; i++) {
    cv.circle(xs[i], yOf(pts[i][0]), 4, CHARTRED);
    // Paper backing so the label stays legible where the line passes behind it.
    const lx = Math.max(bx + 4, Math.min(xs[i] - 18, bx + bw - 40));
    cv.fillRect(lx - 2, yOf(pts[i][0]) - 18, 44, 11, PAPER);
    cv.text(pts[i][2], lx, yOf(pts[i][0]) - 16, 1, CHARTRED);
    cv.text(pts[i][1], xs[i] - 9, pyBot + 8, 1, GREY);
  }
  cv.textBlock(LEAD.chartCaption, bx + 2, by + bh + 8, 1, GREY, bw - 4, 10);
}

function render(): { png: Buffer; placed: number; unplaced: number } {
  const cv = new Canvas();
  const { placed, unplaced } = layoutBriefs(cv);
  const storyCount = 1 + placed.length;

  // Masthead.
  cv.hline(MARGIN, 16, RIGHT - MARGIN, INK, 1);
  cv.textCentered('THE WORLD TODAY', 512, 26, 6, INK);
  cv.hline(MARGIN, 76, RIGHT - MARGIN, INK, 2);
  cv.text('SUNDAY, 6 DECEMBER 2026', MARGIN, 84, 2, INK);
  const rightTag = `${storyCount} STORIES - ONE DAY'S NEWS`;
  cv.text(rightTag, RIGHT - cv.textWidth(rightTag, 2), 84, 2, INK);
  cv.hline(MARGIN, 102, RIGHT - MARGIN, INK, 3);
  cv.hline(MARGIN, 107, RIGHT - MARGIN, INK, 1);

  // Lead story.
  cv.text(LEAD.kicker, MARGIN, 118, 2, RED);
  cv.text(LEAD.headline, MARGIN, 140, 5, INK);
  cv.textBlock(LEAD.subhead, MARGIN, 184, 2, INK, 620, 17);
  cv.textBlock(LEAD.deck, MARGIN, 222, 1, GREY, 620, 10);
  // Stat chips.
  let cx = MARGIN;
  const chipY = 264;
  LEAD.chips.forEach((c, i) => {
    const w = cv.textWidth(c, 1) + 16;
    cv.fillRect(cx, chipY, w, 26, [232, 226, 210]);
    cv.fillRect(cx, chipY, w, 1, INK);
    cv.fillRect(cx, chipY + 25, w, 1, INK);
    cv.fillRect(cx, chipY, 1, 26, INK);
    cv.fillRect(cx + w - 1, chipY, 1, 26, INK);
    cv.text(c, cx + 8, chipY + 9, 1, i === 0 ? RED : INK);
    cx += w + 10;
  });
  cv.text(LEAD.source, MARGIN, 300, 1, GREY);
  // Markets strip: fills the band under the lead, left column only.
  cv.hline(MARGIN, 322, 620, INK, 2);
  cv.text('MARKETS IN BRIEF', MARGIN, 332, 1, RED);
  cv.text('ETH -18% TO $1,285 - GOLD +3.5% ON THE WEEK', MARGIN, 346, 2, INK);
  cv.text('NASDAQ -2.4% - NVIDIA -7.8% - S&P 500 SLIDES', MARGIN, 363, 2, INK);
  cv.hline(MARGIN, 384, 620, INK, 2);
  drawChart(cv);

  // Briefs section.
  cv.hline(MARGIN, 398, RIGHT - MARGIN, INK, 3);
  cv.text('THE DAY IN BRIEF', MARGIN, 410, 2, INK);
  cv.hline(MARGIN, 430, RIGHT - MARGIN, INK, 1);
  for (const p of placed) drawBrief(cv, p);

  // Footer.
  cv.hline(MARGIN, 986, RIGHT - MARGIN, INK, 2);
  cv.textCentered(
    'SOURCES: REUTERS - AP - COINDESK - BBC - BLOOMBERG - NBC SPORTS - ALL STORIES REPORTED 5-6 DECEMBER 2026',
    512, 996, 1, GREY,
  );

  return { png: encodePNG(cv), placed: placed.length, unplaced };
}

// --------------------------------------------------------------------- main
import { createHash } from 'node:crypto';

function main(): void {
  const { png, placed, unplaced } = render();
  const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? 'output';
  mkdirSync(outDir, { recursive: true });
  writeFileSync('entry.png', png);
  const outPath = join(outDir, 'entry.png');
  writeFileSync(outPath, png);
  const errA = validatePNG(readFileSync('entry.png'));
  const errB = validatePNG(readFileSync(outPath));
  if (errA ?? errB) {
    console.error(`PNG validation failed: ${errA ?? errB}`);
    process.exit(1);
  }
  const sha = createHash('sha256').update(png).digest('hex');
  console.log(`entry.png: ${png.length} bytes, 1024x1024, sha256 ${sha}`);
  console.log(`stories: 1 lead + ${placed} briefs placed, ${unplaced} unplaced`);
  if (png.length > 1048576) {
    console.error('PNG exceeds 1 MiB');
    process.exit(1);
  }
  if (unplaced > 0) console.error(`WARNING: ${unplaced} brief(s) did not fit`);
}

main();
