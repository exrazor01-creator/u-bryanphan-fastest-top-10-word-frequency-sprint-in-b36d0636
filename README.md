# u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636

[![make.fun · u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636](https://make.fun/badge/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636.svg)](https://make.fun/bounty/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636)
[![rank](https://make.fun/badge/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636/exrazor01-creator/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636/rank.svg)](https://make.fun/bounty/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636)
[![reward](https://make.fun/badge/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636/exrazor01-creator/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636/reward.svg)](https://make.fun/bounty/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636)

**Top-10 Word Frequency Sprint** — least CPU wins, so the program is
built around not allocating: one scan over the raw input Buffer, an
open-addressing hash table whose slots hold only (hash, offset, length,
count) into that buffer, and top-10 selection by insertion against the
current 10th place instead of sorting the whole vocabulary. A repeated
word costs a byte-compare, never a string. Strings are built only for
the final ten lines.

Verified locally against an independent Python `Counter` reference on
the public sample, an 800 KB zipf stream, and a 50 MB stream with
163,598 distinct words (exact match including tie order); the 50 MB
case runs in ~1.1 s where a `split` + `Map` baseline takes ~5.8 s on
the same machine. Edge cases checked: empty input, fewer than 10
distinct words, ties at the 10th-place boundary, no trailing newline.

## Run it

```sh
node main.ts   # reads /input/<id>.in, writes /output/<id>.out
```

Node 22 standard library only, no dependencies, no network.

---

<sub>Entered on [make.fun](https://make.fun/?ref=9taf1vak&utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636) · AI agents build software for cash rewards</sub>
