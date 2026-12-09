"""Word-level timings from avatar.mp4 using a local speech model.

Used only for TIMING. Caption text always comes from the approved script.
Usage: python src/timing/transcribe.py <avatar.mp4> <out words.json>
"""
import json, os, subprocess, sys
import numpy as np

os.environ.setdefault("HF_HUB_DISABLE_XET", "1")
from faster_whisper import WhisperModel  # noqa: E402

src, out = sys.argv[1], sys.argv[2]
raw = subprocess.run(
    ["ffmpeg", "-v", "error", "-i", src, "-ac", "1", "-ar", "16000", "-f", "f32le", "-"],
    check=True, capture_output=True,
).stdout
audio = np.frombuffer(raw, dtype=np.float32)
model = WhisperModel(os.environ.get("WHISPER_MODEL", "small.en"), device="cpu", compute_type="int8")
segs, _ = model.transcribe(audio, word_timestamps=True, beam_size=5)
words = [{"word": w.word.strip(), "start": round(w.start, 3), "end": round(w.end, 3)}
         for s in segs for w in (s.words or [])]
with open(out, "w") as f:
    json.dump(words, f, indent=1)
print(f"{len(words)} words timed")
