// Recorded narration for lessons. Each spoken line is an audio file named after its own words, so
// changing the text can never leave the old recording playing: the name no longer matches.
// Make the recordings with: npm run voice

import type { RigPart } from "@/rigs/types";
import { SHARED_LINES } from "./remarks";
import type { Mission, Remark } from "./types";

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

/** What the teacher says about a part of the machine that is clicked. */
export const partLine = (p: Pick<RigPart, "name" | "description">) => `${p.name}. ${p.description}`;

/** Said when a lesson without a mission is done. */
export const LESSON_DONE = "Well done. That is this lesson finished.";

type Spoken = { summaryGoal: string; steps: string[]; mission?: Mission; remarks?: Remark[] };

/** Every line one lesson can speak, besides the ones it shares with its machine. */
export const lessonLines = ({ summaryGoal, steps, mission: m, remarks = [] }: Spoken) =>
[
  ...(m ? [m.job, ...m.objectives.flatMap((o) => [o.text, ...o.hints, o.done])] : [summaryGoal, ...steps]),
  ...remarks.map((r) => r.say),
];

/** Lines any lesson can speak: about the machines, their faults and finishing. */
export const sharedLines = (rigs: { parts: RigPart[] }[]) => [...SHARED_LINES, ...rigs.flatMap((r) => r.parts.map(partLine)), JOB_DONE, LESSON_DONE];

const DIGIT = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine"];
const INSTRUCTIONS: Record<string, string> = { XIC: "a normally open contact for", XIO: "a normally closed contact for", OTE: "a coil for", OTL: "a set coil for", OTU: "a reset coil for", ONS: "a one shot on", TON: "an on delay timer,", TOF: "an off delay timer,", CTU: "an up counter,", CTD: "a down counter,", RES: "a reset for" };

const COMPARE: Record<string, string> = { GRT: "greater than", GEQ: "greater than or equal to", LES: "less than", LEQ: "less than or equal to", EQU: "equal to", NEQ: "not equal to" };

/** How a line is said, where that differs from how it is written. */
export const spoken = (text: string) =>
  text
    .replace(/\b(XIC|XIO|OTE|OTL|OTU|ONS|TON|TOF|CTU|CTD|RES)\(([^,)]+)[^)]*\)/g, (_, op: string, tag: string) => `${INSTRUCTIONS[op]} ${tag}`)
    .replace(/\b(GRT|GEQ|LES|LEQ|EQU|NEQ)\(([^,)]+),\s*([^)]+)\)/g, (_, op: string, x: string, y: string) => `the compare, ${x} ${COMPARE[op]} ${y},`)
    .replace(/%?\b([IQM])(\d)\.(\d)\b/g, (_, k: string, a: string, b: string) => `${k} ${DIGIT[+a]} point ${DIGIT[+b]}`)
    .replace(/\b([A-Za-z]\w*)\.(DN|ACC|PRE)\b/g, (_, t: string, f: string) => `${t} ${{ DN: "done", ACC: "accumulated", PRE: "preset" }[f]}`)
    .replace(/\b61131\b/g, "6 1 1 3 1")
    .replace(/(\d)\s*%/g, "$1 percent")
    .replace(/(\d)\s*V\b/g, "$1 volts")
    .replace(/(\d)\s*mA\b/g, "$1 milliamps")
    .replace(/(\d)\s*A\b/g, "$1 amps")
    .replace(/(\d)\s*ms\b/g, "$1 milliseconds")
    .replace(/(\d)\s*s\b/g, "$1 seconds")
    .replace(/(\d)\s*Hz\b/g, "$1 hertz")
    .replace(/(\d)\s*kW\b/g, "$1 kilowatts")
    .replace(/\b1 (percent|volt|milliamp|amp|millisecond|second|kilowatt)s\b/g, "1 $1")
    .replace(/\bMOV\(([^,)]+),\s*([^)]+)\)/g, "a move of $1 into $2")
    .replace(/\[(\d+)\.\.(\d+)\]/g, " $1 to $2")
    .replace(/\[(\w+)\]/g, " $1")
    .replace(/\s*:=\s*/g, " set to ")
    .replace(/\s+=\s+/g, " is ")
    .replace(/\s*×/g, " times")
    .replace(/_/g, " ")
    .replace(/\bPB\b/g, "push button");
