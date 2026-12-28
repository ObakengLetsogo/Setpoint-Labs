// What the teacher can say about each machine in any lesson, whatever program is running. A lesson's
// own remarks come first; these fill in behind them.

import type { RigId } from "./curriculum";
import { rigFor } from "@/rigs";
import type { Remark } from "./types";

/** Comes before everything else: with the PLC stopped, nothing a program would do can happen. */
const STOPPED: Remark = { on: "press:*", when: (m, i, r) => !r, say: "The PLC is on Stop, so it ignores the button. Switch it to Run first.", again: true };

const COMMON: Remark[] = [
  { on: "run", say: "The PLC is running. Again and again it reads the inputs, solves the program, and sets the outputs." },
  { on: "stop", say: "The PLC is on Stop. It has switched every output off, and it ignores the buttons until you run it again." },
  { on: "switch:estop", say: "The emergency stop is wired so that it cuts power itself. It does not wait for the program." },
  { on: "unswitch:estop", say: "The emergency stop is released. A safe machine stays off until someone starts it again." },
  { on: "stuck", say: "Take your time. Read the step again, and follow the green line on the ladder to see where it stops." },
];

/** One line for each fault a learner can put on a machine: what broke, and what to look for. */
const FAULTS: Record<string, string> = {
  "motor-starter:stuckStart": "The Start contact is now stuck closed. Press Stop, let go, and see what the motor does.",
  "motor-starter:brokenStop": "The wire to Stop is broken, so the PLC reads zero there all the time. Work out what that does to your program.",
  "motor-starter:jam": "The shaft is jammed. Start the motor and watch the current climb. The overload is about to do its job.",
  "star-delta:k2Welded": "The contacts of K2 have welded together, so it stays closed even with its coil off. Your interlock has to notice.",
  "star-delta:brokenStop": "The wire to Stop is broken. A good program treats that the same as someone pressing Stop.",
  "star-delta:jam": "The shaft is jammed. The motor cannot reach speed, so watch the current and the changeover.",
  "reversing:brokenStop": "The wire to Stop is broken. A good program treats that the same as someone pressing Stop.",
  "reversing:jam": "The shaft is jammed. Watch the current and wait for the overload.",
  "vsd:jam": "The fan is jammed. The drive will push harder to turn it, until it trips to protect itself.",
  "vsd:mainsLoss": "The mains supply to the drive has gone. Its display and its status word will tell you.",
  "ventfan:bearing": "A bearing is failing. Vibration rises long before the fan stops, which is your chance to act.",
  "conveyor:jam": "A product has jammed at the exit. The belt keeps moving and more arrive behind it. See how long your program takes to notice.",
  "conveyor:brokenStop": "The wire to Stop is broken. A good program treats that the same as someone pressing Stop.",
  "bottling:brokenStop": "The wire to Stop is broken. A good program treats that the same as someone pressing Stop.",
  "instruments:zeroErr": "The pressure transmitter's zero has shifted. Every reading is wrong by the same amount, even at rest.",
  "instruments:spanErr": "The pressure transmitter's span is wrong. It looks right near zero, and gets worse as pressure rises.",
  "instruments:ptSensor": "The pressure sensor has failed. A smart transmitter sends a current outside its normal range to say so.",
  "instruments:ftOpen": "The flow loop is open. No current can flow, and a healthy loop never drops below four milliamps.",
  "instruments:rtdBreak": "A wire to the temperature sensor is broken. See which way the reading jumps.",
  "legacy:oldFail": "The old PLC has failed. This is the day every plant with old equipment worries about.",
  "mcc:contactorFail": "The contactor's coil is open. The PLC gives the command, but the contactor never closes. Look for the missing feedback.",
  "mcc:phaseLoss": "One phase is lost. The motor pulls more current through the other two and overheats quickly.",
  "mcc:earthFault": "Current is leaking to earth. The protection relay sees it long before the fuse would.",
  "mcc:jam": "The conveyor is jammed. Watch the current and see how fast the relay reacts.",
  "mineconv:sway1": "The belt is running off to one side. The sway switch opens before the belt can tear itself on the frame.",
  "mineconv:slip2": "The belt is slipping. Its motor turns, but the belt cannot keep up, and the speed switch will see it.",
  "mineconv:jam": "Tramp steel has jammed the crusher. Its current climbs until the protection trips.",
  "pumps:p1Trip": "Pump one has tripped. The other pump should take over without being asked.",
  "pumps:p2Trip": "Pump two has tripped. The other pump should take over without being asked.",
  "pumps:lagFloatStuck": "The lag float is stuck down, so the PLC cannot see the water reach it. Watch the level, not only the float.",
  "dewater:noPrime1": "Pump one has lost its prime. It runs, but moves no water. Only the flow switch knows.",
  "hoist:slowFail": "The slow-down switch has failed. The skip will not be told to slow, so something else must catch it.",
  "pid:stiction": "The valve is sticking. It ignores small moves, then jumps, and the loop starts to swing.",
  "pid:noisyLt": "The level signal is noisy. Derivative action will chase every spike.",
  "pid:ftFail": "The flow transmitter reads low. The loop thinks there is no flow, so it keeps opening the valve.",
  "plantnet:linkDown": "The fibre is cut. The last level reading is still on the screen, but it is no longer true.",
  "plantnet:staleOK": "The gateway says all is well, but its data has stopped changing. Only a heartbeat shows the difference.",
  "plantnet:rogue": "An unknown device is writing to your PLC. Ask yourself what should have stopped it.",
  "pickplace:airLoss": "The air supply is lost. The cylinders stop where they are, and your program waits for a switch that never comes.",
  "pickplace:reedA": "The end switch on cylinder A has moved. The cylinder arrives, but the PLC is never told.",
  "pickplace:stuckB": "Cylinder B is sticking. A time limit on each step would catch this.",
  "tank:highFloatStuck": "The high float is stuck down. The tank can fill past it and the PLC will not know.",
  "tank:valveStuck": "The inlet valve is stuck open. The program closes it, and the level keeps rising.",
  "mixer:drainBlocked": "The drain is blocked. The sequence waits for an empty tank that never empties.",
  "safety:esShort": "One emergency stop channel is shorted. The other still works, and comparing the two finds the fault.",
  "safety:esBroken": "A wire on one emergency stop channel is broken. The two channels no longer agree, so the machine must stop.",
  "safety:doorBridged": "Someone has bridged the door switch. The guard is open and the machine thinks it is closed.",
  "safety:weldK2": "The contacts of K2 are welded. The feedback loop must stop the machine from starting again.",
  "traffic:loopFail": "The loop detector has failed. Cars are waiting, but the controller cannot see them.",
  "lift:doorStuck": "The door is stuck open. The car must not move, whoever is calling it.",
};

