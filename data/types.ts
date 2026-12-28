export type Difficulty = "beginner" | "intermediate" | "advanced";

export type LessonIcon =
  | "contacts"
  | "seal"
  | "overload"
  | "interlock"
  | "reverse"
  | "timer"
  | "stardelta"
  | "counter"
  | "compare"
  | "edge"
  | "tank"
  | "conveyor"
  | "latch"
  | "lamp"
  | "safety"
  | "estop"
  | "jog"
  | "sequence"
  | "fault";

export interface TrackSummary {
  id: string;
  name: string;
  totalLessons: number;
}

export interface IoPoint {
  address: string;
  tagName: string;
  color: string;
  connectsTo: string;
  description: string;
}

export interface ExampleStep {
  line: number;
  text: string;
}

export interface SpecItem {
  label: string;
  value: string;
}

type Mem = Record<string, boolean | number>;

/**
 * Auto marking checks what the rig did, not how the program was written. Each step must pass
 * on some scan, in order; the lesson is done when the last one passes.
 */
export interface Checkpoint {
  steps: ((memory: Mem, inputs: Mem, faults: Record<string, boolean>) => boolean)[];
  message: string;
}

/**
 * One thing the learner has to make the machine do. Each `when` step must be true on some scan, in
 * order; steps only read their arguments, because they travel to the browser as source.
 */
export interface Objective {
  title: string;
  /** What to do and what to look for, in one or two sentences. */
  text: string;
  /** From a nudge to nearly the answer. The learner opens them one at a time. */
  hints: string[];
  when: ((memory: Mem, inputs: Mem, faults: Record<string, boolean>) => boolean)[];
  /** Said when it is done: what the learner just proved. */
  done: string;
}

/**
 * Something the teacher says when the learner does something. The first one that fits the moment is
 * said, once, so the voice explains what is new and then stays out of the way.
 */
export interface Remark {
  /** What happened: "press:start", "press:*", "release:start", "switch:estop", "run", "stop", "fault:jam", "trip", "stuck". */
  on: string;
  /** Judged two scans later, when the program has had time to react. Reads only its arguments. */
  when?: (memory: Mem, inputs: Mem, running: boolean) => boolean;
  say: string;
  /** Tags to light up on the ladder while it is being said. */
  show?: string[];
  /** Worth repeating: a mistake that is still there. */
  again?: boolean;
}

/** A lesson as a job to do: a machine with a problem, and a program that needs work. */
export interface Mission {
  /** The job card: who is complaining, and about what. */
  job: string;
  start: string[];
  objectives: Objective[];
  remarks: Remark[];
}

/** What a lesson author writes. Title, icon, track, number and rig come from data/curriculum.ts. */
export interface LessonContent {
  difficulty: Difficulty;
  /** Wiring changes the lesson makes on its rig. */
  rigOptions?: import("@/rigs/types").RigOptions;
  checkpoint?: Checkpoint;
  mission?: Mission;
  summary: string;
  facts: { icon: "press" | "watch" | "bolt" | "shield" | "info"; text: string }[];
  io: IoPoint[];
  steps: ExampleStep[];
  code: string[];
  /** A hand written structured text version. The lesson then opens in structured text. */
  st?: string[];
  /** Written for structured text only (arrays, loops): there is no ladder version to compare. */
  stOnly?: boolean;
  specs: SpecItem[];
}

export interface Lesson {
  id: string;
  trackId: string;
  chapterId: string;
  /** 1 based position within the track. */
  number: number;
  /** Track code plus number, e.g. F4. */
  chip: string;
  rig: import("./curriculum").RigId;
  title: string;
  icon: LessonIcon;
  difficulty: Difficulty;
  completed: boolean;
  locked?: boolean;
  rigOptions?: import("@/rigs/types").RigOptions;
  checkpoint?: Checkpoint;
  mission?: Mission;
  summary: string;
  facts: { icon: "press" | "watch" | "bolt" | "shield" | "info"; text: string }[];
  io: IoPoint[];
  steps: ExampleStep[];
  code: string[];
  st?: string[];
  stOnly?: boolean;
  specs: SpecItem[];
}
