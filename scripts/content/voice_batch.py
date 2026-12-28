#!/usr/bin/env python3
"""Records many lines with one loaded Kokoro model. Reads JSON lines {"text", "out"} on stdin."""
import json
import os
import subprocess
import sys

import soundfile as sf
from kokoro_onnx import Kokoro

voice, speed = sys.argv[1], float(sys.argv[2])
home = os.environ.get("KOKORO_DIR", "/root/kokoro")
model = Kokoro(f"{home}/kokoro-v1.0.onnx", f"{home}/voices-v1.0.bin")
for row in map(json.loads, sys.stdin):
    audio, rate = model.create(row["text"], voice=voice, speed=speed, lang="en-us")
    wav, tmp = row["out"] + ".wav", row["out"] + ".tmp.mp3"
    sf.write(wav, audio, rate)
    # Finished under another name first, so an interrupted run never leaves half a recording behind.
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", wav, "-af", "loudnorm=I=-16:TP=-1.5", "-ar", "24000", "-ac", "1", "-b:a", "40k", tmp], check=True, stdin=subprocess.DEVNULL)
    os.replace(tmp, row["out"])
    os.remove(wav)
