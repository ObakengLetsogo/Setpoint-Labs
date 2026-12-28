"use client";

import { useEffect, useMemo, useState } from "react";
import type { Control } from "@/rigs/types";
import { useRig, useSim } from "@/store/sim";

type Hold = Extract<Control, { kind: "hold" }>;

const name = "max-w-[96px] truncate text-[12.5px] font-medium leading-tight text-[#30393d]";

function HoldButton({ control, label, n }: { control: Hold; label: string; n: number }) {
  const down = useSim((s) => Boolean(s.physical[control.key]));
  const pinned = useSim((s) => Boolean(s.pinned[control.part]));
  const { press, togglePin } = useSim.getState();
  return (
    <div className="flex shrink-0 flex-col items-center gap-1.5">
      <button
        type="button"
        aria-label={`Hold ${label}`}
        aria-pressed={down}
        data-down={down}
        style={{ "--cap": control.tone } as React.CSSProperties}
        className="op-cap h-10 w-10 touch-none select-none"
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          press(control.part, true);
        }}
        onPointerUp={() => press(control.part, false)}
        onPointerCancel={() => press(control.part, false)}
        onKeyDown={(e) => (e.key === " " || e.key === "Enter") && !e.repeat && (e.preventDefault(), press(control.part, true))}
        onKeyUp={(e) => (e.key === " " || e.key === "Enter") && press(control.part, false)}
        onContextMenu={(e) => e.preventDefault()}
      />
      <span className="flex items-center gap-1">
        <span className={name} title={n <= 9 ? `Key ${n}` : undefined}>{label}</span>
        <button type="button" onClick={() => togglePin(control.part)} aria-pressed={pinned} aria-label={`Keep ${label} held`} title="Keep it held down" className={`flex h-5 w-5 items-center justify-center rounded ${pinned ? "bg-ink text-white" : "text-[#6d777b] hover:bg-black/10"}`}>
          <svg viewBox="0 0 12 12" width={11} height={11} aria-hidden="true"><path d="M4 1h4l-.5 4L9.5 7h-7l2-2zM6 7v4" fill="none" stroke="currentColor" strokeWidth={1.4} strokeLinejoin="round" strokeLinecap="round" /></svg>
        </button>
      </span>
    </div>
  );
}

function ToggleControl({ control, label }: { control: Extract<Control, { kind: "toggle" }>; label: string }) {
  const on = useSim((s) => Boolean(s.physical[control.key]));
  return (
    <button type="button" aria-pressed={on} onClick={() => useSim.getState().act(control)} className="flex shrink-0 flex-col items-center gap-1.5">
      <span className={`flex h-10 items-center rounded-full border-2 px-1 transition-colors ${on ? "border-ink bg-ink" : "border-[#98a2a5] bg-[#f2f4f4]"}`} style={{ width: 62 }}>
        <span className={`h-7 w-7 rounded-full shadow transition-transform ${on ? "translate-x-[22px] bg-white" : "bg-[#7d8a8f]"}`} />
      </span>
      <span className={name}>{label}: {(on ? control.on : control.off).toLowerCase()}</span>
    </button>
  );
}

function SliderControl({ control, label }: { control: Extract<Control, { kind: "slider" }>; label: string }) {
  const value = useSim((s) => Number(s.physical[control.key] ?? 0));
  return (
    <label className="flex w-[132px] shrink-0 flex-col gap-1.5">
      <span className="flex justify-between gap-2 text-[12.5px] font-medium text-[#30393d]">
        <span className="truncate">{label}</span>
        <span className="tabular-nums">{Math.round(value * 10) / 10} {control.unit}</span>
      </span>
      <input type="range" min={control.min} max={control.max} step={control.step} value={value} onChange={(e) => useSim.getState().act(control, Number(e.target.value))} className="h-7 accent-ink" />
    </label>
  );
}

/** The operator's side of the machine: real buttons to press, live readings, and faults to inject. */
export function OperatorPanel() {
  const rig = useRig();
  const faults = useSim((s) => s.faults);
  const [open, setOpen] = useState(false);
  const partName = (id: string) => rig.parts.find((p) => p.id === id)?.name ?? id;
  const holds = useMemo(() => rig.controls.filter((c): c is Hold => c.kind === "hold"), [rig]);
  const active = rig.faults.filter((f) => faults[f.key]).length;

  // Number keys press the buttons in order, so two can be held at once.
  useEffect(() => {
    const key = (down: boolean) => (e: KeyboardEvent) => {
      if (e.repeat || e.metaKey || e.ctrlKey || e.altKey || (e.target instanceof HTMLElement && e.target.closest("input, textarea, select"))) return;
      const c = holds[Number(e.key) - 1];
      if (c) useSim.getState().press(c.part, down);
    };
    const d = key(true);
    const u = key(false);
    window.addEventListener("keydown", d);
    window.addEventListener("keyup", u);
    return () => {
      window.removeEventListener("keydown", d);
      window.removeEventListener("keyup", u);
    };
  }, [holds]);

  return (
    <div className="relative flex shrink-0 items-center gap-3 border-t border-[#aab1b1] bg-panel px-4 py-2.5">
      <div className="no-scrollbar flex min-w-0 flex-1 items-center gap-5 overflow-x-auto px-1.5 py-1">
        {rig.controls.map((c, i) => {
          const part = partName(c.part);
          if (c.kind === "hold") return <HoldButton key={i} control={c} label={part} n={holds.indexOf(c) + 1} />;
          if (c.kind === "toggle") return <ToggleControl key={i} control={c} label={part} />;
          if (c.kind === "slider") return <SliderControl key={i} control={c} label={c.label} />;
          if (c.kind === "action")
            return (
              <button key={i} type="button" onClick={() => useSim.getState().act(c)} className={`h-10 shrink-0 rounded-md border px-3 text-[13px] font-medium ${c.danger ? "border-[#d8a29d] bg-[#fdf1f0] text-[#8c1d18]" : "border-[#98a2a5] bg-[#f2f4f4] text-ink"}`}>
                {c.label} {part.toLowerCase()}
              </button>
            );
          return null;
        })}
      </div>
      {rig.faults.length > 0 && (
        <div className="shrink-0">
          <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className={`h-10 rounded-md border px-3 text-[13.5px] font-medium ${active ? "border-[#b3261e] bg-[#b3261e] text-white" : "border-[#98a2a5] bg-[#f2f4f4] text-ink hover:bg-white"}`}>
            {active ? `${active} fault${active > 1 ? "s" : ""} on` : "Break something"}
          </button>
          {open && (
            <div className="absolute bottom-full right-3 z-20 mb-2 w-[260px] rounded-lg border border-[#bfc6c8] bg-[#fbfcfc] p-2 shadow-[0_18px_50px_-12px_rgba(20,28,32,0.45)]">
              {rig.faults.map((f) => (
                <label key={f.key} className="flex cursor-pointer items-center justify-between gap-3 rounded-md px-2.5 py-2 text-[14px] text-ink hover:bg-[#eceff0]">
                  {f.label}
                  <input type="checkbox" checked={Boolean(faults[f.key])} onChange={(e) => useSim.getState().setFault(f.key, e.target.checked)} className="h-4 w-4 accent-[#b3261e]" />
                </label>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
