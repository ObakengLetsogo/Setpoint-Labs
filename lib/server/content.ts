import "server-only";
import { LESSON_REMARKS } from "@/data/lesson-remarks";
import { lessons } from "@/data/lessons";
import { TEACH } from "@/data/teach";
import { quizFor } from "@/data/quizzes";
import type { WireBundle } from "@/data/bundle";

/** A lesson ready to send as JSON. The caller checks access first. */
export function wireBundle(id: string): WireBundle | null {
  const l = lessons.find((x) => x.id === id);
  const teach = TEACH[id];
  if (!l || l.locked || !teach) return null;
  return {
    id,
    difficulty: l.difficulty,
    summary: l.summary,
    code: l.code,
    st: l.st,
    stOnly: l.stOnly,
    rigOptions: l.rigOptions,
    checkpoint: l.checkpoint ? { steps: l.checkpoint.steps.map((f) => f.toString()), message: l.checkpoint.message } : undefined,
    mission: l.mission ? { ...l.mission, objectives: l.mission.objectives.map((o) => ({ ...o, when: o.when.map((f) => f.toString()) })) } : undefined,
    remarks: (LESSON_REMARKS[l.id] ?? []).map((r) => ({ ...r, when: r.when?.toString() })),
    teach,
    quiz: quizFor(id),
  };
}
