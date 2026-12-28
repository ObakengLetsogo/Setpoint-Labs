// Turns what the learner does to the machine into moments the teacher can remark on.

import type { Remark } from "@/data/types";
import type { Memory } from "@/engine/scan";
import type { FaultState, PhysicalState, RigDef } from "@/rigs/types";

interface Moment {
  physical: PhysicalState;
  faults: FaultState;
  running: boolean;
}

/** What changed between two moments, as the names remarks listen for. */
export function eventsBetween(rig: Pick<RigDef, "controls">, before: Moment, after: Moment): string[] {
  const out: string[] = [];
  for (const c of rig.controls) {
    if (c.kind !== "hold" && c.kind !== "toggle") continue;
    const was = Boolean(before.physical[c.key]);
    const is = Boolean(after.physical[c.key]);
    // Buttons are pressed; switches, doors and emergency stops are left in a position.
    const [down, up] = c.kind === "hold" ? ["press", "release"] : ["switch", "unswitch"];
    if (was !== is) out.push(`${is ? down : up}:${c.part}`);
  }
  if (!before.physical.overloadTripped && after.physical.overloadTripped) out.push("trip");
  for (const [k, on] of Object.entries(after.faults)) if (on && !before.faults[k]) out.push(`fault:${k}`);
  if (before.running !== after.running) out.push(after.running ? "run" : "stop");
  return out;
}

/** The first remark that fits, unless it has been said already and is not worth saying again. */
export function chooseRemark(remarks: Remark[], event: string, seen: ReadonlySet<Remark>, memory: Memory, inputs: Memory, running: boolean): Remark | null {
  const hit = remarks.find((r) => (r.on === event || (r.on === "press:*" && event.startsWith("press:"))) && (!r.when || r.when(memory, inputs, running)));
  return hit && (hit.again || !seen.has(hit)) ? hit : null;
}
