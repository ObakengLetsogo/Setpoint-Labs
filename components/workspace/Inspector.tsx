"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { UNSET, updateInput, updateOutput } from "@/engine/edit";
import { collectTags, isCompare, type ContactOp, type LogicNode, type OutputOp, type Program } from "@/engine/ladder";
import { useInputs, useRig, useSim } from "@/store/sim";
import { IconTrash } from "@/components/ui/icons";
import type { Selection } from "./RungCanvas";
import { defOf, SIGN } from "./instructions";

const KIND_TITLE = { input: "Inputs", output: "Outputs", marker: "Memory" } as const;
const field = "h-9 w-full rounded-md border border-[#c9cecf] bg-white px-2.5 text-[14px] text-ink outline-none focus:border-ink focus:ring-2 focus:ring-ink/10";

/** Sibling instructions an existing one can be changed into without moving it. */
const SWAPS: string[][] = [["XIC", "XIO"], ["OTE", "OTL", "OTU"], ["TON", "TOF"], ["CTU", "CTD"], ["GRT", "GEQ", "LES", "LEQ", "EQU", "NEQ"], ["ADD", "SUB", "MUL", "DIV"]];

function TagPicker({ value, onPick, wants }: { value: string; onPick: (tag: string) => void; wants: "bit" | "block" | "number" }) {
  const rig = useRig();
  const program = useSim((s) => s.program);
  const memory = useSim((s) => s.memory);
  const inputs = useInputs();
  const [query, setQuery] = useState("");
  const box = useRef<HTMLInputElement>(null);
  useEffect(() => box.current?.focus({ preventScroll: true }), []);

  const groups = useMemo(() => {
    const known = new Set(rig.tags.map((t) => t.tag));
    const own = program ? collectTags(program).filter((t) => t !== UNSET && !known.has(t.split(".")[0])) : [];
    const list = wants === "block" ? [] : rig.tags.filter((t) => (wants === "number" ? t.analog : !t.analog)).map((t) => ({ tag: t.tag, address: t.address, kind: t.kind, note: t.connectsTo }));
    const blocks = program?.rungs.flatMap((r) => r.outputs.filter((o) => ["TON", "TOF", "CTU", "CTD"].includes(o.op) && o.tag !== UNSET).map((o) => o.tag)) ?? [];
    const extra = wants === "bit" ? blocks.map((b) => ({ tag: `${b}.DN`, address: "done bit", kind: "marker" as const, note: "" })) : wants === "number" ? blocks.map((b) => ({ tag: `${b}.ACC`, address: "value now", kind: "marker" as const, note: "" })) : blocks.map((b) => ({ tag: b, address: "", kind: "marker" as const, note: "" }));
    const mine = wants === "block" ? [] : own.filter((t) => !t.includes(".") && !blocks.includes(t)).map((tag) => ({ tag, address: "memory", kind: "marker" as const, note: "" }));
    const all = [...list, ...mine, ...extra].filter((t, i, a) => a.findIndex((x) => x.tag === t.tag) === i);
    const q = query.trim().toLowerCase();
    const hit = all.filter((t) => !q || `${t.tag} ${t.address} ${t.note}`.toLowerCase().includes(q));
    return (["input", "output", "marker"] as const).map((k) => ({ kind: k, tags: hit.filter((t) => t.kind === k) })).filter((g) => g.tags.length);
  }, [rig, program, query, wants]);

  const typed = query.trim().replace(/\s+/g, "_");
  const valid = wants === "number" ? /^([A-Za-z_]\w*(\.\w+)?|-?\d+(\.\d+)?)$/.test(typed) : /^[A-Za-z]\w*(\.\w+)?$/.test(typed);
  const isNew = valid && !groups.some((g) => g.tags.some((t) => t.tag.toLowerCase() === typed.toLowerCase()));
  const first = groups[0]?.tags[0]?.tag;

  return (
    <div>
      <input
        ref={box}
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        onKeyDown={(e) => {
          if (e.key !== "Enter") return;
          e.preventDefault();
          if (query && (isNew || first)) onPick(isNew && !first ? typed : first ?? typed);
        }}
        placeholder={value === UNSET ? (wants === "number" ? "Find a tag or type a number" : "Find or name a tag") : value}
        aria-label="Tag"
        className={field}
      />
      <div className="mt-2 max-h-[212px] overflow-y-auto">
        {groups.map((g) => (
          <div key={g.kind} className="pb-1">
            <p className="px-1 pb-0.5 pt-1 text-[12px] font-medium text-[#5d666b]">{KIND_TITLE[g.kind]}</p>
            {g.tags.map((t) => {
              const v = inputs[t.tag] ?? memory[t.tag];
              return (
                <button key={t.tag} type="button" onClick={() => onPick(t.tag)} title={t.note} className={`flex w-full items-center gap-2 rounded-md px-2 py-[7px] text-left text-[14px] hover:bg-[#eceff0] ${t.tag === value ? "bg-[#eceff0] font-semibold" : ""}`}>
                  <span className={`h-2 w-2 shrink-0 rounded-full ${v ? "bg-live" : "bg-[#c3c9cb]"}`} />
                  <span className="min-w-0 flex-1 truncate">{t.tag}</span>
                  <span className="font-mono text-[11.5px] text-[#5d666b]">{t.address}</span>
                </button>
              );
            })}
          </div>
        ))}
        {isNew && (
          <button type="button" onClick={() => onPick(typed)} className="w-full rounded-md px-2 py-2 text-left text-[14px] font-medium text-ink hover:bg-[#eceff0]">
            {/^-?\d/.test(typed) ? `Use the number ${typed}` : `Create “${typed}”`}
          </button>
        )}
      </div>
    </div>
  );
}

