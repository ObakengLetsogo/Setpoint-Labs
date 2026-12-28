// What the teacher says about each lesson's own program when the learner uses the machine. Lines about
// the machine itself (faults, trips, the PLC being stopped) are in remarks.ts and need no repeating here.
// Server only: this describes how paid lessons work.

import type { Remark } from "./types";

/** Reasons the motor cannot start that have nothing to do with the program. */
const BLOCKED: Remark[] = [
  { on: "press:start", when: (m, i) => !i.EStop_OK, say: "The emergency stop is still pressed. It cuts the wire to the motor's contactor, whatever the program says. Release it first.", again: true },
  { on: "press:start", when: (m, i) => !i.Overload_OK, say: "The overload has tripped, so the contactor has no power. Reset the overload first.", again: true },
];

export const LESSON_REMARKS: Record<string, Remark[]> = {
  "f-why": [
    ...BLOCKED,
    { on: "press:start", when: (m, i) => Boolean(m.Motor_Run) && !i.Stop_PB, say: "Start gives power a way in. The rung reads true, so the PLC turns the motor on. No relay was wired to do that.", show: ["Start_PB", "Motor_Run"] },
    { on: "release:start", when: (m) => Boolean(m.Motor_Run), say: "You let go, and it still runs. The rung also says, or already running, and that part is now true.", show: ["Motor_Run"] },
    { on: "press:stop", when: (m, i, r) => r && !m.Motor_Run, say: "Stop breaks the sentence. Not stopped is no longer true, so the motor goes off.", show: ["Stop_PB"] },
  ],
  "f-inside": [
    { on: "press:start", when: (m, i, r) => r, say: "The button puts twenty four volts on one input terminal. The program copies it to an output, and the run lamp lights.", show: ["Start_PB", "Run_Lamp"] },
    { on: "release:start", when: (m, i, r) => r, say: "The voltage is gone from the input, so the output goes off too. Nothing here remembers.", show: ["Start_PB"] },
    { on: "press:stop", when: (m, i, r) => r, say: "A different button, a different input, a different lamp. Each channel has its own wire and its own light.", show: ["Stop_PB", "Fault_Lamp"] },
    { on: "press:aux", when: (m, i, r) => r, say: "This one switches the beacon. If a lamp ever fails, compare the input light with the output light to see which side the fault is on.", show: ["Aux_PB", "Beacon"] },
  ],
  "f-symbols": [
    ...BLOCKED,
    { on: "press:start", when: (m, i) => Boolean(i.Stop_PB), say: "Stop is held, so the normally closed contact is open. Power ends there.", show: ["Stop_PB"] },
    { on: "press:start", when: (m) => Boolean(m.Motor_Run), say: "Both contacts pass power, so the coil turns on. Keep holding, and watch the timer count on rung four.", show: ["Start_PB", "Stop_PB", "Motor_Run"] },
    { on: "release:start", when: (m, i, r) => r && !m.Motor_Run, say: "The coil drops out, and the timer goes straight back to zero. An on delay timer only counts while its rung is true.", show: ["Motor_Run"] },
    { on: "press:aux", when: (m) => Boolean(m.Beacon), say: "That is a set coil. It turns the beacon on, and the beacon stays on after you let go.", show: ["Aux_PB", "Beacon"] },
    { on: "press:stop", when: (m, i, r) => r && !m.Beacon, say: "Stop feeds the reset coil. That is what turns a latched output off.", show: ["Stop_PB", "Beacon"] },
  ],
  "foundations-1": [
    ...BLOCKED,
    { on: "press:start", when: (m, i) => Boolean(i.Stop_PB) && !m.Motor_Run, say: "Start is closed, but Stop is held open. Contacts in a row must all pass power, so Stop wins.", show: ["Stop_PB"] },
    { on: "press:start", when: (m) => Boolean(m.Motor_Run), say: "The Start contact closes. Power runs from the left rail, through both contacts, to the coil. The coil starts the motor.", show: ["Start_PB", "Stop_PB", "Motor_Run"] },
    { on: "release:start", when: (m, i, r) => r && !m.Motor_Run && !i.Stop_PB, say: "The contact opens and the coil loses power. The motor coasts down, because nothing remembers that you pressed Start.", show: ["Start_PB"] },
    { on: "press:stop", when: (m, i, r) => r && Boolean(i.Start_PB) && !m.Motor_Run, say: "You are still holding Start, but Stop has broken the rung. Stop wins.", show: ["Stop_PB"] },
    { on: "press:stop", when: (m, i, r) => r && !m.Motor_Run, say: "The motor is already off. Look at the contact, though. It opens when you press, because it is normally closed.", show: ["Stop_PB"] },
  ],
  "f-scan": [
    { on: "fault:stuckStart", say: "Start is now held on for you, so both your hands are free to step the PLC one scan at a time.", show: ["Start_PB"] },
    ...BLOCKED,
    { on: "press:start", when: (m, i, r) => r, say: "At full speed the lamp and the motor seem to turn on together. The motor is really one scan late. Step through it to see.", show: ["Run_Lamp"] },
    { on: "release:start", when: (m, i, r) => r, say: "Again the lamp goes first, and the motor follows one scan later.", show: ["Run_Lamp", "Motor_Run"] },
    { on: "press:aux", when: (m, i, r) => r, say: "The input is read at the start of the scan, the rung is solved, and the output is written at the end. That is one whole scan.", show: ["Aux_PB", "Beacon"] },
    { on: "press:stop", when: (m, i, r) => r, say: "The PLC sees the Stop input, but no rung in this program uses it. An input does nothing until the program reads it." },
  ],
  "foundations-2": [
    ...BLOCKED,
    { on: "run", say: "The PLC is running. Ten times a second it reads the buttons, solves the rung, and sets the output." },
    { on: "press:start", when: (m, i) => Boolean(i.Stop_PB) && !m.Motor_Run, say: "Stop is held, so its contact is open. Power cannot get past it, and the motor stays off.", show: ["Stop_PB"] },
    { on: "press:start", when: (m) => Boolean(m.Motor_Run), say: "Start closes. Power passes Stop and reaches the coil, so the motor runs.", show: ["Start_PB", "Motor_Run"] },
    { on: "press:start", when: (m) => !m.Motor_Run, say: "Power does not reach the coil. Follow the green line and see where it ends.", again: true },
    { on: "release:start", when: (m, i, r) => r && !m.Motor_Run && !i.Stop_PB, say: "Start opens. Nothing else is holding the rung on, so the motor stops.", show: ["Start_PB"] },
    { on: "release:start", when: (m, i, r) => r && Boolean(m.Motor_Run), say: "Start is open again, but the motor keeps running. Power now goes through its own contact.", show: ["Motor_Run"] },
    { on: "press:stop", when: (m, i, r) => r && Boolean(m.Motor_Run), say: "Stop is pressed, but the motor is still running. Power is going around Stop as well, so your branch is too wide.", show: ["Stop_PB"], again: true },
    { on: "press:stop", when: (m, i, r) => r && !m.Motor_Run && !i.Start_PB, say: "Stop opens the rung. The coil loses power, and the fan slows to a stop.", show: ["Stop_PB"] },
    { on: "release:stop", when: (m, i, r) => r && !m.Motor_Run && !i.Start_PB, say: "Stop is closed again, but the motor stays off. It needs a new press of Start.", show: ["Start_PB"] },
    { on: "switch:estop", say: "The emergency stop cuts the wire to the contactor directly. It does not ask the PLC, so it works even if the program is wrong." },
    { on: "fault:brokenStop", say: "The wire to Stop is broken. The PLC now thinks Stop is never pressed. This is why real stop buttons are wired normally closed.", show: ["Stop_PB"] },
  ],
  "f-latch": [
    ...BLOCKED,
    { on: "press:start", when: (m, i) => Boolean(i.Stop_PB) && !m.Motor_Run, say: "Both are pressed. Rung one sets the motor, then rung two resets it. The last rung to write wins, so the motor stays off.", show: ["Stop_PB", "Motor_Run"] },
    { on: "press:start", when: (m) => Boolean(m.Motor_Run), say: "The set coil turns the motor bit on. From now on it stays on by itself.", show: ["Start_PB", "Motor_Run"] },
    { on: "release:start", when: (m) => Boolean(m.Motor_Run), say: "The rung is false now, but the motor runs on. A set coil never turns anything off.", show: ["Motor_Run"] },
    { on: "press:stop", when: (m, i, r) => r && Boolean(i.Start_PB), say: "Both are pressed, and the motor goes off. The reset rung comes second, so it has the last word.", show: ["Stop_PB", "Motor_Run"] },
    { on: "press:stop", when: (m, i, r) => r && !m.Motor_Run, say: "Stop makes the reset rung true, and that clears the motor bit. Only a reset can do it.", show: ["Stop_PB", "Motor_Run"] },
    { on: "trip", say: "The overload has tripped, and the reset rung sees that as well. Now the motor cannot start again by itself when the overload is reset.", show: ["Overload_OK", "Motor_Run"] },
  ],
  "f-jog": [
    ...BLOCKED,
    { on: "press:aux", when: (m, i) => Boolean(i.Stop_PB) && !m.Motor_Run, say: "Stop is held, and it is in the motor rung too. Stop beats jog.", show: ["Stop_PB"] },
    { on: "press:aux", when: (m) => Boolean(m.Motor_Run) && !m.Run_Seal, say: "This is a jog. Power goes straight to the motor rung, and the seal is kept off, so nothing holds it in.", show: ["Aux_PB", "Motor_Run"] },
    { on: "release:aux", when: (m, i, r) => r && !m.Motor_Run, say: "You let go, and it stops. That is what you want when you are lining up a machine by hand.", show: ["Aux_PB"] },
    { on: "press:start", when: (m) => Boolean(m.Run_Seal), say: "Start sets the seal bit, and the seal bit runs the motor. This is normal running.", show: ["Run_Seal", "Motor_Run"] },
    { on: "release:start", when: (m) => Boolean(m.Run_Seal), say: "The seal holds, so the motor keeps running without your hand on the button.", show: ["Run_Seal"] },
    { on: "press:stop", when: (m, i, r) => r && !m.Motor_Run, say: "Stop breaks both rungs, so it ends a jog and a run in the same way.", show: ["Stop_PB"] },
  ],
  "foundations-3": [
    { on: "press:start", when: (m, i) => !i.EStop_OK, say: BLOCKED[0].say, again: true },
    { on: "press:start", when: (m, i) => !i.Overload_OK, say: "The overload contact is open, so the rung stays false whatever you press. Clear the cause, then reset the overload.", show: ["Overload_OK"], again: true },
    { on: "press:start", when: (m) => Boolean(m.Motor_Run), say: "Power passes the overload contact on its way to the coil. While the motor is healthy, that contact stays closed.", show: ["Overload_OK", "Motor_Run"] },
    { on: "press:stop", when: (m, i, r) => r && !m.Motor_Run && Boolean(i.Overload_OK), say: "A normal stop. The fault lamp stays off, because nothing is wrong.", show: ["Stop_PB"] },
    { on: "trip", say: "The overload has tripped. Its contact opens, the seal drops, and the fault lamp comes on. The motor is protected.", show: ["Overload_OK", "Fault_Lamp"] },
  ],
};
