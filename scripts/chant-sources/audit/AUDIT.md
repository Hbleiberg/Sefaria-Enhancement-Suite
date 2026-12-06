# Chant-along timing audit

Written by `node scripts/audit/audit-chant.mjs decide --write`; do not edit. How to read it: `docs/modules/chant.md` -> *The audit*.

Alignment model: `imvladikon/wav2vec2-xls-r-300m-hebrew` at `b2e683004903f1b11bee2c6092a7c323ed858d82`. 48 recordings were aligned.

## Repairs (applied; lit word by word once heard)

| Recording | Verses | What | Edits | Evidence | Heard |
|---|---|---|---|---|---|
| Bereshit-5.mp3 | 4:20 to 4:21 | the marks do not follow the singing here | delete 16, delete 18, delete 19, delete 20, insert 15 @13.96, insert 15 @14.7, insert 17 @16.86, insert 17 @17.64 | doubtful mark, 6 words moved, 4.94 s closer, breaths +0 -0 | no |
| Lech-Lecha-4.mp3 | none | the last mark is the end of the last word | end 284 | count, 0 words moved, 0 s closer, breaths +0 -0 | no verse |
| Lech-Lecha-6.mp3 | 15:17 | a double or misplaced mark, and a word nearby with none | delete 129, insert 128 @107.15 | doubtful mark, 2 words moved, 1.07 s closer, breaths +0 -0 | no |
| Lech-Lecha-6.mp3 | 15:18 | a double or misplaced mark, and a word nearby with none | delete 146, insert 145 @122.3 | doubtful mark, 2 words moved, 1.07 s closer, breaths +0 -0 | no |
| Lech-Lecha-6.mp3 | 15:18 | a double or misplaced mark, and a word nearby with none | delete 150, insert 149 @124.92 | doubtful mark, 2 words moved, 0.78 s closer, breaths +0 -0 | no |
| Lech-Lecha-6.mp3 | 15:19 to 15:20 | a double or misplaced mark, and a word nearby with none | delete 159, insert 158 @131.18 | doubtful mark, 2 words moved, 0.95 s closer, breaths +0 -0 | no |
| Lech-Lecha-6.mp3 | 15:21 to 16:1 | the marks do not follow the singing here | delete 171, delete 172, delete 173, insert 170 @138.97, insert 170 @139.87, insert 170 @140.29 | doubtful mark, 4 words moved, 3 s closer, breaths +0 -0 | no |
| Lech-Lecha-6.mp3 | 16:1 | a double or misplaced mark, and a word nearby with none | delete 182, insert 181 @150.13 | doubtful mark, 2 words moved, 0.79 s closer, breaths +0 -0 | no |
| Lech-Lecha-6.mp3 | 16:3 | a double or misplaced mark, and a word nearby with none | delete 219, delete 220, insert 218 @179.73, insert 218 @180.99 | doubtful mark, 3 words moved, 1.6 s closer, breaths +0 -0 | no |
| Vayera-3.mp3 | 19:3 to 19:20 | the marks do not follow the singing here | delete 50, delete 51, delete 53, delete 54, delete 56, delete 57, delete 58, delete 82, delete 84, delete 86, delete 89, delete 99, delete 114, delete 115, delete 117, delete 118, delete 128, delete 144, delete 145, delete 163, delete 173, delete 176, delete 203, delete 210, delete 211, delete 212, delete 213, delete 215, delete 226, delete 233, delete 251, delete 260, delete 263, delete 265, delete 266, delete 290, delete 293, delete 301, delete 313, insert 66 @63.88, insert 72 @69.32, insert 81 @77.55, insert 81 @78.29, insert 81 @78.99, insert 93 @90.71, insert 110 @104.54, insert 122 @112.19, insert 122 @112.91, insert 123 @114.31, insert 124 @114.79, insert 139 @127.95, insert 142 @131.5, insert 142 @132.5, insert 167 @155.61, insert 199 @178.42, insert 200 @179.52, insert 200 @180.07, insert 206 @186.97, insert 218 @194.35, insert 221 @196.23, insert 221 @196.61, insert 222 @197.58, insert 230 @204.52, insert 241 @212.68, insert 257 @232.9, insert 257 @233.04, insert 258 @234.46, insert 272 @246.28, insert 283 @255.43, insert 283 @256.15, insert 287 @261.19, insert 306 @278.72, insert 316 @288.11, insert 317 @288.87, insert 321 @293.93, insert 321 @295.61, insert 321 @296.43, insert 321 @297.19 | alignment, 271 words moved, 193.46 s closer, breaths +8 -1 | no |
| Miketz-2.mp3 | 41:21 | a double or misplaced mark, and a word nearby with none | delete 80, insert 79 @97.28 | doubtful mark, 2 words moved, 0.38 s closer, breaths +0 -0 | no |
| Miketz-5.mp3 | 42:38 | a double or misplaced mark, and a word nearby with none | delete 303, insert 302 @363.06 | doubtful mark, 2 words moved, 1.04 s closer, breaths +0 -0 | no |
| Vayigash-3.mp3 | 45:14 to 45:18 | marks standing one word out | delete 96, delete 105, insert 111 @119.89, insert 158 @166.7 | alignment, 62 words moved, 35.38 s closer, breaths +1 -0 | no |
| Shemot-1.mp3 | none | a first mark at 0:00 that is no word | delete 0 | count, 0 words moved, 0 s closer, breaths +0 -0 | no verse |
| Shemot-5.mp3 | 3:18 | a double or misplaced mark, and a word nearby with none | delete 54, insert 55 @67.81 | doubtful mark, 1 words moved, 0.69 s closer, breaths +0 -0 | no |
| Shemot-5.mp3 | 3:18 to 3:20 | marks standing one word out | delete 56, insert 93 @111.47 | alignment, 37 words moved, 25.93 s closer, breaths +0 -0 | no |
| Shemot-7.mp3 | 5:14 | a double or misplaced mark, and a word nearby with none | delete 189, insert 190 @191.76 | doubtful mark, 1 words moved, 0.69 s closer, breaths +0 -0 | no |
| Vaera-2.mp3 | 6:16 to 6:20 | marks standing one word out | delete 31, insert 76 @90.91 | alignment, 45 words moved, 37.09 s closer, breaths +2 -0 | no |
| Vaera-2.mp3 | 6:22 to 6:26 | marks standing one word out | delete 98, insert 147 @166.03 | alignment, 49 words moved, 32.51 s closer, breaths +3 -0 | no |
| Vaera-5.mp3 | 8:9 to 8:11 | marks standing one word out | delete 27, insert 48 @53.04 | alignment, 21 words moved, 14.37 s closer, breaths +0 -0 | no |
| Mishpatim-7.mp3 | 24:12 to 24:14 | marks standing one word out | delete 266, insert 300 @336.86 | alignment, 34 words moved, 24.11 s closer, breaths +2 -0 | no |
| Tetzaveh-1.mp3 | 28:4 to 28:12 | a double or misplaced mark, and a word nearby with none | delete 203, insert 95 @96.68 | doubtful mark, 109 words moved, 76.52 s closer, breaths +3 -0 | no |
| Tetzaveh-3.mp3 | 28:43 | a word with no mark | insert 168 @213.12 | count, 1 words moved, 1 s closer, breaths +0 -0 | no |
| Shmini-6.mp3 | 11:7 to 11:8 | a mark that is no word | delete 94 | count, 0 words moved, 0 s closer, breaths +0 -0 | no |
| Bamidbar-3.mp3 | 2:12 to 2:13 | a mark that is no word | delete 116 | count, 0 words moved, 0 s closer, breaths +0 -0 | no |
| Bamidbar-4.mp3 | 3:8 | a double or misplaced mark, and a word nearby with none | delete 91, insert 90 @95.71 | doubtful mark, 2 words moved, 1.03 s closer, breaths +0 -0 | no |
| Nasso-4.mp3 | 5:30 | marks standing one word out | delete 320, insert 313 @339.1 | alignment, 8 words moved, 3.88 s closer, breaths +0 -0 | no |
| Nasso-4.mp3 | 6:17 | a double or misplaced mark, and a word nearby with none | delete 557, insert 558 @583.85 | doubtful mark, 1 words moved, 0.95 s closer, breaths +0 -0 | no |
| Nasso-5.mp3 | 7:11 to 7:17 | marks standing one word out | delete 143, insert 206 @205.01 | alignment, 63 words moved, 40.18 s closer, breaths +6 -0 | no |
| Nasso-6.mp3 | 7:54 to 7:55 | a mark that is no word | delete 140 | count, 0 words moved, 0 s closer, breaths +0 -0 | no |
| Nasso-6.mp3 | 7:59 to 7:60 | a mark that is no word | delete 199 | count, 0 words moved, 0 s closer, breaths +0 -0 | no |
| Behaalotcha-5.mp3 | 10:19 to 10:20 | a mark that is no word | delete 84 | count, 0 words moved, 0 s closer, breaths +0 -0 | no |
| Behaalotcha-5.mp3 | 10:23 to 10:24 | a mark that is no word | delete 121 | count, 0 words moved, 0 s closer, breaths +0 -0 | no |
| Korach-6.mp3 | 17:28 to 18:1 | a double or misplaced mark, and a word nearby with none | delete 51, insert 48 @47.58 | doubtful mark, 4 words moved, 2.14 s closer, breaths +0 -0 | no |
| Eikev-3.mp3 | 9:6 | a double or misplaced mark, and a word nearby with none | delete 66, insert 67 @104.2 | doubtful mark, 1 words moved, 1 s closer, breaths +0 -0 | no |

