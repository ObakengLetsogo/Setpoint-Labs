import type { ReactNode } from "react";
import type { ContactOp, OutputOp } from "@/engine/ladder";

export type Instr = { slot: "input"; op: ContactOp } | { slot: "output"; op: OutputOp };

export interface InstrDef {
  instr: Instr;
  name: string;
  /** What it does, in the learner's words. */
  hint: string;
  glyph: ReactNode;
}

const line = { stroke: "currentColor", strokeWidth: 1.8, fill: "none", strokeLinecap: "round" as const };

const Glyph = ({ children }: { children: ReactNode }) => (
  <svg viewBox="0 0 36 22" width={36} height={22} aria-hidden="true">
    {children}
  </svg>
);
const Box = ({ text }: { text: string }) => (
  <Glyph>
    <path d="M1 11h5M30 11h5" {...line} />
    <rect x={6} y={2} width={24} height={18} rx={2} {...line} />
    <text x={18} y={14.5} textAnchor="middle" fontSize={text.length > 2 ? 8.5 : 11} fontWeight={600} fill="currentColor">
      {text}
    </text>
  </Glyph>
);
const Coil = ({ mark }: { mark?: string }) => (
  <Glyph>
    <path d="M1 11h9M26 11h9M13 3q-6 8 0 16M23 3q6 8 0 16" {...line} />
    {mark && (
      <text x={18} y={14.8} textAnchor="middle" fontSize={10.5} fontWeight={700} fill="currentColor">
        {mark}
      </text>
    )}
  </Glyph>
);

export const INSTRUCTIONS: { group: string; items: InstrDef[] }[] = [
  {
    group: "Contacts",
    items: [
      { instr: { slot: "input", op: "XIC" }, name: "Normally open", hint: "Passes power while its tag is 1", glyph: <Glyph><path d="M1 11h12M23 11h12M13 3v16M23 3v16" {...line} /></Glyph> },
      { instr: { slot: "input", op: "XIO" }, name: "Normally closed", hint: "Passes power while its tag is 0", glyph: <Glyph><path d="M1 11h12M23 11h12M13 3v16M23 3v16M10 20 26 2" {...line} /></Glyph> },
      { instr: { slot: "input", op: "ONS" }, name: "One shot", hint: "Passes power for one scan each time the rung turns on", glyph: <Glyph><path d="M1 17h11V5h8v12h15" {...line} /></Glyph> },
    ],
  },
  {
    group: "Coils",
    items: [
      { instr: { slot: "output", op: "OTE" }, name: "Coil", hint: "Its tag follows the rung", glyph: <Coil /> },
      { instr: { slot: "output", op: "OTL" }, name: "Set", hint: "Turns its tag on and leaves it on", glyph: <Coil mark="S" /> },
      { instr: { slot: "output", op: "OTU" }, name: "Reset", hint: "Turns its tag off", glyph: <Coil mark="R" /> },
    ],
  },
  {
    group: "Timers and counters",
    items: [
      { instr: { slot: "output", op: "TON" }, name: "On delay", hint: "Done after the rung has been on for a set time", glyph: <Box text="TON" /> },
      { instr: { slot: "output", op: "TOF" }, name: "Off delay", hint: "Stays done for a set time after the rung turns off", glyph: <Box text="TOF" /> },
      { instr: { slot: "output", op: "CTU" }, name: "Count up", hint: "Adds one each time the rung turns on", glyph: <Box text="CTU" /> },
      { instr: { slot: "output", op: "CTD" }, name: "Count down", hint: "Takes one away each time the rung turns on", glyph: <Box text="CTD" /> },
      { instr: { slot: "output", op: "RES" }, name: "Clear", hint: "Sets a timer or counter back to zero", glyph: <Box text="RES" /> },
    ],
  },
  {
    group: "Compare",
    items: (
      [
        ["GRT", ">", "Greater than"],
        ["GEQ", "≥", "At least"],
        ["LES", "<", "Less than"],
        ["LEQ", "≤", "At most"],
        ["EQU", "=", "Equal"],
        ["NEQ", "≠", "Not equal"],
      ] as const
    ).map(([op, sign, name]) => ({ instr: { slot: "input" as const, op }, name, hint: `Passes power while A ${sign} B`, glyph: <Box text={sign} /> })),
  },
  {
    group: "Maths",
    items: (
      [
        ["MOV", "MOV", "Move", "Copies a value into a tag"],
        ["ADD", "+", "Add", "A plus B"],
        ["SUB", "−", "Subtract", "A minus B"],
        ["MUL", "×", "Multiply", "A times B"],
        ["DIV", "÷", "Divide", "A divided by B"],
        ["PID", "PID", "PID loop", "Holds a measured value at its setpoint"],
      ] as const
    ).map(([op, sign, name, hint]) => ({ instr: { slot: "output" as const, op }, name, hint, glyph: <Box text={sign} /> })),
  },
];

export const defOf = (op: ContactOp | OutputOp) => INSTRUCTIONS.flatMap((g) => g.items).find((d) => d.instr.op === op)!;
export const SIGN: Record<string, string> = { GRT: ">", LES: "<", EQU: "=", NEQ: "≠", GEQ: "≥", LEQ: "≤", ADD: "+", SUB: "−", MUL: "×", DIV: "÷" };
