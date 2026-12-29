"use client";

import type { KeyboardEvent, ReactNode } from "react";
import { UNSET, type Path } from "@/engine/edit";
import { isCompare, type ContactNode, type LogicNode, type OutputNode, type Rung } from "@/engine/ladder";
import type { Memory, NodeTrace, RungTrace } from "@/engine/scan";
import type { Instr } from "./instructions";
import { SIGN } from "./instructions";

const CELL = 116;
const ROW = 88;
const LEFT = 34;
const TOP = 46;
const OUT = 150;
const GAP = 26;

export type Selection = { rung: number; path: Path } | { rung: number; output: number };

/** Somewhere an instruction can be dropped. x and y are in the rung's own pixels. */
export interface Drop {
  key: string;
  kind: "series" | "branch" | "output" | "rung";
  rung: number;
  path: Path;
  side: "before" | "after";
  x: number;
  y: number;
  w: number;
}

const size = (n: LogicNode): { w: number; h: number } => {
  if (n.kind === "contact") return { w: 1, h: 1 };
  const s = n.children.map(size);
  const sum = (k: "w" | "h") => s.reduce((a, v) => a + v[k], 0);
  const max = (k: "w" | "h") => Math.max(...s.map((v) => v[k]));
  return n.kind === "series" ? { w: sum("w"), h: max("h") } : { w: max("w"), h: sum("h") };
};

export const rungHeight = (r: Rung) => TOP + Math.max(r.logic ? size(r.logic).h : 1, r.outputs.length) * ROW - 6;
export const rungWidth = (r: Rung) => LEFT + (r.logic ? size(r.logic).w : 1) * CELL + GAP + OUT + LEFT;

/** Every place in a rung that can take this kind of instruction. */
export function dropsFor(rung: Rung, index: number, slot: Instr["slot"], width: number): Drop[] {
  const y0 = TOP;
  if (slot === "output") {
    const placeholder = rung.outputs.length === 1 && rung.outputs[0].op === "OTE" && rung.outputs[0].tag === UNSET;
    return [{ key: `${index}-out`, kind: "output", rung: index, path: [], side: "after", x: width - LEFT - OUT + 6, y: y0 + (placeholder ? -24 : (rung.outputs.length - 1) * ROW + 38), w: OUT - 12 }];
  }
  if (!rung.logic) return [{ key: `${index}-empty`, kind: "series", rung: index, path: [], side: "before", x: LEFT + CELL / 2, y: y0, w: 0 }];
  const out: Drop[] = [];
  const add = (kind: Drop["kind"], path: Path, side: Drop["side"], x: number, y: number, w = 0) => out.push({ key: `${index}-${kind}-${path.join(".")}-${side}`, kind, rung: index, path, side, x, y, w });
  const walk = (n: LogicNode, path: Path, col: number, row: number, parent: LogicNode["kind"] | null) => {
    const s = size(n);
    const x = LEFT + col * CELL;
    const y = y0 + row * ROW;
    if (n.kind !== "series" && parent !== "series") {
      add("series", path, "before", x, y);
      add("series", path, "after", x + s.w * CELL, y);
    }
    if (n.kind === "contact") {
      add("branch", path, "after", x + 14, y + 45, CELL - 28);
      return;
    }
    let c = col;
    let r = row;
    n.children.forEach((child, i) => {
      const cs = size(child);
      if (n.kind === "series") add("series", [...path, i], "before", LEFT + c * CELL, y);
      walk(child, [...path, i], c, r, n.kind);
      if (n.kind === "series") c += cs.w;
      else r += cs.h;
    });
    if (n.kind === "series") {
      add("series", [...path, n.children.length - 1], "after", LEFT + c * CELL, y);
      if (parent === null) add("branch", path, "after", x + 6, y + (s.h - 1) * ROW + 66, s.w * CELL - 12);
    }
  };
  walk(rung.logic, [], 0, 0, null);
  return out;
}

function Wire({ d, live }: { d: string; live: boolean }) {
  return (
    <g fill="none" strokeLinecap="round" strokeLinejoin="round">
      {live && <path d={d} className="rung-glow" />}
      <path d={d} className={live ? "rung-wire is-live" : "rung-wire"} />
      {live && <path d={d} className="rung-flow" />}
    </g>
  );
}

const samePath = (a: Path, b: Path) => a.length === b.length && a.every((v, i) => v === b[i]);
const num = (v: unknown) => {
  const n = Number(v ?? 0);
  return Number.isInteger(n) ? String(n) : n.toFixed(1);
};