## Suggestions (not applied; the marks are kept)

| Recording | Verses | Suggested edits | Evidence | Heard |
|---|---|---|---|---|
| Lech-Lecha-6.mp3 | 15:7 | delete 0, insert 5 @6.11 | maybe, 5 words moved, 2.5 s closer, breaths +0 -0 | no |
| Vayera-4.mp3 | 20:9 to 20:12 | delete 421, insert 391 @340.53 | maybe, 31 words moved, 4.28 s closer, breaths +0 -0 | no |
| Vayetzei-3.mp3 | 29:29 | delete 136, insert 134 @182.03 | maybe, 3 words moved, 2.33 s closer, breaths +0 -0 | no |
| Vayetzei-4.mp3 | 30:14 | delete 6, delete 7, insert 1 @0.56, insert 1 @2.32 | maybe, 7 words moved, 4.31 s closer, breaths +0 -0 | no |
| Vayetzei-5.mp3 | 30:40 | delete 187, insert 185 @300.82 | maybe, 3 words moved, 2.19 s closer, breaths +0 -0 | no |
| Vayetzei-5.mp3 | 31:5 | delete 283, insert 286 @458.97 | maybe, 3 words moved, 2.03 s closer, breaths +0 -0 | no |
| Vayetzei-5.mp3 | 31:13 to 31:14 | delete 415, insert 411 @640.93 | maybe, 5 words moved, 2.18 s closer, breaths +0 -1 | no |
| Vayetzei-5.mp3 | 31:16 | delete 443, insert 446 @688.94 | maybe, 3 words moved, 2.16 s closer, breaths +0 -0 | no |
| Vayishlach-5.mp3 | 34:3 to 34:4 | delete 34, insert 29 @41.7 | maybe, 6 words moved, 2.45 s closer, breaths +0 -0 | no |
| Vayishlach-5.mp3 | 35:1 | delete 426, insert 423 @530.54 | maybe, 4 words moved, 2 s closer, breaths +0 -0 | no |
| Vayishlach-5.mp3 | 35:6 | delete 517, insert 514 @649.92 | maybe, 4 words moved, 2.55 s closer, breaths +0 -0 | no |
| Vayeshev-3.mp3 | 37:36 | delete 185, insert 188 @233.89 | maybe, 3 words moved, 2.08 s closer, breaths +0 -0 | no |
| Vayeshev-6.mp3 | 39:7 | delete 8, insert 5 @8.67 | maybe, 4 words moved, 2.25 s closer, breaths +0 -0 | no |
| Vayeshev-6.mp3 | 39:23 | delete 236, insert 233 @290.82 | maybe, 4 words moved, 2.02 s closer, breaths +0 -0 | no |
| Miketz-5.mp3 | 42:25 | delete 98, insert 95 @123.65 | maybe, 4 words moved, 2.85 s closer, breaths +0 -0 | no |
| Shemot-5.mp3 | 4:1 to 4:2 | delete 138, insert 145 @165.8 | maybe, 7 words moved, 3.4 s closer, breaths +0 -0 | no |
| Shemot-5.mp3 | 4:5 | delete 182, insert 179 @200.8 | maybe, 4 words moved, 2.88 s closer, breaths +0 -0 | no |
| Shemot-5.mp3 | 4:14 to 4:15 | delete 340, insert 337 @374.74 | maybe, 4 words moved, 2.28 s closer, breaths +0 -0 | no |
| Shemot-7.mp3 | 5:1 | delete 6, insert 11 @12.16 | maybe, 5 words moved, 2.91 s closer, breaths +0 -0 | no |
| Shemot-7.mp3 | 5:14 | delete 192, insert 196 @200.68 | maybe, 4 words moved, 2.94 s closer, breaths +0 -0 | no |
| Shemot-7.mp3 | 5:15 | delete 209, insert 213 @217.73 | maybe, 4 words moved, 2.56 s closer, breaths +0 -0 | no |
| Shemot-7.mp3 | 5:22 | delete 293, insert 297 @310.52 | maybe, 4 words moved, 2.05 s closer, breaths +0 -0 | no |
| Shemot-7.mp3 | 5:23 to 6:1 | delete 321, insert 318 @328.95 | maybe, 4 words moved, 2.11 s closer, breaths +0 -0 | no |
| Vaera-5.mp3 | 8:11 | delete 50, insert 55 @60.82 | maybe, 5 words moved, 3.84 s closer, breaths +0 -0 | no |
| Vaera-5.mp3 | 8:12 | delete 59, insert 66 @73.01 | maybe, 7 words moved, 4.28 s closer, breaths +0 -0 | no |
| Vaera-5.mp3 | 8:12 to 8:13 | delete 70, insert 75 @80.67 | maybe, 5 words moved, 3.56 s closer, breaths +0 -0 | no |
| Nasso-4.mp3 | 6:2 to 6:3 | delete 345, insert 353 @375.18 | maybe, 8 words moved, 3.94 s closer, breaths +0 -1 | no |
| Korach-6.mp3 | 18:19 | delete 366, insert 363 @365.83 | maybe, 4 words moved, 2.61 s closer, breaths +0 -0 | no |
| Matot-6.mp3 | 32:14 | delete 190, insert 195 @178.89 | maybe, 5 words moved, 2.59 s closer, breaths +0 -0 | no |
| Vayeilech-7.mp3 | 31:28 | delete 60, insert 57 @76.02 | maybe, 4 words moved, 2.75 s closer, breaths +0 -0 | no |