const RIG: Partial<Record<RigId, Remark[]>> = {
  "motor-starter": [{ on: "trip", say: "The overload has tripped. The motor drew too much current for too long, and the relay cut it off before the windings could burn." }],
};

/** Machines that share another machine's faults. */
const SAME: Partial<Record<RigId, RigId>> = { dewater: "pumps", ventfan: "vsd", sorting: "conveyor", hmi: "tank" };

export function faultLine(rig: RigId, key: string): string | undefined {
  const other = SAME[rig];
  return FAULTS[`${rig}:${key}`] ?? (other && FAULTS[`${other}:${key}`]);
}

const faultRemarks = (rig: RigId): Remark[] =>
  rigFor(rig).faults.flatMap((f) => {
    const say = faultLine(rig, f.key);
    return say ? [{ on: `fault:${f.key}`, say }] : [];
  });

export const remarksFor = (rig: RigId | undefined, own: Remark[] = []): Remark[] => [STOPPED, ...own, ...(rig ? [...(RIG[rig] ?? []), ...faultRemarks(rig)] : []), ...COMMON];

/** Every shared line, so each gets a recording. */
export const SHARED_LINES = [...new Set([...[STOPPED, ...COMMON, ...Object.values(RIG).flat()].map((r) => r.say), ...Object.values(FAULTS)])];
