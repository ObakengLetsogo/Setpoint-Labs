"use client";

import { useEffect } from "react";
import type { RigId } from "@/data/curriculum";
import { remarksFor } from "@/data/remarks";
import type { Mission, Remark } from "@/data/types";
import { partLine } from "@/data/voice";
import { hushRemarks, remark, setMuted, useLine } from "@/lib/client/narrator";
import { chooseRemark, eventsBetween } from "@/lib/coach";
import { rigFor } from "@/rigs";
import { useSim } from "@/store/sim";

/** Scans to wait before judging what a press did. */
const SETTLE = 2;
/** A repeated mistake is pointed out again, but not on every press. */
const AGAIN_MS = 9000;
const STUCK_MS = 50_000;

/** Watches the learner work and explains what happens, as a teacher at the bench would. Draws the subtitle. */
export function Coach({ mission, remarks: own, rigId }: { mission?: Mission; remarks?: Remark[]; rigId?: RigId }) {
  const voice = useSim((s) => s.settings.voice);
  const line = useLine();
  useEffect(() => setMuted(!voice), [voice]);

  useEffect(() => {
    const remarks = remarksFor(rigId, own);
    const seen = new Set<Remark>();
    const lastSaid = new Map<Remark, number>();
    let waiting: { event: string; from: number; at: number }[] = [];
    let lastMove = Date.now();
    let offered = -1;

    const judge = (event: string, objectives: number) => {
      const s = useSim.getState();
      // Finishing an objective already explains what just happened.
      if ((s.missions[s.lessonId] ?? 0) !== objectives) return;
      const rig = rigFor(s.rigId);
      const r = chooseRemark(remarks, event, seen, s.memory, rig.readInputs(s.physical, s.faults, s.rigOptions), s.running);
      if (!r || Date.now() - (lastSaid.get(r) ?? 0) < AGAIN_MS) return;
      if (!remark({ text: r.say, kind: "remark", show: r.show })) return;
      seen.add(r);
      lastSaid.set(r, Date.now());
    };

    const off = useSim.subscribe((s, before) => {
      if (s.lessonId !== before.lessonId) return;
      if (s.physical !== before.physical || s.faults !== before.faults || s.running !== before.running) {
        const at = s.missions[s.lessonId] ?? 0;
        for (const event of eventsBetween(rigFor(s.rigId), before, s)) {
          lastMove = Date.now();
          if (s.running) waiting.push({ event, from: s.scanCount, at });
          else judge(event, at);
        }
      }
      if (s.sources !== before.sources) lastMove = Date.now();
      if (waiting.length && s.scanCount !== before.scanCount) {
        const ripe = waiting.filter((w) => s.scanCount >= w.from + SETTLE);
        waiting = waiting.filter((w) => !ripe.includes(w));
        ripe.forEach((w) => judge(w.event, w.at));
      }
      if (s.selected && s.selected !== before.selected) {
        const rig = rigFor(s.rigId);
        const part = rig.parts.find((p) => p.id === s.selected);
        // Buttons are pressed by clicking them, so what they do is explained instead of what they are.
        const works = rig.controls.some((c) => c.part === s.selected && (c.kind === "hold" || c.kind === "toggle"));
        if (part && !works) remark({ text: partLine(part), kind: "part" });
      }
    });

    const clock = setInterval(() => {
      const s = useSim.getState();
      const at = s.missions[s.lessonId] ?? 0;
      if (document.hidden || (mission ? at >= mission.objectives.length : s.completed[s.lessonId]) || offered === at || Date.now() - lastMove < STUCK_MS) return;
      offered = at;
      seen.delete(remarks.find((r) => r.on === "stuck")!);
      judge("stuck", at);
    }, 2000);

    return () => {
      off();
      clearInterval(clock);
      hushRemarks();
    };
  }, [mission, own, rigId]);

  if (line?.kind !== "remark") return null;
  return (
    <p key={line.text} role="status" className="animate-fade-up pointer-events-none absolute inset-x-3 bottom-3 z-20 mx-auto w-fit max-w-[min(560px,calc(100%-24px))] rounded-lg bg-[#10181cd9] px-4 py-2.5 text-center text-[16.5px] leading-[1.4] text-white sm:bottom-4">
      {line.text}
    </p>
  );
}
