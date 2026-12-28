import { describe, expect, it } from "vitest";
import { parseProgram } from "@/engine/ladder";
import { scan, type Memory } from "@/engine/scan";
import { chooseRemark, eventsBetween } from "@/lib/coach";
import { rigFor } from "@/rigs";
import type { PhysicalState } from "@/rigs/types";
import { levelOfLesson } from "./access";
import { LESSON_REMARKS } from "./lesson-remarks";
import { lessons } from "./lessons";
import { remarksFor } from "./remarks";
import type { Remark } from "./types";

type Act = Record<string, boolean | number>;
const both = (a: string, b: string): Act[] => [{ [a]: true }, { [b]: true }, { [a]: false }, { [b]: false }];
const tap = (k: string): Act[] => [{ [k]: true }, { [k]: false }];
const [START, STOP, AUX] = ["startPressed", "stopPressed", "auxPressed"];
const WAIT: Act = { wait: 60 };
/** Everything a curious learner tries. */
const PLAY: Act[] = [...tap(START), ...tap(STOP), ...tap(AUX), ...tap(STOP), ...both(START, STOP), ...both(STOP, START), ...both(STOP, AUX), ...tap("estopPressed"), { estopPressed: true }, ...tap(START), { estopPressed: false }, ...tap(STOP), ...tap(START), { overloadTripped: true }, ...tap(START), { overloadTripped: false }, ...tap(STOP),
  // Starts far enough apart for warnings to finish, then again while running.
  ...tap(AUX), ...tap(START), WAIT, ...tap(START), ...tap(AUX), { estopPressed: true }, ...tap(AUX), { estopPressed: false }, ...tap(START), ...tap(AUX), ...tap(START), { overloadTripped: true }, ...tap(AUX), ...tap(AUX), { overloadTripped: false }, ...tap(AUX),
  ...tap(STOP), ...tap(AUX), ...tap(AUX), ...tap(AUX), ...tap(AUX), ...both(START, AUX), ...both(AUX, START),
  // The screen, the tank level and the air supply.
  ...tap("hmiAck"), ...tap("hmiStart"), ...tap("hmiStop"), { level: 0.95 }, WAIT, ...tap("hmiAck"), { air: false }, ...tap(START), { air: true }, ...tap(START), ...tap(STOP),
];

describe("what the teacher says about each lesson's program", () => {
  it("covers every Foundation lesson", () => {
    expect(lessons.filter((l) => levelOfLesson(l.id) === "F" && !LESSON_REMARKS[l.id]).map((l) => l.id)).toEqual([]);
  });

  for (const [id, own] of Object.entries(LESSON_REMARKS)) {
    it(`${id}: every remark can happen, and lights up tags that are in the program`, () => {
      const l = lessons.find((x) => x.id === id)!;
      const rig = rigFor(l.rig);
      const heard = new Set<Remark>();
      // The program as given, and, for a job, the finished one as well.
      for (const lines of [l.code, ...(l.mission ? [l.mission.start] : [])]) {
        const program = parseProgram(lines.join("\n"));
        let memory: Memory = {};
        let p: PhysicalState = { ...rig.initial };
        for (const act of PLAY) {
          const before = p;
          p = { ...p, ...act };
          const inputs = rig.readInputs(p, {}, l.rigOptions ?? {});
          for (let k = 0; k < Number(act.wait ?? 2); k++) memory = scan(program, { ...memory, ...inputs }, 100).memory;
          for (const e of eventsBetween(rig, { physical: before, faults: {}, running: true }, { physical: p, faults: {}, running: true })) {
            const r = chooseRemark(remarksFor(l.rig, own), e, new Set(), memory, inputs, true);
            if (r) heard.add(r);
          }
        }
      }
      const byFault = (r: Remark) => r.on.startsWith("fault:") || r.on === "run" || r.on === "stop";
      // A press nothing explains, or a branch drawn wrongly, is tested with the job itself.
      const wrongProgram = (r: Remark) => id === "foundations-2" && r.again;
      expect(own.filter((r) => !heard.has(r) && !byFault(r) && !wrongProgram(r)).map((r) => `${r.on}: ${r.say}`)).toEqual([]);
      const source = [...l.code, ...(l.mission?.start ?? [])].join("\n");
      expect(own.flatMap((r) => r.show ?? []).filter((t) => !source.includes(t))).toEqual([]);
    });
  }
});
