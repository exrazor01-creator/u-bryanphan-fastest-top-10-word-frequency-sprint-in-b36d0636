// Top-10 word frequency, built for CPU time.
//
// Input contract (from the bounty brief): UTF-8 ASCII text, lowercase
// words a-z separated by whitespace. Output: the 10 most frequent words,
// one per line as "<word> <count>", count descending, then the word
// lexicographically ascending. Fewer than 10 distinct words: print all.
//
// Why not split + Map<string, number>? That allocates a string object
// for every occurrence (millions on a huge stream) and hashes each one
// from scratch. Instead this scans the raw Buffer once and keeps an
// open-addressing hash table whose slots store only (hash, offset,
// length, count) into the buffer. A repeat word costs one byte-compare
// against the stored slice; no string is ever built for it. Strings are
// materialised only for the final top 10.
//
// The top 10 is selected by insertion against the current worst entry,
// so we never sort the whole vocabulary: each distinct word is compared
// with the 10th place (count first, lexicographic only on a tie).
import { readFileSync, writeFileSync, readdirSync, mkdirSync } from "node:fs";
import { join } from "node:path";

const inDir = process.env.MAKEFUN_INPUT_DIR || "/input";
const outDir = process.env.MAKEFUN_OUTPUT_DIR || "/output";
const inName = readdirSync(inDir).find((n) => n.endsWith(".in")) || "";
const buf = readFileSync(join(inDir, inName));
const n = buf.length;

// Hash table, power-of-two size, linear probing. Parallel typed arrays
// keep slots cache-dense: hash 0 marks an empty slot (real hashes are
// forced odd/non-zero below).
let cap = 1 << 15;
let mask = cap - 1;
let hashes = new Uint32Array(cap);
let starts = new Uint32Array(cap);
let lens = new Uint32Array(cap);
let counts = new Uint32Array(cap);
let distinct = 0;

function grow() {
  const oldH = hashes, oldS = starts, oldL = lens, oldC = counts;
  cap <<= 1; mask = cap - 1;
  hashes = new Uint32Array(cap); starts = new Uint32Array(cap);
  lens = new Uint32Array(cap); counts = new Uint32Array(cap);
  for (let i = 0; i < oldH.length; i++) {
    const h = oldH[i];
    if (h === 0) continue;
    let slot = h & mask;
    while (hashes[slot] !== 0) slot = (slot + 1) & mask;
    hashes[slot] = h; starts[slot] = oldS[i];
    lens[slot] = oldL[i]; counts[slot] = oldC[i];
  }
}

function sameWord(slot, start, len) {
  if (lens[slot] !== len) return false;
  const s = starts[slot];
  for (let k = 0; k < len; k++) if (buf[s + k] !== buf[start + k]) return false;
  return true;
}

// Single scan: FNV-1a over each word's bytes as they pass.
let i = 0;
while (i < n) {
  const c = buf[i];
  if (c < 97 || c > 122) { i++; continue; } // not a-z: separator
  const start = i;
  let h = 0x811c9dc5;
  while (i < n) {
    const b = buf[i];
    if (b < 97 || b > 122) break;
    h = Math.imul(h ^ b, 0x01000193);
    i++;
  }
  const len = i - start;
  h = ((h >>> 0) | 1) >>> 0; // never 0 (empty marker); stay unsigned to match Uint32Array reads
  let slot = h & mask;
  for (;;) {
    const sh = hashes[slot];
    if (sh === 0) {
      hashes[slot] = h; starts[slot] = start;
      lens[slot] = len; counts[slot] = 1;
      if (++distinct > (cap * 7) / 10) grow();
      break;
    }
    if (sh === h && sameWord(slot, start, len)) { counts[slot]++; break; }
    slot = (slot + 1) & mask;
  }
}

// Lexicographic compare of two table slots by their buffer slices.
function lexCmp(a, b) {
  const la = lens[a], lb = lens[b], m = la < lb ? la : lb;
  const sa = starts[a], sb = starts[b];
  for (let k = 0; k < m; k++) {
    const d = buf[sa + k] - buf[sb + k];
    if (d !== 0) return d;
  }
  return la - lb;
}
// "a ranks before b": higher count, or equal count and smaller word.
function before(a, b) {
  return counts[a] !== counts[b] ? counts[a] > counts[b] : lexCmp(a, b) < 0;
}

const top = []; // slot indices, kept sorted best-first, at most 10
for (let slot = 0; slot < cap; slot++) {
  if (hashes[slot] === 0) continue;
  if (top.length === 10 && !before(slot, top[9])) continue;
  let pos = top.length < 10 ? top.length : 9;
  while (pos > 0 && before(slot, top[pos - 1])) pos--;
  top.splice(pos, 0, slot);
  if (top.length > 10) top.length = 10;
}

let out = "";
for (const slot of top) {
  out += buf.toString("latin1", starts[slot], starts[slot] + lens[slot]);
  out += " " + counts[slot] + "\n";
}
mkdirSync(outDir, { recursive: true });
writeFileSync(join(outDir, inName.replace(/\.in$/, ".out")), out);
