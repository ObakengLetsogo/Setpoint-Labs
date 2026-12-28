// Edits to a ladder program, made on the parsed tree and written back as text. The text stays the
// one source of truth, so the visual editor, the text view, saving and marking all agree. Only the
// line of the rung being edited changes; comments and every other line are left as they were.

import { isCompare, parseProgram, type ContactNode, type ContactOp, type LogicNode, type OutputNode, type OutputOp, type Program } from "./ladder";

/** An instruction whose tag has not been chosen yet. It reads as 0, and the editor asks for a tag. */
export const UNSET = "_";

/** Child indexes from the rung's logic down to one node. The whole logic is []. */
export type Path = number[];
export type Target = { rung: number; path: Path } | { rung: number; output: number };

export type InputInstr = { op: ContactOp; tag?: string; b?: string };
export type OutputInstr = { op: OutputOp; tag?: string; preset?: number; src?: string[] };

type Tree = Pick<ContactNode, "kind" | "op" | "tag" | "b"> | { kind: "series" | "parallel"; children: Tree[] };

const isGroup = (n: Tree): n is { kind: "series" | "parallel"; children: Tree[] } => n.kind !== "contact";

const copy = (n: LogicNode): Tree =>
  n.kind === "contact" ? { kind: "contact", op: n.op, tag: n.tag, ...(n.b === undefined ? {} : { b: n.b }) } : { kind: n.kind, children: n.children.map(copy) };

/** Drops empty groups, unwraps groups of one and merges a group into a parent of the same kind. */
function tidy(n: Tree | null): Tree | null {
  if (!n || !isGroup(n)) return n;
  const children = n.children
    .map(tidy)
    .filter((c): c is Tree => c !== null)
    .flatMap((c) => (isGroup(c) && c.kind === n.kind ? c.children : [c]));
  if (children.length === 0) return null;
  return children.length === 1 ? children[0] : { kind: n.kind, children };
}

function writeLogic(n: Tree): string {
  if (!isGroup(n)) return n.b === undefined ? `${n.op}(${n.tag})` : `${n.op}(${n.tag}, ${n.b})`;
  return n.children.map((c) => (isGroup(c) ? `(${writeLogic(c)})` : writeLogic(c))).join(n.kind === "series" ? " AND " : " OR ");
}

export function writeOutput(o: Omit<OutputNode, "id">): string {
  if (o.op === "PID") return `PID(${[o.tag, ...(o.src ?? [])].join(", ")})`;
  if (o.src) return `${o.op}(${[...o.src, o.tag].join(", ")})`;
  return o.preset === undefined ? `${o.op}(${o.tag})` : `${o.op}(${o.tag}, ${o.preset})`;
}

const makeInput = (i: InputInstr): Tree => ({ kind: "contact", op: i.op, tag: i.tag ?? UNSET, ...(isCompare(i.op) ? { b: i.b ?? "0" } : {}) });

const SOURCE_COUNT: Partial<Record<OutputOp, number>> = { MOV: 1, ADD: 2, SUB: 2, MUL: 2, DIV: 2, PID: 3 };

export function makeOutput(i: OutputInstr): Omit<OutputNode, "id"> {
  const n = SOURCE_COUNT[i.op];
  const preset = i.preset ?? (i.op === "TON" || i.op === "TOF" ? 3000 : i.op === "CTU" || i.op === "CTD" ? 5 : undefined);
  return {
    op: i.op,
    tag: i.tag ?? UNSET,
    ...(preset === undefined ? {} : { preset }),
    ...(n ? { src: i.src ?? Array.from({ length: n }, (_, k) => (i.op === "PID" && k === 2 ? UNSET : "0")) } : {}),
  };
}

const RUNG_RE = /^(\s*RUNG\s+)\d+(\s*:)/i;

function renumber(lines: string[]) {
  let n = 0;
  return lines.map((l) => (RUNG_RE.test(l) ? l.replace(RUNG_RE, (_, a: string, b: string) => `${a}${++n}${b}`) : l));
}

interface Draft {
  logic: Tree | null;
  outputs: Omit<OutputNode, "id">[];
}

/** Rewrites one rung. A program that does not parse is returned unchanged: there is nothing to edit. */
function editRung(source: string, index: number, change: (d: Draft) => void): string {
  let program: Program;
  try {
    program = parseProgram(source);
  } catch {
    return source;
  }
  const rung = program.rungs[index];
  if (!rung) return source;
  const draft: Draft = { logic: rung.logic && copy(rung.logic), outputs: rung.outputs.map(({ op, tag, preset, src }) => ({ op, tag, ...(preset === undefined ? {} : { preset }), ...(src ? { src: [...src] } : {}) })) };
  change(draft);
  const logic = tidy(draft.logic);
  const outputs = draft.outputs.length ? draft.outputs : [makeOutput({ op: "OTE" })];
  const lines = source.split("\n");
  const old = lines[rung.line - 1];
  const comment = /\/\/.*$/.exec(old)?.[0];
  lines[rung.line - 1] = `RUNG ${rung.number}: ${[logic && writeLogic(logic), ...outputs.map(writeOutput)].filter(Boolean).join(" ")}${comment ? ` ${comment}` : ""}`;
  return lines.join("\n");
}

