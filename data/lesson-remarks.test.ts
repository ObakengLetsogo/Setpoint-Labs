import { describe, expect, it } from "vitest";
import { parseProgram } from "@/engine/ladder";
import { scan, type Memory } from "@/engine/scan";
import { parseST, runST } from "@/engine/st";
import { chooseRemark, eventsBetween } from "@/lib/coach";
import { rigFor } from "@/rigs";
import type { PhysicalState } from "@/rigs/types";
import { levelOfLesson } from "./access";
import type { RigId } from "./curriculum";
import { LESSON_REMARKS } from "./lesson-remarks";
import { lessons } from "./lessons";
import { remarksFor } from "./remarks";
import type { Remark } from "./types";

type Act = Record<string, boolean | number | string>;
const both = (a: string, b: string): Act[] => [{ [a]: true }, { [b]: true }, { [a]: false }, { [b]: false }];
const tap = (k: string): Act[] => [{ [k]: true }, { [k]: false }];
const [START, STOP, AUX] = ["startPressed", "stopPressed", "auxPressed"];
const WAIT: Act = { wait: 60 };
/** Everything a curious learner tries. */
const PLAY: Act[] = [...tap(START), ...tap(STOP), ...tap(AUX), ...tap(STOP), ...both(START, STOP), ...both(STOP, START), ...both(STOP, AUX), ...tap("estopPressed"), { estopPressed: true }, ...tap(START), { estopPressed: false }, ...tap(STOP), ...tap(START), { overloadTripped: true }, ...tap(START), { overloadTripped: false }, ...tap(STOP),
  // Starts far enough apart for warnings to finish, then again while running.
  ...tap(AUX), ...tap(START), WAIT, ...tap(START), ...tap(AUX), { estopPressed: true }, ...tap(AUX), { estopPressed: false }, ...tap(START), ...tap(AUX), ...tap(START), { overloadTripped: true }, ...tap(AUX), ...tap(AUX), { overloadTripped: false }, ...tap(AUX),
  ...tap(STOP), ...tap(AUX), ...tap(AUX), ...tap(AUX), ...tap(AUX), ...both(START, AUX), ...both(AUX, START),
  // The screen, the tank level and the air supply.
  ...tap("hmiAck"), ...tap("hmiStart"), ...tap("hmiStop"), { level: 0.95 }, WAIT, ...tap("hmiAck"), { air: false }, ...tap(START), { air: true }, ...tap(START), ...tap(STOP),
];

const wait = (scans: number): Act => ({ wait: scans });
const flip = (k: string, on = true): Act[] => [{ [k]: on }, { [k]: !on }];
const RESET = "resetPressed";
const ACK = "ackPressed";
/** A session on each of the other machines, with its physics running. `fault` breaks something, `mend` fixes it. */
const SESSIONS: Partial<Record<RigId, Act[]>> = {
  "star-delta": [...tap(START), wait(70), ...tap(START), ...tap(STOP), { estopPressed: true }, ...tap(START), { estopPressed: false }, { overloadTripped: true }, ...tap(START), { overloadTripped: false }, { fault: "k2Welded" }, ...tap(START), wait(90), ...tap(START)],
  reversing: [...tap("fwdPressed"), wait(30), ...tap("revPressed"), ...tap(STOP), ...tap("revPressed"), ...tap("fwdPressed"), wait(150), ...tap("revPressed"), wait(30), ...tap("fwdPressed"), ...tap(STOP)],
  conveyor: [...tap(START), wait(30), ...flip("feed", false), ...tap(STOP), { estopPressed: true }, ...tap(START), { estopPressed: false }, { fault: "jam" }, ...tap(START), wait(400), ...tap(START)],
  sorting: [...tap(START), ...flip("feed", false), ...tap(STOP), { estopPressed: true }, ...tap(START)],
  bottling: [...tap(START), ...flip("feed", false), ...tap(STOP), { estopPressed: true }, ...tap(START)],
  traffic: [...flip("night"), ...tap("pedPressed"), wait(150), ...tap("pedPressed")],
  lift: [...tap("call1"), wait(100), ...tap("call3"), wait(200), ...tap("call2"), ...tap("call1")],
  mixer: [...tap(START), wait(150), ...tap(START), ...tap(STOP)],
  pickplace: [...tap(START), wait(3), ...tap(STOP), wait(100), ...tap(STOP), ...flip("air", false), { air: false }, ...tap(START), { air: true }, ...tap(STOP), wait(60), { fault: "stuckB" }, ...tap(START), wait(120), ...tap(START)],
  tank: [...tap(START), ...tap(STOP)],
  pumps: [...tap(START), ...tap(ACK), { fault: "p1Trip" }, wait(10), ...tap(ACK), ...tap(STOP)],
  instruments: flip("calSource"),
  pid: [...tap(START), { auto: true }, ...tap(START), ...tap(STOP), { auto: false }],
  vsd: [...tap(START), wait(30), ...tap(STOP), ...tap(RESET), ...flip("fieldbus"), wait(80), { fault: "mainsLoss" }, wait(5), ...tap(RESET), { mend: "mainsLoss" }, ...tap(RESET), { fault: "jam" }, ...tap(START), wait(30), ...tap(START), ...tap(RESET), wait(300), ...tap(START), wait(30), ...tap(START), wait(100), ...tap(START), wait(100), ...tap(START), wait(100), ...tap(START), wait(100), ...tap(START)],
  mcc: [...tap(START), wait(60), ...tap(STOP), ...tap(RESET), ...flip("f2Remote", false), ...flip("f2Isol", false), { f2Isol: false }, ...tap(START), { f2Isol: true }, { fault: "contactorFail" }, ...tap(START), wait(40), ...tap(START), { mend: "contactorFail" }, ...tap(RESET), { fault: "earthFault" }, ...tap(START), wait(60), ...tap(START), ...tap(RESET)],
  safety: [wait(30), ...tap(START), ...tap(RESET), ...tap(START), wait(60), { handInCurtain: true }, { handInCurtain: false }, wait(60), { handInCurtain: true }, ...tap(RESET), { handInCurtain: false }, ...tap(RESET), wait(20), ...tap(START), ...tap(STOP), ...flip("doorOpen"), wait(60), ...tap(RESET), ...flip("estopPressed")],
  mineconv: [...tap(START), wait(80), ...tap(STOP), { pw1Pulled: true }, ...tap(RESET), ...tap(START), { pw1Pulled: false }, ...tap(RESET), ...flip("pw2Pulled"), ...tap(RESET), { fault: "jam" }, ...tap(START), wait(600), ...tap(START)],
  dewater: [...tap(START), ...tap(ACK), ...tap(STOP)],
  ventfan: [...tap(START), ...tap(RESET), ...flip("fieldbus"), wait(60), { fault: "bearing" }, ...tap(START), wait(900), ...tap(START), ...tap(RESET), ...tap(STOP)],
  hoist: [...tap("call1"), ...tap("call2"), ...tap("call3"), ...tap("call1"), wait(400), ...tap("call3"), ...tap("call1"), ...tap("call3")],
};

