"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import type { RigId } from "@/data/curriculum";
import { sandboxId } from "@/data/sandbox";
import { useSim } from "@/store/sim";

const Scene = dynamic(() => import("@/components/stage/Scene"), { ssr: false });

/** One machine on a clear background, for the site's pictures and film. ?rig=mineconv&film=1 steps frame by frame. */
export function MachineRender() {
  const [q, setQ] = useState<URLSearchParams | null>(null);
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    useSim.getState().setSetting("reduceMotion", true);
    useSim.getState().setLesson(sandboxId((params.get("rig") ?? "mineconv") as RigId));
    Object.assign(window, { __set: (patch: Record<string, number>) => useSim.getState().setPhysical(patch), __lit: () => useSim.setState((st) => ({ running: true, memory: { ...st.memory, Run_Lamp: true } })) });
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the query string only exists in the browser
    setQ(params);
  }, []);
  return <div className="fixed inset-0">{q && <Scene framing="full" manual={q.has("film")} />}</div>;
}