function at(root: Tree | null, path: Path): Tree | null {
  let n = root;
  for (const i of path) {
    if (!n || !isGroup(n)) return null;
    n = n.children[i] ?? null;
  }
  return n;
}

/** Swaps the node at a path for another, or removes it with null. */
function swap(d: Draft, path: Path, next: Tree | null) {
  if (path.length === 0) {
    d.logic = next;
    return;
  }
  const parent = at(d.logic, path.slice(0, -1));
  if (!parent || !isGroup(parent)) return;
  parent.children.splice(path[path.length - 1], 1, ...(next ? [next] : []));
}

/** Puts an instruction in series, before or after a node. An empty rung takes it as its only contact. */
export function insertSeries(source: string, rung: number, path: Path, side: "before" | "after", instr: InputInstr) {
  return editRung(source, rung, (d) => {
    const node = at(d.logic, path);
    const fresh = makeInput(instr);
    if (!node) {
      if (!d.logic) d.logic = fresh;
      return;
    }
    swap(d, path, { kind: "series", children: side === "before" ? [fresh, node] : [node, fresh] });
  });
}

/** Puts an instruction on a branch around a node, so either path can pass power. */
export function insertBranch(source: string, rung: number, path: Path, instr: InputInstr) {
  return editRung(source, rung, (d) => {
    const node = at(d.logic, path);
    if (node) swap(d, path, { kind: "parallel", children: [node, makeInput(instr)] });
  });
}

/** Adds an output. A lone coil with no tag yet is a placeholder, so the new one takes its place. */
export function insertOutput(source: string, rung: number, instr: OutputInstr) {
  return editRung(source, rung, (d) => {
    const fresh = makeOutput(instr);
    if (d.outputs.length === 1 && d.outputs[0].op === "OTE" && d.outputs[0].tag === UNSET) d.outputs = [fresh];
    else d.outputs.push(fresh);
  });
}

export function removeAt(source: string, t: Target) {
  return editRung(source, t.rung, (d) => {
    if ("output" in t) d.outputs.splice(t.output, 1);
    else swap(d, t.path, null);
  });
}

export function updateInput(source: string, rung: number, path: Path, patch: Partial<InputInstr>) {
  return editRung(source, rung, (d) => {
    const node = at(d.logic, path);
    if (!node || isGroup(node)) return;
    const op = patch.op ?? node.op;
    swap(d, path, makeInput({ op, tag: patch.tag ?? node.tag, b: patch.b ?? node.b }));
  });
}

export function updateOutput(source: string, rung: number, output: number, patch: Partial<OutputInstr>) {
  return editRung(source, rung, (d) => {
    const o = d.outputs[output];
    if (!o) return;
    const sameShape = !patch.op || (SOURCE_COUNT[patch.op] === SOURCE_COUNT[o.op] && (o.preset === undefined) === (makeOutput({ op: patch.op }).preset === undefined));
    d.outputs[output] = makeOutput({ op: patch.op ?? o.op, tag: patch.tag ?? o.tag, preset: patch.preset ?? (sameShape ? o.preset : undefined), src: patch.src ?? (sameShape ? o.src : undefined) });
  });
}

/** Adds an empty rung after the given one, or at the end. */
export function addRung(source: string, after?: number) {
  let line = -1;
  if (after !== undefined) {
    try {
      line = parseProgram(source).rungs[after]?.line ?? -1;
    } catch {
      return source;
    }
  }
  const lines = source.replace(/\n+$/, "").split("\n");
  const text = `RUNG 0: ${writeOutput(makeOutput({ op: "OTE" }))}`;
  if (line < 0) lines.push(text);
  else lines.splice(line, 0, text);
  return renumber(lines[0] === "" ? lines.slice(1) : lines).join("\n");
}

export function removeRung(source: string, index: number) {
  let line: number | undefined;
  try {
    line = parseProgram(source).rungs[index]?.line;
  } catch {
    return source;
  }
  if (!line) return source;
  const lines = source.split("\n");
  lines.splice(line - 1, 1);
  return renumber(lines).join("\n");
}

/** Instructions still waiting for a tag. A program with any of these is not ready to run. */
export function unsetCount(program: Program | null) {
  if (!program) return 0;
  const walk = (n: LogicNode | null): number => (!n ? 0 : n.kind === "contact" ? Number(n.tag === UNSET) : n.children.reduce((a, c) => a + walk(c), 0));
  return program.rungs.reduce((a, r) => a + walk(r.logic) + r.outputs.filter((o) => o.tag === UNSET || o.src?.includes(UNSET)).length, 0);
}