## Verses in doubt (no edit fits; lit as a whole until heard)

| Recording | Verse | Evidence | Heard |
|---|---|---|---|
| Toldot-6.mp3 | 27:41 | two marks 0.07 s apart (short) | no |
| Vayetzei-5.mp3 | 30:39 | 2 words running, median 0.4 s apart, score 0.26 | no |
| Vayetzei-7.mp3 | 31:43 | 4 words running, median 0.25 s apart, score 0.15 | no |
| Vayishlach-5.mp3 | 34:6 | 3 words running, median 0.46 s apart, score 0.1 | no |
| Vayishlach-5.mp3 | 34:31 | 2 words running, median 0.71 s apart, score 0.14 | no |
| Vayishlach-5.mp3 | 35:5 | 4 words running, median 0.29 s apart, score 0.13 | no |
| Vayishlach-6.mp3 | 35:17 | 2 words running, median 0.4 s apart, score 0.12 | no |
| Vayishlach-6.mp3 | 36:6 | 4 words running, median 0.26 s apart, score 0.17 | no |
| Vayeshev-6.mp3 | 39:8 | two marks 9.25 s apart (long) | no |
| Vayigash-4.mp3 | 45:19 | two marks 0.06 s apart (short) | no |
| Nasso-4.mp3 | 5:11 | 2 words running, median 0.65 s apart, score 0.2 | no |
| Nasso-4.mp3 | 6:19 | 4 words running, median 0.14 s apart, score 0.15 | no |
| Nasso-4.mp3 | 6:22 | 2 words running, median 0.45 s apart, score 0.09 | no |
| Nasso-5.mp3 | 7:18 | two marks 0.04 s apart (short) | no |
| Shlach-4.mp3 | 14:30 | two marks 0.06 s apart (short) | no |
| Matot-6.mp3 | 32:7 | two marks 0.07 s apart (short) | no |
| Vayeilech-7.mp3 | 31:27 | two marks 0.06 s apart (short) | no |

