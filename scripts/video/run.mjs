#!/usr/bin/env node
/**
 * Lesson video pipeline. Usage:
 *   npm run video -- <lessonId> [--format landscape|portrait|both] [--voice azure:en-ZA-LukeNeural] [--build]
 *   npm run video -- <lessonId> --preview 5,20,40   stills at those lesson seconds in .video-cache/work/<id>/<format>/preview
 *   npm run video -- <lessonId> --resume            continue a capture that was interrupted, reusing already rendered frames
 *   npm run video -- <lessonId> --workers 4          split the capture across N concurrent browser instances (default: CPU count)
 * Writes videos/<code>_<slug>.mp4 and .srt/.vtt (landscape) and videos/<code>_<slug>.portrait.mp4 and .srt/.vtt (portrait); falls back to <lessonId> if the spec has no code/slug.
 */
import { existsSync } from "node:fs";
import { copyFile, mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { parseArgs } from "node:util";
import { assemble, buildMusic, buildVoiceTrack } from "./lib/assemble.mjs";
import { buildCues, toSrt, toVtt } from "./lib/captions.mjs";
import { captureCards, recordFrames, recordFramesParallel, scheduleActions } from "./lib/record.mjs";
import { ensureServer } from "./lib/server.mjs";
import { narrate, voiceChain } from "./lib/tts/index.mjs";
import { CACHE, ROOT, VIDEO_DIR, duration, log } from "./lib/util.mjs";

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    format: { type: "string", default: "both" },
    voice: { type: "string" },
    build: { type: "boolean", default: false },
    "audio-only": { type: "boolean", default: false },
    preview: { type: "string" },
    resume: { type: "boolean", default: false },
    workers: { type: "string" },
  },
});
const workerCount = Math.max(1, Number.parseInt(values.workers ?? "", 10) || os.cpus().length);

const lessonId = positionals[0];
if (!lessonId) {
  console.error("usage: npm run video -- <lessonId> [--format landscape|portrait|both] [--voice provider:name] [--build]");
  process.exit(1);
}

const config = JSON.parse(await readFile(path.join(VIDEO_DIR, "config.json"), "utf8"));
const specFile = path.join(VIDEO_DIR, "lessons", `${lessonId}.json`);
if (!existsSync(specFile)) throw new Error(`No video spec at ${path.relative(ROOT, specFile)}`);
const spec = JSON.parse(await readFile(specFile, "utf8"));
if (!Array.isArray(spec.scenes) || spec.scenes.length === 0) throw new Error("spec.scenes must be a non empty array");

// Output file name: "<code>_<slug>" (e.g. F1.1.2_inside-the-plc) so folders sort in lesson order.
// Falls back to the lessonId when the spec has no code/slug. lessonId is still what the app uses.
const fileBase = spec.code && spec.slug ? `${spec.code}_${spec.slug}` : lessonId;

// 1. Narration, one clip per scene, all in the same voice.
const chain = voiceChain(config, { cli: values.voice, spec: spec.voice, course: spec.course });
const { voice, files } = await narrate(chain, spec.scenes.map((s) => s.narration));

// 2. Timeline: each scene lasts lead in + its narration + a short pause.
let t = 0;
const timeline = [];
for (const [i, s] of spec.scenes.entries()) {
  const speech = await duration(files[i]);
  const leadIn = s.leadIn ?? config.sceneLeadIn;
  const d = leadIn + speech + (s.pauseAfter ?? config.pauseAfter);
  timeline.push({ ...s, start: t, leadIn, speech, duration: d, audio: files[i] });
  t += d;
}
const mainSeconds = t;
const { fps, introSeconds, outroSeconds } = config;
const totalSeconds = introSeconds + mainSeconds + outroSeconds;
for (const s of timeline) log(`  scene ${s.id ?? ""} at ${s.start.toFixed(1)} s for ${s.duration.toFixed(1)} s`);
log(`${spec.scenes.length} scenes, ${mainSeconds.toFixed(1)} s of lesson, ${totalSeconds.toFixed(1)} s total, voice ${voice}`);