const nodeAt = (n: LogicNode | null, path: number[]): LogicNode | null => path.reduce<LogicNode | null>((a, i) => (a && a.kind !== "contact" ? a.children[i] ?? null : null), n);

/** The panel that opens on an instruction: change its tag, its type or its settings, or remove it. */
export function Inspector({ program, selection, anchor, apply, onRemove, onClose }: { program: Program; selection: Selection; anchor: DOMRect; apply: (change: (src: string) => string) => void; onRemove: () => void; onClose: () => void }) {
  const [slot, setSlot] = useState<"tag" | "b" | number>("tag");
  const rung = program.rungs[selection.rung];
  const out = "output" in selection ? rung?.outputs[selection.output] : undefined;
  const node = "path" in selection && rung ? nodeAt(rung.logic, selection.path) : null;
  const contact = node?.kind === "contact" ? node : undefined;
  const item = out ?? contact;
  if (!item) return null;

  const set = (patch: { op?: string; tag?: string; b?: string; preset?: number; src?: string[] }) =>
    apply((src) =>
      "output" in selection
        ? updateOutput(src, selection.rung, selection.output, { ...patch, op: patch.op as OutputOp | undefined })
        : updateInput(src, selection.rung, selection.path, { op: patch.op as ContactOp | undefined, tag: patch.tag, b: patch.b }),
    );

  const swaps = SWAPS.find((g) => g.includes(item.op)) ?? [];
  const timer = item.op === "TON" || item.op === "TOF";
  const counter = item.op === "CTU" || item.op === "CTD";
  const wants = timer || counter || item.op === "RES" || item.op === "PID" ? "block" : isCompare(item.op) || out?.src ? "number" : "bit";
  const operands: { key: "tag" | "b" | number; label: string; value: string }[] = contact && isCompare(contact.op)
    ? [{ key: "tag", label: "A", value: contact.tag }, { key: "b", label: "B", value: contact.b ?? "0" }]
    : out?.src
      ? [
          ...out.src.map((v, i) => ({ key: i, label: out.op === "PID" ? ["Measured", "Setpoint", "Output"][i] : out.op === "MOV" ? "From" : "AB"[i], value: v })),
          { key: "tag" as const, label: out.op === "PID" ? "Loop" : "To", value: out.tag },
        ]
      : [];
  const active = operands.find((o) => o.key === slot) ?? operands[0];

  const W = 292;
  const left = Math.min(Math.max(12, anchor.left + anchor.width / 2 - W / 2), window.innerWidth - W - 12);
  const below = window.innerHeight - anchor.bottom > 390 || anchor.top < 390;
  const style = below ? { left, top: Math.min(anchor.bottom + 8, window.innerHeight - 398) } : { left, bottom: window.innerHeight - anchor.top + 8 };

  return (
    <>
      <div className="fixed inset-0 z-40" onPointerDown={onClose} />
      <div role="dialog" aria-label={`${defOf(item.op).name} settings`} style={{ ...style, width: W }} className="fixed z-50 rounded-lg border border-[#bfc6c8] bg-[#fbfcfc] p-3 shadow-[0_18px_50px_-12px_rgba(20,28,32,0.45)]">
        <div className="mb-2 flex items-center justify-between gap-2">
          <p className="text-[15px] font-semibold text-ink">{defOf(item.op).name}</p>
          <button type="button" onClick={onRemove} aria-label="Remove" title="Remove (Delete)" className="flex h-8 w-8 items-center justify-center rounded-md text-[#5d666b] hover:bg-[#fbe9e7] hover:text-[#b3261e]">
            <IconTrash size={16} />
          </button>
        </div>
        {swaps.length > 0 && (
          <div className="mb-2.5 flex gap-1 rounded-md bg-[#e6eaeb] p-1">
            {swaps.map((op) => (
              <button key={op} type="button" title={defOf(op as ContactOp).name} aria-pressed={op === item.op} onClick={() => set({ op })} className={`flex flex-1 items-center justify-center rounded py-1 text-ink ${op === item.op ? "bg-white shadow-sm" : "opacity-60 hover:opacity-100"}`}>
                {SIGN[op] ? <span className="text-[15px] font-semibold leading-[22px]">{SIGN[op]}</span> : defOf(op as ContactOp).glyph}
              </button>
            ))}
          </div>
        )}
        {(timer || counter) && (
          <label className="mb-2.5 flex items-center justify-between gap-3 text-[14px] text-ink">
            {timer ? "Time, in seconds" : "Count to"}
            <input
              key={item.op}
              type="number"
              min={timer ? 0.1 : 1}
              step={timer ? 0.1 : 1}
              defaultValue={timer ? out!.preset! / 1000 : out!.preset}
              onChange={(e) => {
                const v = Number(e.target.value);
                if (v > 0) set({ preset: timer ? Math.round(v * 1000) : Math.round(v) });
              }}
              className={`${field} w-24 text-right`}
            />
          </label>
        )}
        {operands.length > 0 && (
          <div className="mb-2 flex flex-wrap gap-1">
            {operands.map((o) => (
              <button key={o.key} type="button" onClick={() => setSlot(o.key)} className={`min-w-0 flex-1 rounded-md border px-2 py-1 text-left ${active?.key === o.key ? "border-ink bg-white" : "border-[#d5dadb]"}`}>
                <span className="block text-[11.5px] text-[#5d666b]">{o.label}</span>
                <span className="block truncate text-[13px] font-medium text-ink">{o.value === UNSET ? "Choose" : o.value}</span>
              </button>
            ))}
          </div>
        )}
        <TagPicker
          key={String(active?.key ?? "tag")}
          value={active?.value ?? item.tag}
          wants={item.op === "PID" && active?.key !== "tag" ? "number" : wants}
          onPick={(tag) => {
            const key = active?.key ?? "tag";
            if (key === "tag") set({ tag });
            else if (key === "b") set({ b: tag });
            else set({ src: out!.src!.map((v, i) => (i === key ? tag : v)) });
            const next = operands[operands.findIndex((o) => o.key === key) + 1];
            if (next) setSlot(next.key);
            else onClose();
          }}
        />
      </div>
    </>
  );
}
