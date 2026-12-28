"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { addRung, insertBranch, insertOutput, insertSeries, removeAt, removeRung, UNSET, unsetCount } from "@/engine/edit";
import type { LogicNode, Program } from "@/engine/ladder";
import { useLine } from "@/lib/client/narrator";
import { useInputs, useRig, useSim } from "@/store/sim";
import { IconPlus, IconTrash } from "@/components/ui/icons";
import { defOf, INSTRUCTIONS, type Instr } from "./instructions";
import { Inspector } from "./Inspector";
import { dropsFor, RungCanvas, rungWidth, type Drop, type Selection } from "./RungCanvas";

const REACH = 70;
const NONE: string[] = [];

function firstUnset(p: Program | null): Selection | null {
  for (const [r, rung] of (p?.rungs ?? []).entries()) {
    const walk = (n: LogicNode | null, path: number[]): number[] | null => {
      if (!n) return null;
      if (n.kind === "contact") return n.tag === UNSET ? path : null;
      for (const [i, c] of n.children.entries()) {
        const hit = walk(c, [...path, i]);
        if (hit) return hit;
      }
      return null;
    };
    const path = walk(rung.logic, []);
    if (path) return { rung: r, path };
    const output = rung.outputs.findIndex((o) => o.tag === UNSET);
    if (output >= 0) return { rung: r, output };
  }
  return null;
}

/** A coil written by two rungs: the last one wins, which is one of the most common real faults. */
function doubleCoil(p: Program | null) {
  const seen = new Set<string>();
  for (const r of p?.rungs ?? [])
    for (const o of r.outputs) {
      if (o.op !== "OTE" || o.tag === UNSET) continue;
      if (seen.has(o.tag)) return o.tag;
      seen.add(o.tag);
    }
  return null;
}

