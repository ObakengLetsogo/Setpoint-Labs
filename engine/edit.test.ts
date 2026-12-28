import { describe, expect, it } from "vitest";
import { addRung, insertBranch, insertOutput, insertSeries, removeAt, removeRung, unsetCount, updateInput, updateOutput } from "./edit";
import { parseProgram, type LogicNode } from "./ladder";
import { scan } from "./scan";
import { FOUNDATIONS } from "@/data/lessons/foundations";

const HOLD = "// Hold to run\nRUNG 1: XIC(Start_PB) AND XIO(Stop_PB) OTE(Motor_Run) // coil";
const shape = (n: LogicNode | null): unknown => (!n ? null : n.kind === "contact" ? [n.op, n.tag, n.b] : [n.kind, ...n.children.map(shape)]);

describe("ladder edits", () => {
  it("builds the seal-in branch around Start only, and Stop still wins", () => {
    const src = insertBranch(HOLD, 0, [0], { op: "XIC", tag: "Motor_Run" });
    expect(src).toBe("// Hold to run\nRUNG 1: (XIC(Start_PB) OR XIC(Motor_Run)) AND XIO(Stop_PB) OTE(Motor_Run) // coil");
    const p = parseProgram(src);
    let m = scan(p, { Start_PB: true, Stop_PB: false }, 100).memory;
    m = scan(p, { ...m, Start_PB: false }, 100).memory;
    expect(m.Motor_Run).toBe(true);
    m = scan(p, { ...m, Start_PB: true, Stop_PB: true }, 100).memory;
    expect(m.Motor_Run).toBe(false);
  });

  it("inserts in series at any depth and undoes itself when the piece is removed", () => {
    const branched = insertBranch(HOLD, 0, [0], { op: "XIC", tag: "Motor_Run" });
    const inBranch = insertSeries(branched, 0, [0, 1], "before", { op: "XIC", tag: "Overload_OK" });
    expect(inBranch).toContain("(XIC(Start_PB) OR (XIC(Overload_OK) AND XIC(Motor_Run))) AND XIO(Stop_PB)");
    expect(removeAt(removeAt(inBranch, { rung: 0, path: [0, 1, 0] }), { rung: 0, path: [0, 1] })).toBe(HOLD);
  });

  it("keeps every lesson program's meaning when one of its rungs is rewritten", () => {
    for (const lesson of Object.values(FOUNDATIONS)) {
      if (lesson.st) continue;
      const src = lesson.code.join("\n");
      const before = parseProgram(src);
      before.rungs.forEach((r, i) => {
        if (!r.logic) return;
        // An update that changes nothing still rewrites the line from the tree.
        const first = r.logic.kind === "contact" ? [] : r.logic.children[0].kind === "contact" ? [0] : [0, 0];
        const after = parseProgram(updateInput(src, i, first, {}));
        expect(shape(after.rungs[i].logic)).toEqual(shape(r.logic));
        expect(after.rungs[i].outputs.map(({ op, tag, preset, src: s }) => [op, tag, preset, s])).toEqual(r.outputs.map(({ op, tag, preset, src: s }) => [op, tag, preset, s]));
      });
    }
  });

  it("adds and removes rungs, renumbering and leaving comments alone", () => {
    const two = addRung(HOLD);
    expect(two.split("\n")[2]).toBe("RUNG 2: OTE(_)");
    expect(unsetCount(parseProgram(two))).toBe(1);
    const filled = insertOutput(insertSeries(two, 1, [], "before", { op: "XIC", tag: "Motor_Run" }), 1, { op: "OTE", tag: "Run_Lamp" });
    expect(filled.split("\n")[2]).toBe("RUNG 2: XIC(Motor_Run) OTE(Run_Lamp)");
    expect(removeRung(filled, 0)).toBe("// Hold to run\nRUNG 1: XIC(Motor_Run) OTE(Run_Lamp)");
    expect(addRung(filled, 0).split("\n")[2]).toBe("RUNG 2: OTE(_)");
    expect(addRung("")).toBe("RUNG 1: OTE(_)");
  });

  it("gives timers, counters, compares and maths valid starting values", () => {
    let src = addRung("");
    src = insertSeries(src, 0, [], "before", { op: "GRT", tag: "Level" });
    for (const op of ["TON", "CTU", "MOV", "ADD", "PID"] as const) src = insertOutput(src, 0, { op });
    expect(() => parseProgram(src)).not.toThrow();
    src = updateOutput(src, 0, 0, { tag: "T1", preset: 5000 });
    expect(src).toContain("TON(T1, 5000)");
    // Swapping a timer for a coil drops the preset with it.
    expect(updateOutput(src, 0, 0, { op: "OTE" })).toContain("OTE(T1)");
  });

  it("never leaves a rung without an output, and leaves broken text untouched", () => {
    expect(removeAt(HOLD, { rung: 0, output: 0 })).toContain("OTE(_) // coil");
    expect(insertOutput("RUNG 1: XIC(", 0, { op: "OTE" })).toBe("RUNG 1: XIC(");
  });
});