const work = path.join(CACHE, "work", lessonId);
await mkdir(work, { recursive: true });
const voiceWav = path.join(work, "voice.wav");
const musicWav = path.join(work, "music.wav");
await buildVoiceTrack(
  timeline.map((s) => ({ file: s.audio, at: introSeconds + s.start + s.leadIn })),
  totalSeconds,
  voiceWav,
);
await buildMusic(totalSeconds, musicWav);
if (values["audio-only"]) {
  log(`audio ready in ${path.relative(ROOT, work)}`);
  process.exit(0);
}

// 3. Record and assemble each format.
const formats = values.format === "both" ? ["landscape", "portrait"] : [values.format];
const outDir = path.join(ROOT, "videos");
await mkdir(outDir, { recursive: true });
const server = await ensureServer({ build: values.build });
try {
  const actions = scheduleActions(timeline, fps);
  for (const format of formats) {
    const size = config.formats[format];
    if (!size) throw new Error(`Unknown format ${format}`);
    const fdir = path.join(work, format);
    await mkdir(fdir, { recursive: true });

    const cues = buildCues(
      timeline.map((s) => ({ ...s, start: introSeconds + s.start + s.leadIn })),
      format,
    );
    const base = format === "landscape" ? fileBase : `${fileBase}.${format}`;
    await writeFile(path.join(outDir, `${base}.srt`), toSrt(cues));
    await writeFile(path.join(outDir, `${base}.vtt`), toVtt(cues));

    if (values.preview) {
      const seconds = values.preview.split(",").map(Number);
      const only = new Set(seconds.map((x) => Math.round(x * fps)));
      const pdir = path.join(fdir, "preview");
      await recordFrames({ base: server.url, lessonId, size, fps, totalSeconds: Math.max(...seconds) + 0.1, actions, dir: pdir, only });
      await captureCards(server.url, lessonId, size, pdir);
      log(`${format}: preview stills in ${path.relative(ROOT, pdir)}`);
      continue;
    }

    log(`${format}: capturing title cards`);
    const cards = await captureCards(server.url, lessonId, size, fdir);
    const total = Math.ceil(mainSeconds * fps);
    const framesDir = path.join(fdir, "frames");
    let resumeFrom = 0;
    if (values.resume && existsSync(framesDir)) {
      const have = new Set((await readdir(framesDir)).filter((f) => f.endsWith(".jpg")));
      while (resumeFrom < total && have.has(`${String(resumeFrom).padStart(6, "0")}.jpg`)) resumeFrom++;
    }
    const only = values.resume && resumeFrom > 0 ? new Set(Array.from({ length: total - resumeFrom }, (_, i) => resumeFrom + i)) : undefined;
    log(`${format}: recording ${total} frames at ${size.width}x${size.height} across ${workerCount} worker(s)${resumeFrom ? ` (resuming from ${resumeFrom})` : ""}`);
    const { dir } = await recordFramesParallel({
      base: server.url,
      lessonId,
      size,
      fps,
      totalSeconds: mainSeconds,
      actions,
      dir: framesDir,
      resume: values.resume,
      only,
      workers: workerCount,
      onProgress: (n, total, msPer) => log(`${format}: frame ${n}/${total}, about ${Math.round(((total - n) * msPer) / workerCount / 60000)} min left`),
    });
    const out = path.join(outDir, `${base}.mp4`);
    log(`${format}: encoding ${path.relative(ROOT, out)}`);
    await assemble({
      work: fdir,
      framesDir: dir,
      fps,
      intro: cards.intro,
      outro: cards.outro,
      introSeconds,
      outroSeconds,
      mainSeconds: Math.ceil(mainSeconds * fps) / fps,
      voice: voiceWav,
      music: musicWav,
      musicDb: config.musicVolumeDb,
      background: config.background,
      out,
    });
    await copyFile(cards.intro, path.join(fdir, "intro-card.png"));
    log(`${format}: done, ${path.relative(ROOT, out)}`);
  }
} finally {
  server.stop();
}
