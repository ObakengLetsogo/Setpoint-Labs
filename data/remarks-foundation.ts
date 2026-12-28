// The teacher's lines for the paid Foundation lessons. See lesson-remarks.ts. Conditions are sent to
// the browser as source, so each one may read only its own arguments.

import type { Remark } from "./types";

type When = NonNullable<Remark["when"]>;

const RUN: When = (m, i, r) => r;
const ON: When = (m) => Boolean(m.Motor_Run);
const OFF: When = (m, i, r) => r && !m.Motor_Run;
const SEALED: When = (m) => Boolean(m.Run_Seal);
const NO_ESTOP: When = (m, i) => !i.EStop_OK;
const NO_OVERLOAD: When = (m, i) => !i.Overload_OK;
const NO_STOP_SIGNAL: When = (m, i) => !i.Stop_PB;
const PROCESS_ON: When = (m) => Boolean(m.Run_Lamp);
const PROCESS_OFF: When = (m, i, r) => r && !m.Run_Lamp;

/** Reasons the motor cannot start that have nothing to do with the program. */
export const BLOCKED: Remark[] = [
  { on: "press:start", when: NO_ESTOP, say: "The emergency stop is still pressed. It cuts the wire to the motor's contactor, whatever the program says. Release it first.", again: true },
  { on: "press:start", when: NO_OVERLOAD, say: "The overload has tripped, so the contactor has no power. Reset the overload first.", again: true },
];

const UNUSED_START: Remark = { on: "press:start", when: RUN, say: "The PLC sees Start, but no rung in this program reads it. Nothing happens." };

