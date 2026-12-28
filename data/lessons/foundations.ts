import type { LessonContent } from "../types";
import { IO } from "./io";

export const FOUNDATIONS: Record<string, LessonContent> = {
  "foundations-1": {
    difficulty: "beginner",
    checkpoint: { steps: [(m) => Boolean(m.Motor_Run)], message: "motor ran from the Start button" },
    summary:
      "Every ladder program is built from a few symbols. A contact asks a question about an input, a coil acts on the answer. Hold Start and the motor runs. Let go and it stops.",
    facts: [
      { icon: "press", text: "Press and hold the green Start button in the scene." },
      { icon: "watch", text: "Watch the rung light up green as power flows left to right." },
      { icon: "bolt", text: "Release it. With no memory in the logic, the motor coasts to a stop." },
    ],
    io: [IO.start, IO.stop, IO.run],
    steps: [
      { line: 1, text: "XIC(Start_PB) is a normally open contact. It passes power while Start is pressed." },
      { line: 1, text: "XIO(Stop_PB) is a normally closed contact. It passes power while Stop is NOT pressed." },
      { line: 1, text: "OTE(Motor_Run) is the coil. It is on exactly while the rung is true, so the motor only runs while you hold Start." },
    ],
    code: ["// Hold Start to run. Nothing remembers the press yet.", "RUNG 1: XIC(Start_PB) XIO(Stop_PB) OTE(Motor_Run)"],
    specs: [
      { label: "Rungs", value: "1" },
      { label: "Instructions", value: "XIC · XIO · OTE" },
      { label: "Scan time", value: "100 ms" },
      { label: "Level", value: "Beginner" },
    ],
  },
  "foundations-2": {
    difficulty: "beginner",
    checkpoint: { steps: [(m, i) => Boolean(m.Motor_Run) && !i.Start_PB], message: "motor kept running after Start was released" },
    mission: {
      job: "The extraction fan in the paint shop only runs while someone stands there holding Start. The painters need both hands. Make one tap enough, and make sure Stop still stops it.",
      start: ["// Paint shop extraction fan", "RUNG 1: XIC(Start_PB) AND XIO(Stop_PB) OTE(Motor_Run)"],
      objectives: [
        {
          title: "See the problem",
          text: "Switch the PLC to Run. Hold the green Start button, then let go, and watch the rung and the motor.",
          hints: ["The Run switch is at the top right.", "Press and hold Start under the machine. The rung turns green while power flows through it, and goes dark the moment you let go."],
          when: [(m, i) => Boolean(m.Motor_Run) && Boolean(i.Start_PB), (m, i) => !m.Motor_Run && !i.Start_PB],
          done: "Start is a momentary button. When it opens, nothing else is holding the rung on.",
        },
        {
          title: "Make the motor remember",
          text: "Give power a second way past Start, one that is closed whenever the motor is already running. Then tap Start once and let go.",
          hints: [
            "You need a second path around Start, not another contact after it. That is a branch.",
            "Pick the normally open contact, then drop it on the dashed line under Start_PB.",
            "Give the new contact the tag Motor_Run. The output now holds its own rung on.",
          ],
          when: [(m, i) => Boolean(m.Motor_Run) && Boolean(i.Start_PB), (m, i) => Boolean(m.Motor_Run) && !i.Start_PB],
          done: "That is a seal-in. The motor's own bit carries power after your finger leaves the button.",
        },
        {
          title: "Prove that Stop still works",
          text: "With the motor running, tap Stop. It must stop, and stay stopped after you let go.",
          hints: ["If the motor will not stop, your branch goes around Stop as well. It should go around Start only.", "Stop belongs after the branch, in series, so it can break both paths."],
          when: [(m, i) => Boolean(m.Motor_Run) && !i.Start_PB, (m, i) => !m.Motor_Run && Boolean(i.Stop_PB), (m, i) => !m.Motor_Run && !i.Stop_PB && !i.Start_PB],
          done: "Stop broke the seal, so there was nothing left to hold the rung on.",
        },
        {
          title: "Prove that Stop wins",
          text: "Hold Stop and press Start at the same time. On a real panel this has to be safe: the motor must not run.",
          hints: ["Use the pin beside Stop to keep it held down, then press Start.", "On a keyboard, hold 2 and press 1."],
          when: [(m, i) => Boolean(i.Start_PB) && Boolean(i.Stop_PB) && !m.Motor_Run],
          done: "Stop has priority because it is in series with everything else.",
        },
      ],
      remarks: [
        { on: "run", say: "The PLC is running. Ten times a second it reads the buttons, solves the rung, and sets the output." },
        { on: "press:start", when: (m, i, r) => !r, say: "The PLC is on Stop, so it ignores the button. Switch it to Run first.", again: true },
        { on: "press:start", when: (m, i) => !i.EStop_OK, say: "The emergency stop is still pressed. It cuts the wire to the motor's contactor, whatever the program says. Release it first.", again: true },
        { on: "press:start", when: (m, i) => !i.Overload_OK, say: "The overload has tripped, so the contactor has no power. Reset the overload first.", again: true },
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
    },
    summary:
      "A momentary button can keep a motor running if the logic remembers it. A branch around Start, driven by the output itself, holds the rung true after you let go. This one pattern is in almost every motor panel.",
    facts: [
      { icon: "press", text: "Tap Start once. The motor keeps running after you release it." },
      { icon: "watch", text: "See the lower branch take over, carrying power through Run_Seal." },
      { icon: "bolt", text: "Tap Stop. It is in series, so it always breaks the seal." },
    ],
    io: [IO.start, IO.stop, IO.seal, IO.run, IO.runLamp],
    steps: [
      { line: 2, text: "XIC(Start_PB) OR XIC(Run_Seal) puts a branch around Start. Either path can power the rung." },
      { line: 2, text: "XIO(Stop_PB) sits in series after the branch, so Stop always wins." },
      { line: 2, text: "OTE(Run_Seal) writes the memory bit. On the next scan it holds the branch closed." },
      { line: 3, text: "XIC(Run_Seal) drives the contactor and the green lamp together." },
    ],
    code: [
      "// Tap Start once. The seal keeps the motor running.",
      "RUNG 1: XIC(Start_PB) OR XIC(Run_Seal) AND XIO(Stop_PB) OTE(Run_Seal)",
      "RUNG 2: XIC(Run_Seal) OTE(Motor_Run) OTE(Run_Lamp)",
    ],
    specs: [
      { label: "Rungs", value: "2" },
      { label: "Pattern", value: "Seal-in" },
      { label: "Memory bits", value: "1 · M0.0" },
      { label: "Level", value: "Beginner" },
    ],
  },
  "foundations-3": {
    difficulty: "beginner",
    checkpoint: {
      steps: [(m, i) => !i.Overload_OK && !m.Motor_Run && Boolean(m.Fault_Lamp)],
      message: "overload trip stopped the motor and lit the fault lamp",
    },
    summary:
      "A breaker protects cables from short circuits, but a motor that works too hard heats up slowly. The thermal overload relay watches the current and trips before the windings burn. Its contact is normally closed, so a trip, or a broken wire, stops the motor.",
    facts: [
      { icon: "press", text: "Start the motor, then click the motor and jam its shaft." },
      { icon: "watch", text: "Current climbs, the overload heats and trips after a few seconds." },
      { icon: "shield", text: "The red lamp lights. Reset the overload before you can restart." },
    ],
    io: [IO.start, IO.stop, IO.ol, IO.seal, IO.run, IO.runLamp, IO.faultLamp],
    steps: [
      { line: 2, text: "XIC(Overload_OK) is in series with the seal. A tripped overload opens it and the seal drops at once." },
      { line: 2, text: "Holding Start does nothing while the overload is tripped. The contact is still open." },
      { line: 4, text: "XIO(Overload_OK) lights the fault lamp whenever the relay has tripped." },
    ],
    code: [
      "// Jam the motor shaft to trip the overload.",
      "RUNG 1: (XIC(Start_PB) OR XIC(Run_Seal)) AND XIO(Stop_PB) AND XIC(Overload_OK) OTE(Run_Seal)",
      "RUNG 2: XIC(Run_Seal) OTE(Motor_Run) OTE(Run_Lamp)",
      "RUNG 3: XIO(Overload_OK) OTE(Fault_Lamp)",
    ],
    specs: [
      { label: "Rungs", value: "3" },
      { label: "Pattern", value: "Fail-safe trip" },
      { label: "Trip class", value: "Class 10" },
      { label: "Level", value: "Beginner" },
    ],
  },
};
