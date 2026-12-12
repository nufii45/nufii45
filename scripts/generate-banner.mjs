#!/usr/bin/env node
// Writes the README banner and link pills to assets/, in dark and light.
// The banner is the portfolio's particle field: the grains hold the name, then pour into the next words.
// Run: npm install && npm run banner
import fs from 'node:fs';
import assert from 'node:assert';
import opentype from 'opentype.js';

function font(file) {
  const b = fs.readFileSync(new URL(`../node_modules/@fontsource/${file}`, import.meta.url));
  const f = opentype.parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength));
  delete f.tables.gsub; // opentype.js throws on a substitution format these fonts use; plain Latin needs none
  return f;
}
const DISPLAY = font('unbounded/files/unbounded-latin-700-normal.woff');
const TEXT = font('hanken-grotesk/files/hanken-grotesk-latin-400-normal.woff');
const TEXT_MEDIUM = font('hanken-grotesk/files/hanken-grotesk-latin-500-normal.woff');

const WORDS = ['Imman Bufi', 'builds AI', 'end to end'];
const LEAD = ['Full-stack developer and CS student building', 'AI-powered products end to end.'];
const LABEL = `${WORDS.join(' ')}. ${LEAD.join(' ')}`;
const PILLS = { work: 'See the AI work', ask: 'Ask Imman', email: 'admin@traccoon.ph' };
const THEMES = {
  dark: { ground: '#191A18', ink: '#E6E2D8' },
  light: { ground: '#E6E2D8', ink: '#191A18' },
};
const W = 840, H = 320, GUTTER = 32, GRAINS = 1900, DOT = 1.9, WORD_CY = 112;

// seeded, so regenerating without a change gives a byte-identical file
function rng(seed) { return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

// glyph outlines flattened to polygons, for the inside test
function contours(path) {
  const out = []; let c, x = 0, y = 0;
  const curve = (f) => { for (let i = 1; i <= 8; i++) c.push(f(i / 8)); };
  for (const k of path.commands) {
    if (k.type === 'M') out.push(c = [[k.x, k.y]]);
    else if (k.type === 'L') c.push([k.x, k.y]);
    else if (k.type === 'Q') { const [x0, y0] = [x, y]; curve(t => [(1 - t) ** 2 * x0 + 2 * (1 - t) * t * k.x1 + t * t * k.x, (1 - t) ** 2 * y0 + 2 * (1 - t) * t * k.y1 + t * t * k.y]); }
    else if (k.type === 'C') { const [x0, y0] = [x, y]; curve(t => [(1 - t) ** 3 * x0 + 3 * (1 - t) ** 2 * t * k.x1 + 3 * (1 - t) * t * t * k.x2 + t ** 3 * k.x, (1 - t) ** 3 * y0 + 3 * (1 - t) ** 2 * t * k.y1 + 3 * (1 - t) * t * t * k.y2 + t ** 3 * k.y]); }
    if (k.type !== 'Z') [x, y] = [k.x, k.y];
  }
  return out;
}
// nonzero winding, because a font's contours may overlap
function inside(polys, px, py) {
  let wind = 0;
  for (const p of polys) for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    const [x1, y1] = p[j], [x2, y2] = p[i];
    if ((y1 <= py) !== (y2 <= py) && px < x1 + (py - y1) / (y2 - y1) * (x2 - x1)) wind += y2 > y1 ? 1 : -1;
  }
  return wind !== 0;
}
// random points inside a word, the way the site samples its canvas
function sample(text, size, seed) {
  const flat = DISPLAY.getPath(text, 0, 0, size).getBoundingBox();
  const path = DISPLAY.getPath(text, GUTTER, WORD_CY - (flat.y1 + flat.y2) / 2, size);
  const polys = contours(path), b = path.getBoundingBox(), r = rng(seed), pts = [];
  while (pts.length < GRAINS) {
    const x = b.x1 + r() * (b.x2 - b.x1), y = b.y1 + r() * (b.y2 - b.y1);
    if (inside(polys, x, y)) pts.push([+x.toFixed(1), +y.toFixed(1)]);
  }
  return pts;
}

const svg = (w, h, label, body) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img" aria-label="${label}"><title>${label}</title>${body}</svg>\n`;
// type is drawn as outlines so the image looks the same wherever GitHub serves it, with no font to load
const outline = (f, text, x, y, size, fill) => `<path fill="${fill}" d="${f.getPath(text, x, y, size).toPathData(1)}"/>`;