## Not in the recording

- Toldot-6.mp3: 28:4 (The published recording is 324.9 s long and its marks run to 334.7 s: it stops as Genesis 28:4 begins.)

## Disagreements taken for alignment noise (no change)

| Recording | Verses | Words | Closer by | Breaths |
|---|---|---|---|---|
| Lech-Lecha-7.mp3 | 17:12 to 17:13 | 2 | 1.7 s | +0 -1 |
| Vayera-4.mp3 | 19:22 | 3 | 1.6 s | +0 -0 |
| Vayetzei-3.mp3 | 29:27 | 2 | 1.87 s | +0 -0 |
| Vayetzei-3.mp3 | 30:1 | 3 | 1.89 s | +0 -0 |
| Vayetzei-4.mp3 | 30:18 | 2 | 1.78 s | +0 -0 |
| Vayetzei-5.mp3 | 31:13 | 4 | 1.84 s | +0 -0 |
| Vayetzei-7.mp3 | 31:43 | 3 | 1.78 s | +0 -0 |
| Vayishlach-5.mp3 | 34:4 | 3 | 1.7 s | +0 -0 |
| Vayishlach-5.mp3 | 34:25 | 3 | 1.68 s | +0 -0 |
| Vayishlach-6.mp3 | 36:6 | 8 | 1.72 s | +0 -0 |
| Vayeshev-3.mp3 | 37:35 | 5 | 1.88 s | +0 -0 |
| Vayeshev-4.mp3 | 38:3 | 2 | 1.89 s | +0 -0 |
| Vayeshev-4.mp3 | 38:11 | 4 | 1.65 s | +0 -0 |
| Vayeshev-4.mp3 | 38:19 | 3 | 1.91 s | +0 -0 |
| Vayeshev-6.mp3 | 39:22 | 3 | 1.72 s | +0 -0 |
| Miketz-2.mp3 | 41:34 | 2 | 1.76 s | +0 -0 |
| Vayigash-3.mp3 | 45:13 to 45:14 | 4 | 1.97 s | +0 -0 |
| Shemot-5.mp3 | 4:15 | 2 | 1.6 s | +0 -0 |
| Tetzaveh-3.mp3 | 28:33 | 3 | 1.62 s | +0 -0 |

