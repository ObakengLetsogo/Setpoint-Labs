// Records any narration that is missing, and removes recordings nothing says any more.
// Needs the voice installed once: npm run video:setup

import { spawn } from "node:child_process";
import { mkdirSync, readdirSync, unlinkSync } from "node:fs";
import { availableParallelism } from "node:os";
import { spoken, voiceId } from "../../data/voice";
import { allLines } from "../../data/voice-lines";
import config from "../video/config.json" with { type: "json" };

const OUT = "public/voice";
const SPEED = "0.95"; // The approved teaching pace, the same as the lecture videos.
const voice = config.voice.default.replace(/^kokoro:/, "");

mkdirSync(OUT, { recursive: true });
const lines = new Map(allLines().map((t) => [`${voiceId(t)}.mp3`, t]));
const have = new Set(readdirSync(OUT));
for (const f of have) if (!lines.has(f)) unlinkSync(`${OUT}/${f}`);
const todo = [...lines].filter(([f]) => !have.has(f));

const workers = Math.max(1, Math.floor(availableParallelism() / 2));
await Promise.all(
  Array.from({ length: workers }, (_, w) => {
    const mine = todo.filter((_, i) => i % workers === w);
    if (!mine.length) return;
    return new Promise<void>((resolve, reject) => {
      const p = spawn("python3", ["scripts/content/voice_batch.py", voice, SPEED], { stdio: ["pipe", "ignore", "inherit"] });
      p.on("exit", (code) => (code ? reject(new Error("recording stopped early; run it again to carry on")) : resolve()));
      p.stdin.end(mine.map(([f, t]) => JSON.stringify({ text: spoken(t), out: `${OUT}/${f}` })).join("\n"));
    });
  }),
);
console.log(`${todo.length} recorded, ${lines.size} in use`);
