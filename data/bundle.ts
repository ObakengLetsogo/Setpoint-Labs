// A lesson as the browser receives it. Checkpoint steps travel as function source and are rebuilt
// on arrival; each one only reads its arguments, which a test checks.

import type { Memory } from "@/engine/scan";
import type { RigOptions } from "@/rigs/types";
import type { QuizQuestion } from "./quizzes/types";
import type { LessonTeach } from "./teach";
import type { Difficulty, Mission, Objective, Remark } from "./types";
import type { LessonVideo } from "./videos";

export type CheckpointStep = (memory: Memory, inputs: Memory, faults: Record<string, boolean>) => boolean;

export interface LessonBundle {
  id: string;
  difficulty: Difficulty;
  summary: string;
  code: string[];
  st?: string[];
  /** Written only in structured text: there is no ladder version. */
  stOnly?: boolean;
  rigOptions?: RigOptions;
  checkpoint?: { steps: CheckpointStep[]; message: string };
  mission?: Mission;
  /** What the teacher says about this program. */
  remarks: Remark[];
  teach: LessonTeach;
  quiz: QuizQuestion[];
  /** The video lecture, with short lived signed URLs, once one is uploaded and published. */
  video?: LessonVideo;
}

type WireMission = Omit<Mission, "objectives"> & { objectives: (Omit<Objective, "when"> & { when: string[] })[] };
type WireRemark = Omit<Remark, "when"> & { when?: string };
export type WireBundle = Omit<LessonBundle, "checkpoint" | "mission" | "remarks"> & { checkpoint?: { steps: string[]; message: string }; mission?: WireMission; remarks: WireRemark[] };

const toFunction = (src: string): unknown => new Function(`"use strict"; return (${src});`)();
const toStep = (src: string) => toFunction(src) as CheckpointStep;

/** Turns checkpoint step source back into functions. */
export function revive(w: WireBundle): LessonBundle {
  return {
    ...w,
    checkpoint: w.checkpoint ? { steps: w.checkpoint.steps.map(toStep), message: w.checkpoint.message } : undefined,
    mission: w.mission ? { ...w.mission, objectives: w.mission.objectives.map((o) => ({ ...o, when: o.when.map(toStep) })) } : undefined,
    remarks: w.remarks.map((r) => ({ ...r, when: r.when === undefined ? undefined : (toFunction(r.when) as Remark["when"]) })),
  };
}