interface Ctx {
  index: number;
  memory: Memory;
  nodes: Record<string, NodeTrace>;
  selection: Selection | null;
  addressOf: (tag: string) => string | undefined;
  onSelect: (s: Selection, el: Element) => void;
  /** Tags the teacher is talking about. */
  told: string[];
}

/** A selectable instruction: click, tap or Enter opens it. */
function Hit({ x, y, w, label, selected, told, onSelect, children }: { x: number; y: number; w: number; label: string; selected: boolean; told: boolean; onSelect: (el: Element) => void; children: ReactNode }) {
  return (
    <g
      role="button"
      tabIndex={0}
      aria-label={label}
      aria-pressed={selected}
      className="rung-item"
      onClick={(e) => {
        e.stopPropagation();
        onSelect(e.currentTarget.querySelector("rect")!);
      }}
      onKeyDown={(e: KeyboardEvent<SVGGElement>) => {
        if (e.key !== "Enter" && e.key !== " ") return;
        e.preventDefault();
        e.stopPropagation();
        onSelect(e.currentTarget.querySelector("rect")!);
      }}
    >
      <rect x={x + 5} y={y - 36} width={w - 10} height={70} rx={6} className={selected ? "rung-hit is-selected" : told ? "rung-hit is-told" : "rung-hit"} />
      {children}
    </g>
  );
}

const Tag = ({ x, y, tag, on }: { x: number; y: number; tag: string; on?: boolean }) => (
  <text x={x} y={y} textAnchor="middle" className={tag === UNSET ? "rung-tag is-unset" : on ? "rung-tag is-on" : "rung-tag"}>
    {tag === UNSET ? "Choose a tag" : tag.length > 15 ? `${tag.slice(0, 14)}…` : tag}
  </text>
);

function Contact({ n, x, y, path, ctx }: { n: ContactNode; x: number; y: number; path: Path; ctx: Ctx }) {
  const t = ctx.nodes[n.id];
  const pin = Boolean(t?.powerIn);
  const pout = Boolean(t?.powerOut);
  const cx = x + CELL / 2;
  const selected = Boolean(ctx.selection && "path" in ctx.selection && ctx.selection.rung === ctx.index && samePath(ctx.selection.path, path));
  const box = isCompare(n.op) || n.op === "ONS";
  const half = box ? 40 : 10;
  const on = Boolean(ctx.memory[n.tag]);
  const value = (a: string) => (/^-?\d/.test(a) ? a : num(ctx.memory[a]));
  const closed = n.op === "XIO" ? !on : on;
  const name = n.tag === UNSET ? "no tag" : n.tag;
  return (
    <Hit x={x} y={y} w={CELL} selected={selected} told={ctx.told.includes(n.tag)} label={`${n.op === "XIC" ? "Normally open contact" : n.op === "XIO" ? "Normally closed contact" : n.op} ${name}, ${pout ? "passing power" : "not passing power"}`} onSelect={(el) => ctx.onSelect({ rung: ctx.index, path }, el)}>
      <Wire d={`M${x} ${y}H${cx - half}`} live={pin} />
      <Wire d={`M${cx + half} ${y}H${x + CELL}`} live={pout} />
      {box ? (
        <>
          <rect x={cx - half} y={y - 22} width={half * 2} height={44} rx={3} className={pout ? "rung-box is-live" : "rung-box"} />
          <text x={cx} y={y - 4} textAnchor="middle" className="rung-boxtext">
            {n.op === "ONS" ? "One shot" : `${n.tag === UNSET ? "?" : n.tag.length > 9 ? `${n.tag.slice(0, 8)}…` : n.tag} ${SIGN[n.op]} ${n.b}`}
          </text>
          <text x={cx} y={y + 13} textAnchor="middle" className="rung-addr">
            {n.op === "ONS" ? n.tag : `${value(n.tag)} ${SIGN[n.op]} ${value(n.b ?? "0")}`}
          </text>
        </>
      ) : (
        <>
          <rect x={cx - 10} y={y - 14} width={20} height={28} className={closed ? (pin ? "rung-gap is-live" : "rung-gap is-closed") : "rung-gap"} />
          <path d={`M${cx - 10} ${y - 15}v30M${cx + 10} ${y - 15}v30`} className={closed && pin ? "rung-plate is-live" : "rung-plate"} />
          {n.op === "XIO" && <path d={`M${cx - 15} ${y + 15}L${cx + 15} ${y - 15}`} className={closed && pin ? "rung-plate is-live" : "rung-plate"} />}
          <Tag x={cx} y={y - 22} tag={n.tag} on={on} />
          <text x={cx} y={y + 29} textAnchor="middle" className="rung-addr">
            {ctx.addressOf(n.tag) ?? (n.tag === UNSET ? "" : "memory")}
          </text>
        </>
      )}
    </Hit>
  );
}

