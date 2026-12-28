// Every line that needs a recording. Kept apart from voice.ts because it reads all lesson content,
// which must never reach the browser.

import { RIGS } from "@/rigs";
import { LESSON_REMARKS } from "./lesson-remarks";
import { lessons } from "./lessons";
import { TEACH } from "./teach";
import { lessonLines, sharedLines } from "./voice";

export const allLines = () => [
  ...new Set([...sharedLines(Object.values(RIGS)), ...lessons.flatMap((l) => (TEACH[l.id] ? lessonLines({ summaryGoal: TEACH[l.id].goal, steps: TEACH[l.id].steps, mission: l.mission, remarks: LESSON_REMARKS[l.id] }) : []))]),
];
