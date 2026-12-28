import { describe, expect, it } from "vitest";
import { insertBranch } from "@/engine/edit";
import { parseProgram } from "@/engine/ladder";
import { scan, type Memory } from "@/engine/scan";
import { lessons } from "@/data/lessons";
import { rigFor } from "@/rigs";
import { chooseRemark, eventsBetween } from "@/lib/coach";
import { LESSON_REMARKS } from "./lesson-remarks";
import { remarksFor } from "./remarks";
import type { Mission, Remark } from "./types";

type Act = Record<string, boolean>;

/** Plays physical actions against a program and counts the objectives that pass, as the store does. */
function play(mission: Mission, rigId: Parameters<typeof rigFor>[0], source: string, acts: Act[], from = 0) {
  const rig = rigFor(rigId);
  const program = parseProgram(source);
  let memory: Memory = {};
  let p = { ...rig.initial };
  let at = from;
  let step = 0;
  for (const act of acts) {
    p = { ...p, ...act };
    for (let k = 0; k < 4; k++) {
      const inputs = rig.readInputs(p, {}, {});
      memory = scan(program, { ...memory, ...inputs }, 100).memory;
      p = rig.step(p, {}, memory, 100);
      const o = mission.objectives[at];
      if (o?.when[step](memory, inputs, {}) && ++step >= o.when.length) {
        step = 0;
        at++;
      }
    }
  }
  return at;
}

const hold = (key: string): Act[] => [{ [key]: true }, { [key]: false }];

describe("missions", () => {
  const withMission = lessons.filter((l) => l.mission);

  it("start from a program that parses and use only their arguments in checks", () => {
    expect(withMission.length).toBeGreaterThan(0);
    for (const l of withMission) {
      expect(() => parseProgram(l.mission!.start.join("\n"))).not.toThrow();
      for (const o of l.mission!.objectives) {
        expect(o.hints.length).toBeGreaterThan(0);
        for (const w of o.when) expect(() => new Function(`"use strict"; return (${w.toString()});`)()({}, {}, {})).not.toThrow();
      }
    }
  });

  it("seal-in: the given program shows the problem but cannot finish the job", () => {
    const l = lessons.find((x) => x.id === "foundations-2")!;
    const start = l.mission!.start.join("\n");
    const all = [...hold("startPressed"), ...hold("startPressed"), ...hold("stopPressed"), { startPressed: true, stopPressed: true }, { startPressed: false, stopPressed: false }];
    expect(play(l.mission!, l.rig, start, all)).toBe(1);

    const fixed = insertBranch(start, 0, [0], { op: "XIC", tag: "Motor_Run" });
    expect(play(l.mission!, l.rig, fixed, all, 1)).toBe(4);

    // A branch around Stop as well runs, but can never be stopped, so objective 3 holds the learner there.
    const wrong = insertBranch(start, 0, [], { op: "XIC", tag: "Motor_Run" });
    expect(play(l.mission!, l.rig, wrong, all, 1)).toBe(2);

    // The model answer in the lesson passes too.
    expect(play(l.mission!, l.rig, l.code.join("\n"), all, 1)).toBe(4);
  });

  it("the teacher says the right thing for what the learner did", () => {
    const l = lessons.find((x) => x.id === "foundations-2")!;
    const rig = rigFor(l.rig);
    /** What is said for each change, two scans after it, as the lesson screen does. */
    const listen = (source: string, acts: Act[], running = true) => {
      const program = parseProgram(source);
      const seen = new Set<Remark>();
      const said: string[] = [];
      let memory: Memory = {};
      let p = { ...rig.initial };
      for (const act of acts) {
        const before = p;
        p = { ...p, ...act };
        const events = eventsBetween(rig, { physical: before, faults: {}, running }, { physical: p, faults: {}, running });
        const inputs = rig.readInputs(p, {}, {});
        for (let k = 0; running && k < 2; k++) memory = scan(program, { ...memory, ...inputs }, 100).memory;
        for (const e of events) {
          const r = chooseRemark(remarksFor(l.rig, LESSON_REMARKS[l.id]), e, seen, memory, inputs, running);
          if (r) seen.add(r);
          said.push(r ? r.say.slice(0, 34) : "");
        }
      }
      return said;
    };
    const start = l.mission!.start.join("\n");
    const fixed = insertBranch(start, 0, [0], { op: "XIC", tag: "Motor_Run" });
    const wide = insertBranch(start, 0, [], { op: "XIC", tag: "Motor_Run" });

    expect(listen(start, hold("startPressed"), false)[0]).toBe("The PLC is on Stop, so it ignores ");
    // The second time, the same press is not explained again.
    expect(listen(start, [...hold("startPressed"), ...hold("startPressed")])).toEqual(["Start closes. Power passes Stop an", "Start opens. Nothing else is holdi", "", ""]);
    expect(listen(fixed, [...hold("startPressed"), ...hold("stopPressed")])).toEqual(["Start closes. Power passes Stop an", "Start is open again, but the motor", "Stop opens the rung. The coil lose", "Stop is closed again, but the moto"]);
    expect(listen(wide, [...hold("startPressed"), { stopPressed: true }])[2]).toBe("Stop is pressed, but the motor is ");
    expect(listen(fixed, [{ stopPressed: true }, { startPressed: true }])[1]).toBe("Stop is held, so its contact is op");
    expect(listen(fixed, [{ estopPressed: true }, { startPressed: true }])).toEqual(["The emergency stop cuts the wire t", "The emergency stop is still presse"]);
  });
});