/** Characters that fit on one line of an output box. */
const FITS = 16;

function Output({ o, k, x, y, live, ctx }: { o: OutputNode; k: number; x: number; y: number; live: boolean; ctx: Ctx }) {
  const cx = x + OUT / 2;
  const end = x + OUT;
  const selected = Boolean(ctx.selection && "output" in ctx.selection && ctx.selection.rung === ctx.index && ctx.selection.output === k);
  const coil = o.op === "OTE" || o.op === "OTL" || o.op === "OTU";
  const on = Boolean(ctx.memory[o.tag]);
  const timer = o.op === "TON" || o.op === "TOF";
  const counter = o.op === "CTU" || o.op === "CTD";
  const acc = Number(ctx.memory[`${o.tag}.ACC`] ?? 0);
  const done = Boolean(ctx.memory[`${o.tag}.DN`]);
  const half = coil ? 13 : 62;
  const sum = `${o.src?.[0]} ${SIGN[o.op]} ${o.src?.[1]}`;
  const text = timer
      ? `${(acc / 1000).toFixed(1)} of ${(o.preset! / 1000).toFixed(1)} s`
      : counter
        ? `${acc} of ${o.preset}`
        : o.op === "MOV"
          ? `${o.src![0]} → ${num(ctx.memory[o.tag])}`
          : o.op === "PID"
            ? `${o.src![0]} → ${o.src![2]}`
            : o.op === "RES"
              ? "back to zero"
              : `${sum} = ${num(ctx.memory[o.tag])}`;
  // A sum too long for its box puts the answer on a line of its own.
  const lines = text.length > FITS && text.startsWith(`${sum} = `) ? [sum, text.slice(sum.length + 1)] : [text];
  return (
    <Hit x={x} y={y} w={OUT} selected={selected} told={ctx.told.includes(o.tag)} label={`${o.op} ${o.tag === UNSET ? "no tag" : o.tag}, ${on || done ? "on" : "off"}`} onSelect={(el) => ctx.onSelect({ rung: ctx.index, output: k }, el)}>
      <Wire d={`M${x} ${y}H${cx - half}`} live={live} />
      <Wire d={`M${cx + half} ${y}H${end}`} live={live} />
      {coil ? (
        <>
          {on && <circle cx={cx} cy={y} r={15} className="rung-lit" />}
          <path d={`M${cx - 8} ${y - 15}q-10 15 0 30M${cx + 8} ${y - 15}q10 15 0 30`} className={on ? "rung-plate is-live" : "rung-plate"} />
          {o.op !== "OTE" && (
            <text x={cx} y={y + 5} textAnchor="middle" className="rung-mark">
              {o.op === "OTL" ? "S" : "R"}
            </text>
          )}
          <Tag x={cx} y={y - 22} tag={o.tag} on={on} />
          <text x={cx} y={y + 29} textAnchor="middle" className="rung-addr">
            {ctx.addressOf(o.tag) ?? (o.tag === UNSET ? "" : "memory")}
          </text>
        </>
      ) : (
        <>
          <rect x={cx - half} y={y - 26} width={half * 2} height={52} rx={3} className={done ? "rung-box is-live" : "rung-box"} />
          {(timer || counter) && <rect x={cx - half} y={y + 22} width={half * 2 * Math.min(1, acc / (o.preset || 1))} height={4} rx={1} className="rung-meter" />}
          <text x={cx} y={y - 9} textAnchor="middle" className={o.tag === UNSET ? "rung-tag is-unset" : "rung-boxtext"}>
            {o.op} {o.tag === UNSET ? "choose a tag" : o.tag.length > 11 ? `${o.tag.slice(0, 10)}…` : o.tag}
          </text>
          {lines.map((line, n) => (
            <text key={n} x={cx} y={y + 8 + n * 13 - (lines.length - 1) * 2} textAnchor="middle" className="rung-addr" {...(line.length > FITS ? { textLength: half * 2 - 8, lengthAdjust: "spacingAndGlyphs" } : {})}>
              {line}
            </text>
          ))}
        </>
      )}
    </Hit>
  );
}