function banner(t) {
  const r = rng(91), BANDS = 8, VARIANTS = 2;
  const size = 100 * (W - 2 * GUTTER) / DISPLAY.getAdvanceWidth(WORDS[0], 100);
  // pair grains by x so each word pours into the next like liquid, not like a swarm
  const sets = WORDS.map((w, i) => sample(w, size, 7 + i).sort((a, b) => a[0] - b[0] + (r() - .5) * 30));
  let grains = '';
  sets[0].forEach((a, i) => {
    const cls = Math.min(BANDS - 1, Math.floor((a[0] - GUTTER) / (W - 2 * GUTTER) * BANDS)) * VARIANTS + Math.floor(r() * VARIANTS);
    grains += `<use href="#d" class="q s${cls}" style="--a:${a[0]}px ${a[1]}px;--b:${sets[1][i][0]}px ${sets[1][i][1]}px;--c:${sets[2][i][0]}px ${sets[2][i][1]}px"/>`;
  });
  // each class sags and swirls a little differently mid-pour, and leaves a beat after the one to its left
  let css = `.q{fill:${t.ink};fill-opacity:.88;translate:var(--a)}
@media (prefers-reduced-motion:no-preference){.q{animation:pour 15s infinite}
@keyframes pour{0%,22%{translate:var(--a);animation-timing-function:cubic-bezier(.65,0,.35,1)}33%,55%{translate:var(--b);animation-timing-function:cubic-bezier(.65,0,.35,1)}66%,88%{translate:var(--c);animation-timing-function:cubic-bezier(.65,0,.35,1)}100%{translate:var(--a)}}`;
  for (let c = 0; c < BANDS * VARIANTS; c++) {
    const drift = () => `translate(${((r() - .5) * 70).toFixed(0)}px,${(14 + r() * 44).toFixed(0)}px)`;
    const delay = (Math.floor(c / VARIANTS) * .07 + (c % VARIANTS) * .16).toFixed(2);
    css += `.s${c}{animation:pour 15s ${delay}s infinite,w${c} 15s ${delay}s infinite}
@keyframes w${c}{0%,22%,33%,55%,66%,88%,100%{transform:none}27.5%{transform:${drift()}}60.5%{transform:${drift()}}94%{transform:${drift()}}}`;
  }
  css += '}';
  const lead = LEAD.map((l, i) => outline(TEXT, l, GUTTER, H - 61 + i * 27, 20, t.ink)).join('');
  return svg(W, H, LABEL, `<style>${css}</style><defs><rect id="d" width="${DOT}" height="${DOT}"/><clipPath id="k"><rect width="${W}" height="${H}" rx="12"/></clipPath></defs>
<rect width="${W}" height="${H}" rx="12" fill="${t.ground}"/><g clip-path="url(#k)">${grains}</g>${lead}`);
}

function pill(text, solid, t) {
  const w = Math.round(TEXT_MEDIUM.getAdvanceWidth(text, 16) + 36);
  const shape = solid
    ? `<rect width="${w}" height="44" rx="22" fill="${t.ink}"/>`
    : `<rect x=".5" y=".5" width="${w - 1}" height="43" rx="21.5" fill="none" stroke="${t.ink}" stroke-opacity=".3"/>`;
  return svg(w, 44, text, shape + outline(TEXT_MEDIUM, text, 18, 27.5, 16, solid ? t.ground : t.ink));
}

const files = {};
for (const [theme, t] of Object.entries(THEMES)) {
  files[`banner-${theme}.svg`] = banner(t);
  Object.entries(PILLS).forEach(([id, text], i) => { files[`pill-${id}-${theme}.svg`] = pill(text, i === 0, t); });
}
for (const [name, s] of Object.entries(files)) {
  assert(!/NaN|undefined|Infinity/.test(s), `${name}: bad number in output`);
  if (name.startsWith('banner')) assert.equal((s.match(/<use /g) || []).length, GRAINS, `${name}: grain count`);
  fs.writeFileSync(new URL(`../assets/${name}`, import.meta.url), s);
  console.log(name, (s.length / 1024).toFixed(1) + ' KB');
}
