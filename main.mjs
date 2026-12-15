// Fastest Top-10 Word Frequency Sprint — Node, standard library only.
//
// One pass over the raw input Buffer: no decoding, no split, no regex,
// and no per-occurrence string allocation for ordinary words.
//
// A word of at most 11 letters is packed into one exact integer in
// base 27 (digits 1..26 for a..z; 27^11 < 2^53, so packing is exact and
// reversible), then multiplied by 27^(11-length). That normalized key
// has a useful property: numeric order of keys is exactly lexicographic
// order of words, including a word that begins another ("ab" < "aba"),
// because the shorter word's missing digits read as zero padding.
// Packed words are counted in a custom open-addressing hash table
// (Float64Array keys, Uint32Array counts, linear probing) that compares
// the full key on every probe, so hash collisions never merge counts.
// Packing stops after 11 letters; longer words (hidden tests hold words
// of up to 3,000 letters sharing long prefixes) are counted in a Map
// keyed by their exact latin1 slice, compared byte for byte.
//
// Selection is a single pass over the distinct words keeping a bounded
// top-10 list ordered by count descending, then word ascending. Ties
// between packed words are settled by comparing their numeric keys, so
// a test where tens of thousands of words tie never sorts them all;
// only words that actually enter the top 10 are unpacked to strings.
//
// The single file in MAKEFUN_INPUT_DIR (fallback /input) is read and
// the answer written to the same stem with .out in MAKEFUN_OUTPUT_DIR
// (fallback /output).

import { readdirSync, readFileSync, writeFileSync } from 'node:fs';

const POW27 = [1, 27, 729, 19683, 531441, 14348907, 387420489, 10460353203,
  282429536481, 7625597484987, 205891132094649];

const inputDir = process.env.MAKEFUN_INPUT_DIR || '/input';
const outputDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';

let inName = '';
for (const name of readdirSync(inputDir)) {
  if (name.endsWith('.in')) { inName = name; break; }
  if (!inName) inName = name;
}
const buf = readFileSync(inputDir + '/' + inName);
const bytes = new Uint8Array(buf.buffer, buf.byteOffset, buf.length);
const n = bytes.length;

// Table sized from the input length (distinct words are far fewer than
// bytes in these tests); it still doubles and rehashes past 70% load.
let cap = 1024;
while (cap < n / 8 && cap < 262144) cap <<= 1;
let shift = 32 - Math.log2(cap);
let keys = new Float64Array(cap); // 0 = empty; normalized keys are >= 27^10
let counts = new Uint32Array(cap);
let slots = []; // occupied slot indices, for the selection pass
let growAt = cap * 0.7; // distinct count that triggers a rehash

function grow() {
  const oldKeys = keys;
  const oldCounts = counts;
  cap <<= 1;
  shift -= 1;
  growAt = cap * 0.7;
  keys = new Float64Array(cap);
  counts = new Uint32Array(cap);
  slots = [];
  const mask = cap - 1;
  for (let s = 0; s < oldKeys.length; s++) {
    const k = oldKeys[s];
    if (k === 0) continue;
    let idx = Math.imul(k | 0, 0x9e3779b1) >>> shift;
    while (keys[idx] !== 0) idx = (idx + 1) & mask;
    keys[idx] = k;
    counts[idx] = oldCounts[s];
    slots.push(idx);
  }
}

let longWords = null; // Map<string, number>, created only if needed
let i = 0;
while (i < n) {
  let c = bytes[i];
  if (c < 97 || c > 122) { i++; continue; }
  const start = i;
  let packed = 0;
  let k = 0;
  // bytes[n] is undefined and fails both comparisons, so these loops
  // need no bounds check and a word at end-of-file is still counted.
  while (k < 11 && (c = bytes[i]) >= 97 && c <= 122) {
    packed = packed * 27 + (c - 96);
    i++;
    k++;
  }
  if (k === 11) {
    while ((c = bytes[i]) >= 97 && c <= 122) i++;
  }
  const len = i - start;
  if (len <= 11) {
    const key = packed * POW27[11 - len];
    const mask = cap - 1;
    let idx = Math.imul(key | 0, 0x9e3779b1) >>> shift;
    for (;;) {
      const existing = keys[idx];
      if (existing === key) { counts[idx]++; break; }
      if (existing === 0) {
        keys[idx] = key;
        counts[idx] = 1;
        slots.push(idx);
        if (slots.length > growAt) grow();
        break;
      }
      idx = (idx + 1) & mask;
    }
  } else {
    if (longWords === null) longWords = new Map();
    const word = buf.toString('latin1', start, i);
    longWords.set(word, (longWords.get(word) | 0) + 1);
  }
}

// Unpack a normalized key: 11 base-27 digits, trailing zeros are padding.
function unpack(key) {
  const digits = [];
  let v = key;
  for (let d = 0; d < 11; d++) {
    const digit = v % 27;
    digits.push(digit);
    v = (v - digit) / 27;
  }
  let word = '';
  for (let d = 10; d >= 0; d--) {
    if (digits[d] !== 0) word += String.fromCharCode(96 + digits[d]);
  }
  return word;
}

// Bounded top-10, best first. An entry is {count, key, word}; key is
// the normalized packed key, or -1 for a long word (word always set).
const top = [];
function lexLess(candKey, candWord, entry) {
  if (candKey >= 0 && entry.key >= 0) return candKey < entry.key;
  const w = candWord !== null ? candWord : unpack(candKey);
  return w < entry.word;
}
function offer(count, key, word) {
  if (top.length === 10) {
    const worst = top[9];
    if (count < worst.count) return;
    if (count === worst.count && !lexLess(key, word, worst)) return;
  }
  let pos = top.length;
  while (pos > 0) {
    const e = top[pos - 1];
    if (count > e.count || (count === e.count && lexLess(key, word, e))) pos--;
    else break;
  }
  top.splice(pos, 0, { count, key, word: word !== null ? word : unpack(key) });
  if (top.length > 10) top.length = 10;
}
for (const s of slots) offer(counts[s], keys[s], null);
if (longWords !== null) {
  for (const [word, count] of longWords) offer(count, -1, word);
}

const out = top.map((e) => e.word + ' ' + e.count).join('\n') +
  (top.length ? '\n' : '');
const outName = inName.endsWith('.in') ? inName.slice(0, -3) + '.out' : inName + '.out';
writeFileSync(outputDir + '/' + outName, out);
