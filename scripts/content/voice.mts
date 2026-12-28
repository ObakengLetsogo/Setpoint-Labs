// Records any lesson narration that is missing, and removes recordings no lesson says any more.
// Needs the voice installed once: npm run video:setup

import { execFileSync, spawn } from "node:child_process";
import { mkdirSync, readdirSync, rmSync, unlinkSync } from "node:fs";
import { lessons } from "../../data/lessons";
import { missionLines, spoken, voiceId } from "../../data/voice";
import config from "../video/config.json" with { type: "json" };

const OUT = "public/voice";
const voice = config.voice.default.replace(/^kokoro:/, "");
const SPEED = "0.95"; // The approved teaching pace, the same as the lecture videos.

mkdirSync(OUT, { recursive: true });
const lines = new Map(lessons.flatMap((l) => (l.mission ? missionLines(l.mission) : [])).map((t) => [`${voiceId(t)}.mp3`, t]));
const have = new Set(readdirSync(OUT));
for (const f of have) if (!lines.has(f)) unlinkSync(`${OUT}/${f}`);
const todo = [...lines].filter(([f]) => !have.has(f));

const record = ([file, text]: [string, string]) =>
  new Promise<void>((resolve, reject) => {
    const wav = `${OUT}/${file}.wav`;
    const p = spawn("python3", ["scripts/video/lib/tts/kokoro_synth.py", voice, SPEED, wav], { stdio: ["pipe", "ignore", "inherit"] });
    p.on("exit", (code) => {
      if (code) return reject(new Error(`could not record: ${text}`));
      execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-i", wav, "-af", "loudnorm=I=-16:TP=-1.5", "-ar", "44100", "-ac", "1", "-b:a", "64k", `${OUT}/${file}`]);
      rmSync(wav);
      resolve();
    });
    p.stdin.end(spoken(text));
  });

for (let i = 0; i < todo.length; i += 3) await Promise.all(todo.slice(i, i + 3).map(record));
console.log(`${todo.length} recorded, ${lines.size} in use`);
