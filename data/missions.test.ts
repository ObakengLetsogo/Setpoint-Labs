import { describe, expect, it } from "vitest";
import { insertBranch } from "@/engine/edit";
import { parseProgram } from "@/engine/ladder";
import { scan, type Memory } from "@/engine/scan";
import { lessons } from "@/data/lessons";
import { rigFor } from "@/rigs";
import type { Mission } from "./types";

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
});
