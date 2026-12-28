// Recorded narration for lessons. Each spoken line is an audio file named after its own words, so
// changing the text can never leave the old recording playing: the name no longer matches.
// Make the recordings with: npm run voice

import type { Mission } from "./types";

/** A short, stable name for a line of text (cyrb53). */
export function voiceId(text: string) {
  let a = 0xdeadbeef;
  let b = 0x41c6ce57;
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    a = Math.imul(a ^ c, 2654435761);
    b = Math.imul(b ^ c, 1597334677);
  }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36);
}

export const voiceUrl = (text: string) => `/voice/${voiceId(text)}.mp3`;

/** Said when the last objective is done. */
export const JOB_DONE = "Job done. Your machine works.";

/** Every line a mission can speak. */
export const missionLines = (m: Pick<Mission, "job" | "objectives">) => [m.job, ...m.objectives.flatMap((o) => [o.text, ...o.hints, o.done]), JOB_DONE];

/** Tags are written with underscores but said as words. */
export const spoken = (text: string) => text.replace(/_/g, " ").replace(/\bPB\b/g, "push button");