export function RungCanvas({ rung, index, width, trace, memory, selection, drops, aim, told, addressOf, onSelect, onDropClick }: {
  rung: Rung;
  index: number;
  width: number;
  trace?: RungTrace;
  memory: Memory;
  selection: Selection | null;
  drops: Drop[];
  aim: string | null;
  told: string[];
  addressOf: Ctx["addressOf"];
  onSelect: Ctx["onSelect"];
  onDropClick: (d: Drop) => void;
}) {
  const nodes = trace?.nodes ?? {};
  const power = Boolean(trace?.power);
  const ctx: Ctx = { index, memory, nodes, selection, addressOf, onSelect, told };
  const height = rungHeight(rung);
  const items: ReactNode[] = [];
  const wires: ReactNode[] = [];

  const draw = (n: LogicNode, path: Path, col: number, row: number) => {
    const x = LEFT + col * CELL;
    const y = TOP + row * ROW;
    if (n.kind === "contact") {
      items.push(<Contact key={n.id} n={n} x={x} y={y} path={path} ctx={ctx} />);
      return;
    }
    if (n.kind === "series") {
      let c = col;
      n.children.forEach((child, i) => {
        draw(child, [...path, i], c, row);
        c += size(child).w;
      });
      return;
    }
    const w = size(n).w;
    let r = row;
    n.children.forEach((child, i) => {
      const s = size(child);
      const cy = TOP + r * ROW;
      const out = Boolean(nodes[child.id]?.powerOut);
      draw(child, [...path, i], col, r);
      if (s.w < w) wires.push(<Wire key={`${child.id}p`} d={`M${x + s.w * CELL} ${cy}H${x + w * CELL}`} live={out} />);
      if (i > 0) {
        wires.push(<Wire key={`${child.id}l`} d={`M${x} ${y}V${cy}`} live={Boolean(nodes[n.id]?.powerIn)} />);
        wires.push(<Wire key={`${child.id}r`} d={`M${x + w * CELL} ${cy}V${y}`} live={Boolean(nodes[n.id]?.powerOut)} />);
      }
      r += s.h;
    });
  };
  if (rung.logic) draw(rung.logic, [], 0, 0);
  const logicEnd = LEFT + (rung.logic ? size(rung.logic).w * CELL : 0);
  const outX = width - LEFT - OUT;

  return (
    <svg width={width} height={height} className="block select-none" aria-label={`Rung ${rung.number}`}>
      <path d={`M10 0V${height}`} className="rail is-live" />
      <path d={`M${width - 10} 0V${height}`} className="rail" />
      <Wire d={`M10 ${TOP}H${LEFT}`} live />
      {wires}
      <Wire d={`M${logicEnd} ${TOP}H${outX}`} live={power} />
      {rung.outputs.length > 1 && <Wire d={`M${outX} ${TOP}V${TOP + (rung.outputs.length - 1) * ROW}`} live={power} />}
      {rung.outputs.map((o, k) => (
        <path key={`${o.id}r`} d={`M${outX + OUT} ${TOP + k * ROW}H${width - 10}`} className="rung-wire" />
      ))}
      {items}
      {rung.outputs.map((o, k) => (
        <Output key={o.id} o={o} k={k} x={outX} y={TOP + k * ROW} live={power} ctx={ctx} />
      ))}
      {drops.map((d) => {
        const hot = aim === d.key;
        return (
          <g key={d.key} className={hot ? "drop is-hot" : "drop"} onClick={(e) => { e.stopPropagation(); onDropClick(d); }} role="button" aria-label={d.kind === "branch" ? "Put it on a branch here" : d.kind === "output" ? "Add it as an output" : "Put it in series here"}>
            {d.kind === "series" ? (
              <>
                <circle cx={d.x} cy={d.y} r={18} fill="transparent" />
                <circle cx={d.x} cy={d.y} r={hot ? 12 : 8} className="drop-dot" />
                <path d={`M${d.x - 4} ${d.y}h8M${d.x} ${d.y - 4}v8`} className="drop-plus" />
              </>
            ) : (
              <>
                <rect x={d.x} y={d.y - 10} width={d.w} height={22} fill="transparent" />
                <path d={d.kind === "branch" ? `M${d.x} ${d.y - 8}v9h${d.w}v-9` : `M${d.x} ${d.y}h${d.w}`} className="drop-line" />
                <circle cx={d.x + d.w / 2} cy={d.y + (d.kind === "branch" ? 1 : 0)} r={hot ? 11 : 7} className="drop-dot" />
                <path d={`M${d.x + d.w / 2 - 3.5} ${d.y + (d.kind === "branch" ? 1 : 0)}h7M${d.x + d.w / 2} ${d.y + (d.kind === "branch" ? 1 : 0) - 3.5}v7`} className="drop-plus" />
              </>
            )}
          </g>
        );
      })}
    </svg>
  );
}
