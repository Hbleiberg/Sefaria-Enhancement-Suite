#!/usr/bin/env python3
"""Word onsets for a chanted aliyah by CTC forced alignment. A developer tool for the timing
audit (scripts/audit/audit-chant.mjs calls it); nothing here ships in the extension.

    python3 align.py --jobs jobs.json --out-dir <dir>

jobs.json is a list of {"id", "audio": <path to an audio file ffmpeg can read>, "words": [...]}.
Each word is its Hebrew consonants only (the model writes unpointed Hebrew). For each job
<out-dir>/<id>.json is written: {"onsets": [...], "ends": [...], "scores": [...], "duration",
"model", "revision"}, one value per word, in the file's own seconds.

The network runs over the recording in overlapping windows (attention grows with the square of
the length), the kept middles are joined, and ONE forced alignment runs over the whole recording,
so no boundary is placed by guesswork. Needs torch, torchaudio, transformers, numpy and ffmpeg;
if any is missing it stops with the reason. There is no fallback aligner.
"""
import argparse
import json
import os
import subprocess
import sys
import time

MODEL = "imvladikon/wav2vec2-xls-r-300m-hebrew"
REVISION = "b2e683004903f1b11bee2c6092a7c323ed858d82"
RATE = 16000
WINDOW = 40.0
OVERLAP = 4.0
FINALS = {"ך": "כ", "ם": "מ", "ן": "נ", "ף": "פ", "ץ": "צ"}


def decode(path):
    import numpy as np
    raw = subprocess.run(
        ["ffmpeg", "-v", "error", "-i", path, "-f", "f32le", "-ac", "1", "-ar", str(RATE), "-"],
        check=True, stdout=subprocess.PIPE).stdout
    return np.frombuffer(raw, dtype=np.float32).copy()


def emissions(model, processor, audio, torch):
    """Log-probabilities for the whole recording, one row per 20 ms frame."""
    win = int(WINDOW * RATE)
    hop = int((WINDOW - OVERLAP) * RATE)
    stride = 320
    total_frames = None
    parts = []
    start = 0
    n = len(audio)
    while start < n:
        chunk = audio[start:start + win]
        if len(chunk) < 400:
            break
        inputs = processor(chunk, sampling_rate=RATE, return_tensors="pt")
        with torch.inference_mode():
            logits = model(inputs.input_values).logits[0]
        logp = torch.log_softmax(logits, dim=-1)
        first = start == 0
        last = start + win >= n
        drop = int(round(OVERLAP / 2 * RATE / stride))
        lo = 0 if first else drop
        hi = logp.shape[0] if last else logp.shape[0] - drop
        parts.append(logp[lo:hi])
        if last:
            break
        start += hop
    out = torch.cat(parts, dim=0)
    total_frames = out.shape[0]
    return out, len(audio) / RATE / max(1, total_frames)


def tokens_for(words, vocab):
    """Token ids for the words joined by the word delimiter, and each word's token span."""
    delim = vocab.get("|")
    ids = []
    spans = []
    for w in words:
        if ids and delim is not None:
            ids.append(delim)
        a = len(ids)
        for ch in w:
            if ch not in vocab and ch in FINALS:
                ch = FINALS[ch]
            if ch not in vocab:
                raise SystemExit("the model has no token for %r (word %r)" % (ch, w))
            ids.append(vocab[ch])
        if len(ids) == a:
            raise SystemExit("a word with no letters: %r" % w)
        spans.append((a, len(ids)))
    return ids, spans


def align_one(job, model, processor, torch, F):
    t0 = time.time()
    audio = decode(job["audio"])
    logp, frame = emissions(model, processor, audio, torch)
    vocab = processor.tokenizer.get_vocab()
    ids, spans = tokens_for(job["words"], vocab)
    blank = processor.tokenizer.pad_token_id
    targets = torch.tensor([ids], dtype=torch.int32)
    if logp.shape[0] < len(ids):
        raise SystemExit("recording too short for its words: %s" % job["id"])
    path, scores = F.forced_align(logp.unsqueeze(0), targets, blank=blank)
    merged = F.merge_tokens(path[0], scores[0].exp(), blank=blank)
    if len(merged) != len(ids):
        raise SystemExit("alignment gave %d of %d tokens for %s" % (len(merged), len(ids), job["id"]))
    onsets, ends, wscores = [], [], []
    for a, b in spans:
        toks = merged[a:b]
        onsets.append(round(toks[0].start * frame, 3))
        ends.append(round(toks[-1].end * frame, 3))
        frames = sum(t.end - t.start for t in toks)
        wscores.append(round(sum(t.score * (t.end - t.start) for t in toks) / max(1, frames), 3))
    return {"id": job["id"], "onsets": onsets, "ends": ends, "scores": wscores,
            "duration": round(len(audio) / RATE, 3), "frame": frame, "wall": round(time.time() - t0, 1),
            "model": MODEL, "revision": REVISION}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--jobs", required=True)
    ap.add_argument("--out-dir", required=True)
    args = ap.parse_args()
    try:
        import torch
        import torchaudio.functional as F
        from transformers import Wav2Vec2ForCTC, Wav2Vec2Processor
    except Exception as e:  # noqa: BLE001
        raise SystemExit("missing a package the aligner needs: %s" % e)
    torch.set_num_threads(max(1, os.cpu_count() or 1))
    processor = Wav2Vec2Processor.from_pretrained(MODEL, revision=REVISION)
    model = Wav2Vec2ForCTC.from_pretrained(MODEL, revision=REVISION)
    model.eval()
    os.makedirs(args.out_dir, exist_ok=True)
    with open(args.jobs, encoding="utf-8") as fh:
        jobs = json.load(fh)
    for job in jobs:
        out = os.path.join(args.out_dir, job["id"] + ".json")
        if os.path.exists(out):
            continue
        result = align_one(job, model, processor, torch, F)
        with open(out, "w", encoding="utf-8") as fh:
            json.dump(result, fh)
        print("aligned %s: %d words, %.0f s of audio in %.0f s" % (job["id"], len(job["words"]), result["duration"], result["wall"]), flush=True)


if __name__ == "__main__":
    sys.exit(main())
