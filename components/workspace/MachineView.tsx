"use client";

import dynamic from "next/dynamic";
import { useEffect, useRef } from "react";
import { useShallow } from "zustand/react/shallow";
import { markerScreen } from "@/components/stage/annotationBus";
import { IconCrosshair, IconRotateLeft, IconRotateRight, IconZoomIn, IconZoomOut } from "@/components/ui/icons";
import { roomOf, roomStyle } from "@/data/rooms";
import type { Annotation } from "@/rigs/types";
import { useRig, useSim } from "@/store/sim";

const Scene = dynamic(() => import("@/components/stage/Scene"), { ssr: false });

const TONE = { run: "bg-live", warn: "bg-[#f59f00]", fault: "bg-[#e03131]", idle: "bg-[#8b979b]" } as const;

/** A name tag that follows its part. It stays a dot until the part is live, pointed at or picked. */
function PartTag({ a }: { a: Annotation }) {
  const rig = useRig();
  const ref = useRef<HTMLButtonElement>(null);
  const live = useSim(useShallow((s) => (a.part === "plc" ? { text: null, ring: null } : rig.live(a.part, s.physical, s.memory, s.running))));
  const open = useSim((s) => s.hovered === a.part || s.selected === a.part);
  useEffect(() => {
    let raf = 0;
    const loop = () => {
      raf = requestAnimationFrame(loop);
      const p = markerScreen[a.n];
      const el = ref.current;
      if (!p || !el) return;
      el.style.transform = `translate(${p.x}px, ${p.y}px) translate(-50%, -100%)`;
      el.style.opacity = p.visible ? "1" : "0";
    };
    loop();
    return () => cancelAnimationFrame(raf);
  }, [a.n]);
  const wide = open || Boolean(live.text);
  return (
    <button
      ref={ref}
      type="button"
      aria-label={a.title}
      onPointerEnter={() => useSim.getState().hover(a.part)}
      onPointerLeave={() => useSim.getState().hover(null)}
      onClick={() => useSim.getState().focusPart(a.part)}
      style={{ opacity: 0 }}
      className={`absolute left-0 top-0 flex items-center gap-1.5 whitespace-nowrap rounded-full text-[12.5px] font-medium ${wide ? "bg-anthracite/90 py-1 pl-2 pr-2.5 text-white shadow-lg" : "h-6 w-6 justify-center"} ${open ? "z-10" : ""}`}
    >
      <span className={`rounded-full ${live.ring ? TONE[live.ring] : "bg-white"} ${wide ? "h-2 w-2" : "h-2.5 w-2.5 shadow-[0_0_0_3px_rgba(41,49,51,0.55)]"}`} />
      {open && a.title}
      {live.text && <span className={open ? "text-[#c5cdcf]" : ""}>{live.text}</span>}
    </button>
  );
}

/** The machine, filling its pane. */
export function MachineView() {
  const rig = useRig();
  const selected = useSim((s) => s.selected);
  const part = rig.parts.find((p) => p.id === selected);
  const { rotate, zoomBy, resetView, select } = useSim.getState();
  const btn = "h-9 w-9 items-center justify-center text-[#30393d] hover:bg-white";
  return (
    <div className="room relative min-h-0 flex-1 overflow-hidden" style={roomStyle(roomOf(rig.id))}>
      <Scene framing="full" />
      <div className="pointer-events-none absolute inset-0 [&>button]:pointer-events-auto">
        {rig.annotations.map((a) => (
          <PartTag key={`${rig.id}${a.n}`} a={a} />
        ))}
      </div>
      {part && (
        <div className="absolute left-3 top-3 w-[270px] rounded-lg bg-[#fbfcfc]/95 p-3.5 shadow-[0_18px_40px_-18px_rgba(20,28,32,0.6)] backdrop-blur">
          <div className="flex items-start justify-between gap-2">
            <p className="text-[16px] font-semibold leading-tight text-ink">{part.name}</p>
            <button type="button" aria-label="Close" onClick={() => { select(null); resetView(); }} className="-mr-1 -mt-1 h-7 w-7 rounded-md text-[18px] leading-none text-[#5d666b] hover:bg-[#eceff0]">×</button>
          </div>
          <p className="mt-1.5 text-[14px] leading-[1.45] text-[#3b454a]">{part.description}</p>
        </div>
      )}
      <div className="absolute bottom-3 right-3 flex overflow-hidden rounded-lg border border-black/10 bg-[#f4f6f6]/90 backdrop-blur">
        <button type="button" aria-label="Turn left" onClick={() => rotate(-1)} className={`${btn} max-sm:hidden flex`}><IconRotateLeft size={16} /></button>
        <button type="button" aria-label="Turn right" onClick={() => rotate(1)} className={`${btn} max-sm:hidden flex`}><IconRotateRight size={16} /></button>
        <button type="button" aria-label="Zoom out" onClick={() => zoomBy(0.8)} className={`${btn} max-sm:hidden flex`}><IconZoomOut size={16} /></button>
        <button type="button" aria-label="Zoom in" onClick={() => zoomBy(1.25)} className={`${btn} max-sm:hidden flex`}><IconZoomIn size={16} /></button>
        <button type="button" aria-label="See the whole machine" onClick={() => { select(null); resetView(); }} className={`${btn} flex`}><IconCrosshair size={16} /></button>
      </div>
    </div>
  );
}