/** Lessons that need a session of their own. */
const OWN_SESSIONS: Record<string, Act[]> = {
  "e-architecture": [...tap("scadaStart"), ...tap(STOP), ...tap(START), ...flip("keyOn"), ...flip("remoteReq")],
  "e-dcs": [...tap(START), ...tap(ACK), { inflow: 1 }, wait(600), { fault: "p1Trip" }, wait(5), ...tap(ACK), { mend: "p1Trip" }, ...tap(ACK), ...tap(STOP)],
  "e-batch": [...tap(STOP), ...tap(START), wait(20), ...tap(STOP), ...tap(START)],
  "e-alarm-mgmt": [...tap(START), ...tap(ACK), { fault: "p1Trip" }, wait(5), ...tap(ACK), ...tap(STOP)],
  "e-fat-sat": [...tap(START), ...tap(STOP), ...tap(START), { estopPressed: true }, ...tap(START), { estopPressed: false }, ...tap(START), { fault: "jam" }, wait(600), { mend: "jam" }, wait(30), ...tap(START), wait(5), ...tap(START), ...tap(STOP)],
  "e-structure": [...tap(START), wait(30), ...tap(START), ...tap(STOP), ...tap(STOP), { estopPressed: true }, ...tap(START), { estopPressed: false }, ...tap(START)],
  "e-upg-why": [...tap(START), wait(60), ...tap(START), ...tap(STOP), { fault: "oldFail" }, ...tap(START)],
  "e-upg-audit": [wait(60), ...tap(START), ...tap(STOP), { guardOpen: true }, ...tap(START), { guardOpen: false }, ...tap(START)],
  "e-upg-map": [wait(60), ...tap(START), ...tap(STOP), { cutover: 1 }, ...tap(START), ...tap(STOP), ...flip("guardOpen"), ...tap(START)],
  "e-upg-plan": [wait(60), ...tap(START), ...tap(STOP), { cutover: 1 }, ...flip("guardOpen"), wait(60), ...tap(START), ...tap(STOP), ...tap(START), ...flip("guardOpen"), ...tap(START)],
  "e-upg-cutover": [wait(60), { cutover: 2 }, ...tap(START), ...tap(STOP), { cutover: 1 }, ...tap(START), ...tap(STOP), wait(250), { cutover: 2 }, ...tap(START), ...tap(STOP), { guardOpen: true }, ...tap(START)],
  "a-comms": [...tap(START), wait(30), ...tap(STOP), ...flip("fieldbus"), wait(60), ...tap(START), { fault: "mainsLoss" }, wait(120), ...tap(START), ...tap(RESET), ...tap(START)],
  "e-remote-io": [...tap(START), ...tap("scadaStart"), ...tap(STOP), ...flip("keyOn"), ...flip("remoteReq")],
  "a-hmi": [...tap(START), ...tap(STOP), { level: 0.1 }, wait(5), ...tap(STOP)],
  "a-fault-finding": [...tap(START), ...tap(STOP), { estopPressed: true }, ...tap(START), { estopPressed: false }, { overloadTripped: true }, ...tap(START), { overloadTripped: false }, ...both(STOP, START), ...tap(AUX), { startPressed: true }, wait(60), ...tap(AUX), { startPressed: false }, ...tap(START), ...tap(AUX)],
  "e-opcua": [...tap("scadaStart"), ...tap(STOP), ...tap(START), ...flip("keyOn"), ...flip("remoteReq")],
  "e-cyber": [...tap("scadaStart"), ...tap("scadaStart"), ...tap(STOP), ...tap(START), ...tap("scadaStart"), ...tap("scadaStart"), ...tap("scadaStart"), ...tap(START), ...flip("keyOn")],
  "e-remote-access": [...flip("remoteReq"), { remoteReq: true }, { keyOn: true }, { remoteReq: false }, { keyOn: false }, { keyOn: true }, { remoteReq: true }, { remoteReq: false }, ...tap(START), ...tap("scadaStart")],
};