/** The ladder editor: pick or drag an instruction onto a rung, tap one to set it, watch the power flow. */
export function LadderEditor() {
  const lessonId = useSim((s) => s.lessonId);
  const program = useSim((s) => s.program);
  const error = useSim((s) => s.error);
  const trace = useSim((s) => s.trace);
  const memory = useSim((s) => s.memory);
  const inputs = useInputs();
  const rig = useRig();
  const told = useLine()?.show ?? NONE;
  const values = useMemo(() => ({ ...memory, ...inputs }), [memory, inputs]);

  const scroller = useRef<HTMLDivElement>(null);
  const rows = useRef<Record<number, HTMLDivElement | null>>({});
  const [width, setWidth] = useState(0);
  const [selection, setSelection] = useState<Selection | null>(null);
  const [anchor, setAnchor] = useState<DOMRect | null>(null);
  const [armed, setArmed] = useState<Instr | null>(null);
  const [ghost, setGhost] = useState<{ x: number; y: number } | null>(null);
  const [aim, setAim] = useState<string | null>(null);
  const [history, setHistory] = useState<{ past: string[]; future: string[] }>({ past: [], future: [] });
  const openNext = useRef(false);

  useEffect(() => {
    const el = scroller.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setWidth(el.clientWidth));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const apply = useCallback(
    (change: (src: string) => string) => {
      const before = useSim.getState().sources[lessonId] ?? "";
      const after = change(before);
      if (after === before) return;
      setHistory((h) => ({ past: [...h.past.slice(-99), before], future: [] }));
      useSim.getState().setSource(after);
    },
    [lessonId],
  );
  const travel = useCallback(
    (way: "undo" | "redo") => {
      const from = way === "undo" ? history.past : history.future;
      const next = from.at(-1);
      if (next === undefined) return;
      const now = useSim.getState().sources[lessonId] ?? "";
      setHistory(way === "undo" ? { past: from.slice(0, -1), future: [...history.future, now] } : { past: [...history.past, now], future: from.slice(0, -1) });
      useSim.getState().setSource(next);
      setSelection(null);
    },
    [lessonId, history],
  );

  const inner = Math.max(width - 2, ...(program?.rungs.map(rungWidth) ?? [0]));
  const drops = useMemo(() => (armed && program ? program.rungs.map((r, i) => dropsFor(r, i, armed.slot, inner)) : []), [armed, program, inner]);

  const drop = useCallback(
    (d: Drop | "new rung", instr: Instr) => {
      openNext.current = true;
      apply((src) => {
        const base = d === "new rung" ? addRung(src) : src;
        const rung = d === "new rung" ? base.split("\n").filter((l) => /^\s*RUNG\s/i.test(l)).length - 1 : d.rung;
        if (instr.slot === "output") return insertOutput(base, rung, { op: instr.op });
        if (d === "new rung") return insertSeries(base, rung, [], "before", { op: instr.op });
        return d.kind === "branch" ? insertBranch(base, rung, d.path, { op: instr.op }) : insertSeries(base, rung, d.path, d.side, { op: instr.op });
      });
      setArmed(null);
      setGhost(null);
      setAim(null);
      setSelection(firstUnset(useSim.getState().program));
    },
    [apply],
  );

  // A freshly dropped instruction opens at once, so its tag is the very next thing chosen.
  useEffect(() => {
    if (!openNext.current || !selection) return;
    openNext.current = false;
    const id = requestAnimationFrame(() => {
      const el = rows.current[selection.rung]?.querySelector(".rung-hit.is-selected");
      el?.scrollIntoView({ block: "nearest", inline: "nearest" });
      if (el) setAnchor(el.getBoundingClientRect());
    });
    return () => cancelAnimationFrame(id);
  }, [selection, program]);

  const nearest = (x: number, y: number): Drop | "new rung" | null => {
    let best: Drop | null = null;
    let dist = REACH;
    drops.forEach((list, i) => {
      const box = rows.current[i]?.getBoundingClientRect();
      if (!box) return;
      for (const d of list) {
        const px = x - box.left;
        const cx = d.w ? Math.min(Math.max(px, d.x), d.x + d.w) : d.x;
        const far = Math.hypot(px - cx, y - box.top - d.y);
        if (far < dist) {
          dist = far;
          best = d;
        }
      }
    });
    if (best) return best;
    const tail = document.getElementById("new-rung")?.getBoundingClientRect();
    return tail && x > tail.left && x < tail.right && y > tail.top - 10 && y < tail.bottom + 30 ? "new rung" : null;
  };

  // Press and move to drag; press and release to pick it up, then tap where it goes.
  const grab = (instr: Instr) => (e: React.PointerEvent) => {
    if (e.button !== 0) return;
    const { clientX, clientY } = e;
    const was = armed?.op === instr.op;
    let moved = false;
    const move = (ev: PointerEvent) => {
      if (!moved && Math.hypot(ev.clientX - clientX, ev.clientY - clientY) < 6) return;
      moved = true;
      live.current?.move(ev.clientX, ev.clientY);
    };
    const up = (ev: PointerEvent) => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
      if (moved) live.current?.end(ev.type === "pointerup" ? { x: ev.clientX, y: ev.clientY } : null, instr);
      else setArmed(was ? null : instr);
    };
    setSelection(null);
    setArmed(instr);
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
  };
  // The window listeners outlive a render, so they reach the current drop targets through this ref.
  const live = useRef<{ move: (x: number, y: number) => void; end: (at: { x: number; y: number } | null, instr: Instr) => void } | null>(null);
  useEffect(() => {
    live.current = {
      move: (x, y) => {
        setGhost({ x, y });
        const d = nearest(x, y);
        setAim(d === "new rung" ? d : d?.key ?? null);
      },
      end: (at, instr) => {
        const d = at && nearest(at.x, at.y);
        if (d) drop(d, instr);
        else {
          setArmed(null);
          setGhost(null);
          setAim(null);
        }
      },
    };
  });

  const close = () => {
    setSelection(null);
    setAnchor(null);
  };
  const remove = useCallback(() => {
    if (!selection) return;
    apply((src) => removeAt(src, selection));
    setSelection(null);
    setAnchor(null);
  }, [apply, selection]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const typing = e.target instanceof HTMLElement && e.target.closest("input, textarea, select");
      if (e.key === "Escape") {
        setArmed(null);
        close();
      }
      if (typing) return;
      const mod = e.metaKey || e.ctrlKey;
      if (mod && e.key.toLowerCase() === "z") {
        e.preventDefault();
        travel(e.shiftKey ? "redo" : "undo");
      } else if (mod && e.key.toLowerCase() === "y") {
        e.preventDefault();
        travel("redo");
      } else if ((e.key === "Delete" || e.key === "Backspace") && selection) {
        e.preventDefault();
        remove();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [selection, remove, travel]);

  const addressOf = (tag: string) => rig.tags.find((t) => t.tag === tag)?.address;
  const missing = unsetCount(program);
  const twice = doubleCoil(program);
  const tool = "flex h-8 items-center rounded-md px-2.5 text-[13.5px] font-medium text-ink hover:bg-[#e6eaeb] disabled:opacity-35 disabled:hover:bg-transparent";

  return (
    <div className="flex h-full min-h-0 flex-col bg-white">
      <div className="flex shrink-0 items-stretch border-b border-[#d9dedf] bg-[#f4f6f6]">
        <div className="no-scrollbar flex min-w-0 flex-1 items-stretch overflow-x-auto" role="toolbar" aria-label="Instructions">
          {INSTRUCTIONS.map((g) => (
            <div key={g.group} className="flex shrink-0 items-center gap-0.5 border-r border-[#d9dedf] px-1.5 py-1.5" role="group" aria-label={g.group}>
              {g.items.map((d) => (
                <button
                  key={d.instr.op}
                  type="button"
                  title={`${d.name}: ${d.hint}`}
                  aria-label={d.name}
                  aria-pressed={armed?.op === d.instr.op}
                  onPointerDown={grab(d.instr)}
                  onKeyDown={(e) => {
                    if (e.key !== "Enter" && e.key !== " ") return;
                    e.preventDefault();
                    setArmed(armed?.op === d.instr.op ? null : d.instr);
                  }}
                  className={`flex h-9 touch-none items-center rounded-md px-1.5 transition-colors ${armed?.op === d.instr.op ? "bg-ink text-white" : "cursor-grab text-ink hover:bg-[#e0e5e6]"}`}
                >
                  {d.glyph}
                </button>
              ))}
            </div>
          ))}
        </div>
        <div className="flex shrink-0 items-center border-l border-[#d9dedf] px-1.5">
          <button type="button" className={tool} disabled={!history.past.length} onClick={() => travel("undo")} title="Undo (Ctrl+Z)">Undo</button>
          <button type="button" className={`${tool} hidden sm:flex`} disabled={!history.future.length} onClick={() => travel("redo")} title="Redo (Ctrl+Y)">Redo</button>
        </div>
      </div>

      <div ref={scroller} className="relative min-h-0 flex-1 overflow-auto" onClick={() => setArmed(null)}>
        {!program && error && (
          <p className="m-4 rounded-md bg-[#fdeceb] px-4 py-3 text-[14px] text-[#8c1d18]">{error.message} Fix it in the text view, or start again.</p>
        )}
        {program?.rungs.map((r, i) => (
          <div key={i} className="group border-b border-[#e8ecec]" style={{ width: inner }}>
            <div className="sticky left-0 flex h-7 items-center gap-2 pl-6 pr-3 pt-2" style={{ width: Math.max(0, width - 2) }}>
              <span className="text-[12.5px] font-medium text-[#5d666b]">Rung {r.number}</span>
              <button
                type="button"
                aria-label={`Remove rung ${r.number}`}
                onClick={() => {
                  close();
                  apply((src) => removeRung(src, i));
                }}
                className="ml-auto flex h-7 w-7 items-center justify-center rounded-md text-[#5d666b] opacity-0 hover:bg-[#fbe9e7] hover:text-[#b3261e] focus-visible:opacity-100 group-hover:opacity-100"
              >
                <IconTrash size={14} />
              </button>
            </div>
            <div ref={(el) => { rows.current[i] = el; }}>
              {width > 0 && (
                <RungCanvas
                  rung={r}
                  index={i}
                  width={inner}
                  trace={trace[i]}
                  memory={values}
                  selection={selection}
                  drops={drops[i] ?? []}
                  aim={aim}
                  told={told}
                  addressOf={addressOf}
                  onSelect={(s, el) => {
                    if (armed) return;
                    setSelection(s);
                    setAnchor(el.getBoundingClientRect());
                  }}
                  onDropClick={(d) => armed && drop(d, armed)}
                />
              )}
            </div>
          </div>
        ))}
        {(program || !error) && (
          <button
            id="new-rung"
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              if (armed) drop("new rung", armed);
              else apply((src) => addRung(src));
            }}
            className={`sticky left-3 m-3 flex items-center justify-center gap-2 rounded-md border border-dashed text-[14px] font-medium transition-colors ${aim === "new rung" ? "border-accent bg-[#fff1e8] text-[#b5450b]" : "border-[#b9c1c3] text-[#4a5459] hover:border-ink hover:text-ink"} h-11`}
            style={{ width: Math.max(120, width - 26) }}
          >
            <IconPlus size={14} /> {armed ? "Put it on a new rung" : "Add a rung"}
          </button>
        )}
      </div>

      {(armed || missing > 0 || twice) && (
        <p className={`shrink-0 border-t px-4 py-2 text-[13.5px] ${armed ? "border-[#f5cdb4] bg-[#fff4ec] text-[#8a3a0c]" : "border-[#ecd9a0] bg-[#fdf6e0] text-[#6b5210]"}`} role="status">
          {armed
            ? `${defOf(armed.op).name}: ${defOf(armed.op).hint.toLowerCase()}. ${armed.slot === "input" ? "Tap a plus on the wire for series, or a line below a contact for a branch." : "Tap the plus at the right of a rung."}`
            : missing > 0
              ? `${missing === 1 ? "One instruction still needs" : `${missing} instructions still need`} a tag before the PLC can run this.`
              : `${twice} is written by two coils. Only the last rung decides it, so the first one seems to do nothing.`}
        </p>
      )}

      {ghost && armed && (
        <div className="pointer-events-none fixed z-50 -translate-x-1/2 -translate-y-1/2 rounded-md bg-ink px-2.5 py-2 text-white shadow-[0_12px_30px_-8px_rgba(20,28,32,0.6)]" style={{ left: ghost.x, top: ghost.y }}>
          {defOf(armed.op).glyph}
        </div>
      )}
      {selection && anchor && program && <Inspector key={JSON.stringify(selection)} program={program} selection={selection} anchor={anchor} apply={apply} onRemove={remove} onClose={close} />}
    </div>
  );
}