## Where the alignment cannot judge

Verses whose marks are far from the alignment while its own score is too low to count: Vaera-5 8:12.

## Every recording: breaths at verse starts

378 recordings, 5304 verse starts, 4705 with a breath at their mark. Verse starts whose breath is at a neighboring mark instead:

| Recording | Aligned | Verse starts (mark the breath is at) |
|---|---|---|
| Lech-Lecha-5.mp3 | yes | 15:5 (-2) |
| Lech-Lecha-7.mp3 | yes | 17:20 (+2) |
| Vayera-3.mp3 | yes | 19:6 (+2), 19:9 (+1), 19:14 (-2), 19:15 (+1), 19:18 (+1) |
| Vayera-4.mp3 | yes | 19:36 (+1), 20:7 (+1) |
| Vayera-7.mp3 | yes | 22:6 (+2) |
| Vayetzei-3.mp3 | yes | 29:33 (+2) |
| Vayetzei-4.mp3 | yes | 30:20 (+2) |
| Vayetzei-5.mp3 | yes | 30:42 (-1), 31:1 (-2) |
| Vayetzei-7.mp3 | yes | 32:1 (-2) |
| Vayishlach-5.mp3 | yes | 34:7 (-2) |
| Vayishlach-6.mp3 | yes | 35:17 (-2), 35:25 (-2), 36:9 (+1) |
| Vayishlach-7.mp3 | yes | 36:36 (+2), 36:38 (+2) |
| Vayeshev-4.mp3 | yes | 38:13 (-1), 38:25 (-1) |
| Vaera-2.mp3 | yes | 6:18 (+1), 6:23 (+1) |
| Mishpatim-7.mp3 | yes | 24:13 (+1), 24:14 (+1) |
| Tetzaveh-1.mp3 | yes | 28:5 (-1), 28:6 (-1), 28:9 (-1) |
| Vayakhel-6.mp3 | yes | 37:19 (+2) |
| Nasso-5.mp3 | yes | 7:12 (+1), 7:13 (+1), 7:14 (+1), 7:15 (+1) |
| Reeh-4.mp3 | yes | 14:5 (+2), 14:8 (+2) |
| Shoftim-6.mp3 | yes | 19:16 (+2) |
| Vayeilech-7.mp3 | yes | 31:27 (+1) |