/** Everything the teacher says in a session on a real, moving machine. */
function live(l: (typeof lessons)[number], own: Remark[], session: Act[]) {
  const rig = rigFor(l.rig);
  const st = l.stOnly ? parseST(l.st!.join("\n")) : null;
  const program = st ? null : parseProgram(l.code.join("\n"));
  const options = l.rigOptions ?? {};
  const heard = new Set<Remark>();
  const faults: Record<string, boolean> = {};
  let memory: Memory = {};
  let p: PhysicalState = { ...rig.initial };
  const inputs = () => rig.readInputs(p, faults, options);
  const run = () => {
    memory = (st ? runST(st, { ...memory, ...inputs() }, 100) : scan(program!, { ...memory, ...inputs() }, 100)).memory;
    p = rig.step(p, faults, memory, 100);
  };
  for (const { wait: scans, fault, mend, ...act } of session as (Record<string, unknown> & { wait?: number; fault?: string; mend?: string })[]) {
    if (fault) faults[fault] = true;
    if (mend) faults[mend] = false;
    const before = p;
    p = { ...p, ...(act as Record<string, boolean>) };
    const events = eventsBetween(rig, { physical: before, faults, running: true }, { physical: p, faults, running: true });
    run();
    run();
    for (const e of events) {
      const r = chooseRemark(remarksFor(l.rig, own), e, new Set(), memory, inputs(), true);
      if (r) heard.add(r);
    }
    for (let k = 0; k < Number(scans ?? 0); k++) run();
  }
  return heard;
}

describe("what the teacher says about each lesson's program", () => {
  it("covers every lesson of every course", () => {
    expect(lessons.filter((l) => levelOfLesson(l.id) && !LESSON_REMARKS[l.id]).map((l) => l.id)).toEqual([]);
  });

  for (const [id, own] of Object.entries(LESSON_REMARKS)) {
    it(`${id}: every remark can happen, and lights up tags that are in the program`, () => {
      const l = lessons.find((x) => x.id === id)!;
      const rig = rigFor(l.rig);
      const session = OWN_SESSIONS[id] ?? SESSIONS[l.rig];
      const heard = session ? live(l, own, session) : new Set<Remark>();
      // The program as given, and, for a job, the finished one as well.
      for (const lines of [l.code, ...(l.mission ? [l.mission.start] : [])]) {
        const program = parseProgram(lines.join("\n"));
        let memory: Memory = {};
        let p: PhysicalState = { ...rig.initial };
        for (const act of PLAY) {
          const before = p;
          p = { ...p, ...(act as Record<string, boolean>) };
          const inputs = rig.readInputs(p, {}, l.rigOptions ?? {});
          for (let k = 0; k < Number(act.wait ?? 2); k++) memory = scan(program, { ...memory, ...inputs }, 100).memory;
          for (const e of eventsBetween(rig, { physical: before, faults: {}, running: true }, { physical: p, faults: {}, running: true })) {
            const r = chooseRemark(remarksFor(l.rig, own), e, new Set(), memory, inputs, true);
            if (r) heard.add(r);
          }
        }
      }
      const byFault = (r: Remark) => r.on.startsWith("fault:") || r.on === "run" || r.on === "stop";
      // A press nothing explains, or a branch drawn wrongly, is tested with the job itself.
      const wrongProgram = (r: Remark) => id === "foundations-2" && r.again;
      expect(own.filter((r) => !heard.has(r) && !byFault(r) && !wrongProgram(r)).map((r) => `${r.on}: ${r.say}`)).toEqual([]);
      const source = [...l.code, ...(l.mission?.start ?? [])].join("\n");
      expect(own.flatMap((r) => r.show ?? []).filter((t) => !source.includes(t))).toEqual([]);
    });
  }
});