export const FOUNDATION_REMARKS: Record<string, Remark[]> = {
  "f-bits": [
    { on: "press:aux", when: (m) => Number(m.Count) >= 4, say: "The count has reached four, so the compare is true and the beacon lights. A number has become a single bit again.", show: ["Beacon"] },
    { on: "press:aux", when: RUN, say: "One press adds one to the word. The one shot passes for a single scan, however long you hold the button.", show: ["Aux_PB", "Aux_OS"] },
    { on: "press:stop", when: (m, i, r) => r && Number(m.Count) === 0, say: "The move writes zero over the whole word, and the count is gone.", show: ["Stop_PB"] },
    UNUSED_START,
  ],
  "f-types": [
    ...BLOCKED,
    { on: "press:start", when: ON, say: "Start is one bit, on or off. The motor current is a number, and it jumps now because a motor draws the most while it speeds up.", show: ["Start_PB", "Motor_Run"] },
    { on: "press:stop", when: OFF, say: "The current falls away, and the scaled value follows it. The PLC does that division again on every scan.", show: ["Stop_PB"] },
  ],
  "f-tags": [
    ...BLOCKED,
    { on: "press:start", when: SEALED, say: "Only one thing turned on here, the memory bit. The motor and the lamp each read that bit.", show: ["Run_Seal", "Motor_Run", "Run_Lamp"] },
    { on: "release:start", when: SEALED, say: "The memory bit holds itself on. It has no terminal and no wire. It lives inside the PLC.", show: ["Run_Seal"] },
    { on: "press:stop", when: OFF, say: "Clear one bit, and everything that reads it goes off too.", show: ["Run_Seal"] },
  ],
  "f-buttons": [
    { on: "press:start", when: NO_STOP_SIGNAL, say: "The Stop input reads zero, so the rung cannot come true. Either Stop is pressed, or its wire is broken. The PLC treats both the same.", show: ["Stop_PB"], again: true },
    ...BLOCKED,
    { on: "press:start", when: ON, say: "Stop reads one while nobody touches it, so its contact passes power. The motor starts.", show: ["Stop_PB", "Motor_Run"] },
    { on: "press:stop", when: OFF, say: "Pressing Stop takes the signal away. The input drops to zero, and the rung breaks.", show: ["Stop_PB"] },
    { on: "fault:brokenStop", say: "The wire is broken, so the input reads zero, just as if Stop were pressed. The motor stops. That is what failing safe means.", show: ["Stop_PB"] },
  ],
  "f-sensors": [
    { on: "press:start", when: NO_ESTOP, say: "The emergency stop is pressed, and this rung checks it. The belt stays off.", show: ["EStop_OK"], again: true },
    { on: "press:start", when: (m) => Boolean(m.Belt_Run), say: "The belt runs. Each carton that breaks the beam at the exit gives one short signal, and the counter adds one.", show: ["Belt_Run", "PE_Exit"] },
    { on: "press:stop", when: (m, i, r) => r && !m.Belt_Run, say: "Stop does two jobs here. It stops the belt, and it clears the count.", show: ["Stop_PB", "Belt_Run", "Parts"] },
  ],
  "f-relays": [
    ...BLOCKED,
    { on: "press:start", when: ON, say: "The PLC has switched the contactor's coil on. That is only a command. The run lamp waits for current, which proves the contacts really closed.", show: ["Motor_Run", "Run_Lamp"] },
    { on: "press:stop", when: OFF, say: "The coil lets go, a spring opens the contacts, and the current stops.", show: ["Motor_Run"] },
  ],
  "f-ton": [
    ...BLOCKED,
    { on: "press:start", when: (m) => Boolean(m.Start_Req) && !m.Motor_Run, say: "The motor does not move yet. The beacon warns people first, while the timer counts three seconds.", show: ["Start_Req", "Warn_T", "Beacon"] },
    { on: "press:start", when: ON, say: "The timer has already finished, so pressing Start again changes nothing.", show: ["Warn_T"] },
    { on: "press:stop", when: OFF, say: "Stop drops the request, and the timer goes back to zero. The next start gets the full warning again.", show: ["Start_Req", "Warn_T"] },
  ],
  "f-tof": [
    ...BLOCKED,
    { on: "press:start", when: ON, say: "The motor and the lamp come on together. An off delay timer switches on at once. It only delays switching off.", show: ["Coast_T", "Run_Lamp"] },
    { on: "press:stop", when: OFF, say: "The motor is off, but the lamp stays lit for five seconds. The shaft is still turning, and the lamp says keep your hands away.", show: ["Coast_T", "Run_Lamp"] },
  ],
  "f-flasher": [
    { on: "trip", when: RUN, say: "The overload contact opened, and the alarm is latched. A flashing lamp means a new fault that nobody has seen yet.", show: ["Alarm", "Fault_Lamp"] },
    { on: "press:aux", when: (m) => Boolean(m.Alarm) && Boolean(m.Alarm_Ack), say: "You have acknowledged it. The beacon goes quiet, and the lamp turns steady because the fault is still there.", show: ["Alarm_Ack", "Fault_Lamp"] },
    { on: "press:aux", when: RUN, say: "Nothing is left to acknowledge. If an old alarm was waiting for you, that press cleared it.", show: ["Alarm_Ack"] },
    ...BLOCKED,
    { on: "press:start", when: ON, say: "The motor is running with a steady lamp, so all is well. Trip the overload to see the alarm.", show: ["Run_Lamp"] },
    { on: "press:stop", when: OFF, say: "A normal stop raises no alarm. Alarms are for things nobody asked for.", show: ["Stop_PB"] },
  ],
  "f-counters": [
    ...BLOCKED,
    { on: "press:start", when: SEALED, say: "The seal goes from off to on, and the counter adds one. However long the motor runs, that is still one start.", show: ["Run_Seal", "Starts"] },
    { on: "press:stop", when: OFF, say: "The motor stops, but the counter keeps its number until something resets it.", show: ["Starts"] },
    { on: "press:aux", when: SEALED, say: "The motor is running, so the reset is blocked. Nobody can clear the service count in the middle of a run.", show: ["Aux_PB", "Run_Seal"] },
    { on: "press:aux", when: OFF, say: "The motor is off, so the reset works. The count goes back to zero.", show: ["Aux_PB", "Starts"] },
  ],
  "f-compare": [
    ...BLOCKED,
    { on: "press:start", when: ON, say: "Watch the current. It passes both limits for a moment while the motor speeds up. The two second timer is there to ignore that.", show: ["High_T", "Beacon"] },
    { on: "press:stop", when: OFF, say: "The motor stops, and the run time stops counting. The total is kept.", show: ["Run_Seal"] },
    { on: "press:aux", when: SEALED, say: "AUX resets the trip only when the motor is stopped. While it runs, this contact is open.", show: ["Run_Seal"] },
    { on: "press:aux", when: OFF, say: "The motor is stopped, so AUX can clear a high current trip. Find the cause before you start again.", show: ["High_Trip"] },
  ],
  "f-edge": [
    { on: "press:aux", when: NO_ESTOP, say: "The emergency stop is pressed. The program may accept your tap, but the contactor has no power.", again: true },
    { on: "press:aux", when: NO_OVERLOAD, say: "The overload has tripped, and that keeps the run command reset. Your tap cannot win.", show: ["Overload_OK", "Run_Cmd"], again: true },
    { on: "press:aux", when: (m) => Boolean(m.Run_Cmd), say: "The one shot gave a single scan. The motor was off at that moment, so the tap turned it on.", show: ["Aux_OS", "Run_Cmd"] },
    { on: "press:aux", when: (m, i, r) => r && !m.Run_Cmd && !i.Stop_PB, say: "It is the same button, but this time the motor was running. The tap turned it off.", show: ["Aux_OS", "Run_Cmd"] },
    { on: "release:aux", when: RUN, say: "Letting go does nothing. The program reacts only to the moment you press.", show: ["Aux_OS"] },
    { on: "press:stop", when: OFF, say: "Stop resets the command directly. It needs no one shot, and it always works.", show: ["Stop_PB", "Run_Cmd"] },
    { on: "press:start", when: RUN, say: "This program does not read Start. AUX starts and stops the motor by itself." },
  ],
  "f-estop": [
    { on: "switch:estop", when: (m) => Boolean(m.EStop_Latched), say: "The contactor lost power directly, through its own wire. The program also latches the event, so that letting go cannot restart anything.", show: ["EStop_OK", "EStop_Latched"] },
    { on: "unswitch:estop", when: (m) => Boolean(m.EStop_Latched), say: "The button is released, but the latch is still set. Someone has to reset it on purpose.", show: ["EStop_Latched"] },
    ...BLOCKED,
    { on: "press:start", when: (m) => Boolean(m.EStop_Latched), say: "The latch is still set, so Start is blocked. Press AUX first.", show: ["EStop_Latched"], again: true },
    { on: "press:start", when: ON, say: "The latch is clear, so its contact passes power and the motor starts.", show: ["EStop_Latched", "Motor_Run"] },
    { on: "press:aux", when: NO_ESTOP, say: "You cannot reset while the emergency stop is still pressed. The program checks that first.", show: ["EStop_OK"], again: true },
    { on: "press:aux", when: RUN, say: "AUX clears the latch, and the fault lamp goes out. It does not start the motor. That takes its own press of Start.", show: ["EStop_Latched", "Fault_Lamp"] },
  ],
  "f-safe-stop": [
    { on: "press:start", when: NO_STOP_SIGNAL, say: "No signal is coming from Stop, so the rung stays false. The PLC cannot tell a pressed button from a broken wire, and it takes no chances.", show: ["Stop_PB"], again: true },
    ...BLOCKED,
    { on: "press:start", when: ON, say: "Power passes three healthy signals before it reaches the coil. Lose any one of them, and the motor stops.", show: ["Stop_PB", "Overload_OK", "EStop_OK"] },
    { on: "press:stop", when: OFF, say: "Pressing Stop removes the signal. The motor stops, and the lamp shows that the stop circuit is open.", show: ["Stop_PB", "Fault_Lamp"] },
    { on: "fault:brokenStop", say: "The wire broke, and the motor stopped by itself. With a normally open Stop, you would have found out only when you needed it.", show: ["Stop_PB", "Fault_Lamp"] },
  ],
  "f-pneu-air": [
    { on: "press:start", when: (m, i) => !i.Air_OK, say: "There is no air pressure, and the program checks for it. The valve is never switched.", show: ["Air_OK"], again: true },
    { on: "press:start", when: (m) => Boolean(m.A_Out), say: "The solenoid shifts the valve, and air pushes the cylinder out. The lamp waits for the reed switch, because that proves it arrived.", show: ["A_Extend", "A_End"] },
    { on: "press:stop", when: (m, i, r) => r && !m.A_Out, say: "The solenoid is off. A spring pushes the valve back, and air sends the cylinder home.", show: ["A_Out", "A_Extend"] },
    { on: "unswitch:frl", say: "The air is off. The PLC can still switch the valve, but nothing would move." },
    { on: "switch:frl", say: "The air is back. Cylinders can move as soon as pressure returns, so on a real machine you stand clear first." },
  ],
  "f-pneu-seq": [
    { on: "press:start", when: (m, i) => !i.Air_OK, say: "The first rung checks the air, and there is none. The step stays at zero.", show: ["Air_OK"], again: true },
    { on: "press:start", when: (m) => Number(m.Step) === 1, say: "The air is on, a part is waiting, and both cylinders are home. Step one begins, and cylinder A pushes the part under the press.", show: ["A_Extend"] },
    { on: "press:stop", when: (m, i, r) => r && Number(m.Step) === 0, say: "Stop puts the step number back to zero. The sequence has forgotten where it was, so check that both cylinders are home before the next start.", show: ["Stop_PB"] },
    { on: "unswitch:frl", say: "The air is off. A sequence that waits for an end switch will now wait forever, unless it has a time limit." },
  ],
  "f-hmi-what": [
    { on: "press:hmiStart", when: PROCESS_ON, say: "Your touch wrote one bit into the PLC, and the program did the rest. The screen itself controls nothing.", show: ["HMI_Start", "Run_Lamp"] },
    { on: "press:hmiStop", when: PROCESS_OFF, say: "The screen's stop bit breaks the same rung that the panel button does.", show: ["HMI_Stop", "Run_Lamp"] },
    { on: "press:start", when: PROCESS_ON, say: "This is the button on the panel, on a wire of its own. It enters the same rung beside the screen's bit.", show: ["Start_PB", "HMI_Start"] },
    { on: "press:stop", when: PROCESS_OFF, say: "The panel Stop is wired to an input, so it works even if the screen has frozen.", show: ["Stop_PB"] },
  ],
  "f-hmi-screen": [
    { on: "press:hmiStart", when: (m) => Number(m.Status) === 1, say: "The process is on and the inlet is open, so status becomes one. The screen turns that number into words for the operator.", show: ["Run_Lamp", "Inlet_Valve"] },
    { on: "press:hmiStop", when: PROCESS_OFF, say: "Only the first move is still true, so status goes back to zero.", show: ["HMI_Stop"] },
    { on: "press:start", when: PROCESS_ON, say: "The status number changes the same way when you start from the panel. The screen shows what the process is doing, whoever started it.", show: ["Start_PB"] },
    { on: "press:stop", when: PROCESS_OFF, say: "The process stops, and the number on the screen follows on the next scan.", show: ["Stop_PB"] },
  ],
  "f-hmi-alarms": [
    { on: "press:hmiAck", when: (m) => Boolean(m.Alarm_Active), say: "You have told the system that you saw it. The alarm stays on the screen until the level comes down.", show: ["Alarm_Acked", "Alarm_Active"] },
    { on: "press:hmiAck", when: RUN, say: "There is no alarm to acknowledge. Make the inlet valve stick, and give the level time to climb.", show: ["Alarm_Active"] },
    { on: "press:hmiStart", when: PROCESS_ON, say: "The tank fills until the high float closes the inlet. The alarm sits above that, for the day the valve does not obey.", show: ["Inlet_Valve", "Float_High"] },
    { on: "press:hmiStop", when: PROCESS_OFF, say: "The process stops. An alarm that is already raised stays raised, because stopping does not fix its cause.", show: ["HMI_Stop"] },
    { on: "fault:valveStuck", say: "The inlet valve is stuck open. Watch the level pass the float and keep rising. Two seconds above the limit, the alarm comes.", show: ["Hi_T"] },
  ],
  "w-schematics": [
    ...BLOCKED,
    { on: "press:start", when: ON, say: "On the drawing, S1 has closed. The signal passes S2, F2 and S0, and the PLC pulls K1 in.", show: ["Start_PB", "Stop_PB", "Overload_OK", "EStop_OK"] },
    { on: "release:start", when: ON, say: "S1 is open again. K1 stays in through the seal, which is in the program and not on the drawing.", show: ["Run_Seal"] },
    { on: "press:stop", when: OFF, say: "S2 breaks the signal. K1 drops out, and the lamp H1 goes off.", show: ["Stop_PB"] },
  ],
  "w-power-control": [
    ...BLOCKED,
    { on: "press:start", when: ON, say: "The button carries only twenty four volts. That small signal pulls in the contactor, and the contactor switches the four hundred volts to the motor.", show: ["Motor_Run"] },
    { on: "press:stop", when: OFF, say: "The control circuit opens first, then the contactor cuts the power circuit. Your finger is never near the high voltage.", show: ["Stop_PB", "Motor_Run"] },
  ],
  "w-terminals": [
    { on: "press:start", when: NO_STOP_SIGNAL, say: "The Stop input reads zero, so the rung is broken. Release Stop, or check its two terminals for a loose wire.", show: ["Stop_PB"], again: true },
    ...BLOCKED,
    { on: "press:start", when: ON, say: "Start closes terminals thirteen and fourteen, its normally open pair. Its input goes to one.", show: ["Start_PB"] },
    { on: "press:stop", when: OFF, say: "Stop opens terminals eleven and twelve, its normally closed pair. Its input goes to zero.", show: ["Stop_PB"] },
  ],
  "w-isolation": [
    { on: "switch:estop", when: (m) => Boolean(m.Locked), say: "Treat this as your isolator. The power is off, and the program is locked out. On site, your padlock and tag go on now.", show: ["Locked"] },
    { on: "unswitch:estop", when: (m) => Boolean(m.Locked), say: "The power is back, and nothing moves. A machine must never start just because someone closed an isolator.", show: ["Locked"] },
    { on: "press:start", when: NO_ESTOP, say: "It is isolated. Trying Start is a good habit, though. It helps prove that you isolated the right machine.", show: ["Locked"] },
    ...BLOCKED.slice(1),
    { on: "press:start", when: (m) => Boolean(m.Locked), say: "The machine is still locked out. Reset it with AUX, once everyone is clear.", show: ["Locked"], again: true },
    { on: "press:start", when: ON, say: "The lockout is clear, so the motor starts normally.", show: ["Locked", "Motor_Run"] },
    { on: "press:aux", when: NO_ESTOP, say: "The reset is refused while the isolator is open.", show: ["EStop_OK"], again: true },
    { on: "press:aux", when: RUN, say: "The lockout is reset, and the beacon goes out. The motor still waits for Start.", show: ["Locked", "Beacon"] },
  ],
  "w-protection": [
    ...BLOCKED,
    { on: "press:start", when: ON, say: "The starting current goes above the limit for a moment, and the timer begins to count. The current falls before two seconds are up, so nothing trips.", show: ["OC_T"] },
    { on: "press:aux", when: ON, say: "You cannot reset the protection while the motor runs.", show: ["Motor_Run"] },
    { on: "press:aux", when: OFF, say: "AUX clears an overcurrent trip. Do it after you have found the cause, never before.", show: ["Overcurrent"] },
    { on: "press:stop", when: OFF, say: "This was a normal stop, so the fault lamp stays as it was.", show: ["Stop_PB"] },
  ],
  "w-cables": [
    { on: "press:start", when: NO_STOP_SIGNAL, say: "Nothing is coming back from the Stop cable, so the motor cannot start.", show: ["Stop_PB"], again: true },
    ...BLOCKED,
    { on: "press:start", when: ON, say: "The Stop cable carries a signal all the time it is healthy. That is how the PLC knows the cable is still there.", show: ["Stop_PB", "Motor_Run"] },
    { on: "press:stop", when: OFF, say: "A quick press stops the motor, but the lamp stays off. Hold it for three seconds, and the program decides that the cable must be broken.", show: ["Open_T", "Fault_Lamp"] },
    { on: "fault:brokenStop", say: "The cable is cut. The motor stops now, and in three seconds the fault lamp tells the electrician where to look.", show: ["Stop_PB", "Open_T"] },
  ],
  "w-wiring-io": [
    { on: "press:start", when: ON, say: "Start and AUX together pull the contactor in. It is tested last, because it is the one that moves a machine.", show: ["Start_PB", "Aux_PB", "Motor_Run"] },
    { on: "press:aux", when: ON, say: "Start and AUX together pull the contactor in. It is tested last, because it is the one that moves a machine.", show: ["Start_PB", "Aux_PB", "Motor_Run"] },
    { on: "press:start", when: RUN, say: "Start lights the run lamp. One press has tested the button, both wires, the input and the output.", show: ["Start_PB", "Run_Lamp"] },
    { on: "press:stop", when: RUN, say: "Stop lights the fault lamp. If a different lamp came on, you would have found two crossed wires.", show: ["Stop_PB", "Fault_Lamp"] },
    { on: "press:aux", when: RUN, say: "AUX turns the beacon on. Tick it on your sheet.", show: ["Aux_PB", "Beacon"] },
    { on: "switch:estop", when: RUN, say: "The emergency stop input went to zero, and the beacon shows it. That contact is closed when healthy, so the program looks for it to open.", show: ["EStop_OK", "Beacon"] },
  ],
  "w-multimeter": [
    { on: "press:start", when: NO_STOP_SIGNAL, say: "The PLC gets no signal from Stop. Take the meter, and follow the twenty four volts until it disappears.", show: ["Stop_PB"], again: true },
    ...BLOCKED,
    { on: "press:start", when: ON, say: "The motor runs, so the whole path is good. Starting the machine is the last part of any repair.", show: ["Stop_PB", "Motor_Run"] },
    { on: "press:stop", when: OFF, say: "While you hold Stop, the meter would read zero volts at the input. That is the button working, not a fault.", show: ["Stop_PB"] },
    { on: "fault:brokenStop", say: "There is now a break somewhere between the supply and the input. The meter will find it. Start where you know there is voltage.", show: ["Stop_PB"] },
  ],
  "w-loop-check": [
    { on: "press:start", when: NO_ESTOP, say: "The run lamp still answers, so the Start loop is good. The motor cannot bump while the emergency stop is pressed.", show: ["Run_Lamp", "EStop_OK"] },
    { on: "press:start", when: ON, say: "Both hands are on, so the motor bumps. Look at the direction, then let go.", show: ["Start_PB", "Aux_PB", "Motor_Run"] },
    { on: "press:aux", when: ON, say: "Both hands are on, so the motor bumps. Look at the direction, then let go.", show: ["Start_PB", "Aux_PB", "Motor_Run"] },
    { on: "press:start", when: RUN, say: "The run lamp lights. That loop is proved from the button to the output.", show: ["Start_PB", "Run_Lamp"] },
    { on: "press:stop", when: RUN, say: "The fault lamp lights for Stop. Now make it light with the overload and the emergency stop, one at a time.", show: ["Stop_PB", "Fault_Lamp"] },
    { on: "press:aux", when: RUN, say: "The beacon lights, so the AUX loop is good.", show: ["Aux_PB", "Beacon"] },
    { on: "trip", when: RUN, say: "The overload contact opened, and the fault lamp answered. That loop is proved.", show: ["Overload_OK", "Fault_Lamp"] },
    { on: "switch:estop", when: RUN, say: "The emergency stop contact opened, and the fault lamp answered. Release it before the next test.", show: ["EStop_OK", "Fault_Lamp"] },
  ],
  "w-commissioning": [
    ...BLOCKED,
    { on: "press:start", when: (m) => Boolean(m.Warn) && !m.Motor_Run, say: "The warning comes first. Anyone near the machine has three seconds to step away.", show: ["Warn", "Beacon"] },
    { on: "press:start", when: ON, say: "It is already running, so Start does nothing. Try it anyway, and write it down. A checklist tests what should not happen too.", show: ["Run_Seal"] },
    { on: "press:stop", when: OFF, say: "Stop works at any point, during the warning or while the motor runs.", show: ["Stop_PB", "Warn"] },
    { on: "switch:estop", when: OFF, say: "The motor has no power now, and the fault lamp is on. If it was running, it stopped at once. Mark that test as passed.", show: ["EStop_OK", "Fault_Lamp"] },
    { on: "unswitch:estop", when: OFF, say: "The button is released, and the motor stays off. This is one of the most important lines on the sheet.", show: ["Run_Seal"] },
  ],
  "w-projects": [
    ...BLOCKED,
    { on: "press:start", when: ON, say: "You are online now, so you can watch the count go up as the motor starts. The screen shows live values from the PLC.", show: ["Motor_Run", "Starts"] },
    { on: "press:stop", when: OFF, say: "The motor is off, but the count is still there. It lives in the PLC's memory, not on your laptop.", show: ["Starts"] },
    { on: "press:aux", when: RUN, say: "AUX resets the count. You changed a live value without changing the program.", show: ["Aux_PB", "Starts"] },
  ],
  "w-backups": [
    ...BLOCKED,
    { on: "press:start", when: ON, say: "The run lamp lights, and that is the change in version two. Always test the thing you changed, and then everything around it.", show: ["Motor_Run", "Run_Lamp"] },
    { on: "press:stop", when: OFF, say: "Stop still works after the change. If it did not, you would go back to version one.", show: ["Stop_PB"] },
  ],
};
