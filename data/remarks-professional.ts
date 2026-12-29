// The teacher's lines for the Professional lessons. See lesson-remarks.ts. Conditions are sent to the
// browser as source, so each one may read only its own arguments.

import type { Remark } from "./types";
import { BLOCKED } from "./remarks-foundation";

type When = NonNullable<Remark["when"]>;

const RUN: When = (m, i, r) => r;
const AUTO: When = (m) => Boolean(m.Auto);
const NO_AUTO: When = (m, i, r) => r && !m.Auto;
const COMMAND: When = (m) => Boolean(m.Run_Cmd);
const NO_COMMAND: When = (m, i, r) => r && !m.Run_Cmd;
const LOOP_ON: When = (m) => Boolean(m.Run_Lamp);
const LOOP_OFF: When = (m, i, r) => r && !m.Run_Lamp;
const NO_ESTOP: When = (m, i) => !i.EStop_OK;
const NO_OVERLOAD: When = (m, i) => !i.Overload_OK;
const NO_AIR: When = (m, i) => !i.Air_OK;

const LINE_ESTOP: Remark = { on: "press:start", when: NO_ESTOP, say: "The emergency stop is pressed, and this rung checks it. The line stays off.", show: ["EStop_OK"], again: true };

const STARTER: Remark[] = [
  { on: "press:start", when: NO_ESTOP, say: "The emergency stop is pressed, so the first rung cannot come true. Release it first.", show: ["EStop_OK"], again: true },
  { on: "press:start", when: NO_OVERLOAD, say: "The overload contact is open, so the starter stays off. Find the cause, then reset it.", show: ["Overload_OK"], again: true },
];

const DRIVE_SOURCE: Remark[] = [
  { on: "switch:drive", say: "The drive now takes its orders from the network. It ignores the signals on its own terminals." },
  { on: "unswitch:drive", say: "The drive listens to its terminals again, and it ignores the network." },
];

/** Hand and auto, the same on every loop. */
const LOOP: Remark[] = [
  { on: "press:start", when: (m, i) => !i.Auto_Sel, say: "The selector is in hand, so the loop may not start. Turn it to auto first.", show: ["Auto_Sel"], again: true },
  { on: "switch:auto", when: LOOP_OFF, say: "Auto is selected, but the loop waits for Start. Choosing a mode should never start anything by itself.", show: ["Auto_Sel"] },
  { on: "unswitch:auto", when: RUN, say: "You are in hand now. The valve goes where you put it, and nobody is watching the level except you.", show: ["Auto_Sel"] },
];

/** Lessons where a safety relay decides. */
const RELAY: Remark[] = [
  { on: "press:start", when: (m, i) => !i.Relay_OK, say: "The safety relay has not been reset, so the program will not start the machine. Press the blue Reset first.", show: ["Relay_OK"], again: true },
  { on: "release:reset", when: (m, i) => Boolean(i.Relay_OK), say: "The relay checked both channels and both contactors, and it closed its outputs as you let go. A reset button that is stuck down can never restart the machine.", show: ["Relay_OK"] },
  { on: "release:reset", when: (m, i, r) => r && !i.Relay_OK, say: "The relay refused the reset. Part of the safety chain is still open, or a contactor did not drop out.", show: ["Relay_OK"], again: true },
  { on: "press:stop", when: NO_COMMAND, say: "This is an ordinary stop, through the ordinary program. The safety relay stays on, because nothing unsafe happened.", show: ["Stop_PB"] },
];

/** Lessons where the safety PLC decides. */
const SAFETY_PLC: Remark[] = [
  { on: "press:start", when: (m) => !m.F_Enable, say: "The safety program has not given its permission yet. Reset it first, then start.", show: ["F_Enable"], again: true },
  { on: "press:stop", when: NO_COMMAND, say: "The standard program stopped the drive. The safety program did not need to do anything.", show: ["Stop_PB"] },
];

/** The same starter on seven families of controller, each with one thing worth knowing about the brand. */
const family = (aboutIt: string): Remark[] => [
  ...BLOCKED,
  { on: "press:start", when: (m) => Boolean(m.Motor_Run), say: "The seal comes on, and the motor follows it. The run lamp waits two seconds for its timer.", show: ["Run_Seal", "Motor_Run", "Run_T"] },
  { on: "release:start", when: (m) => Boolean(m.Motor_Run), say: aboutIt, show: ["Run_Seal"] },
  { on: "press:stop", when: (m, i, r) => r && !m.Motor_Run, say: "The seal breaks and the timer goes back to zero, but the start counter keeps its count.", show: ["Run_Seal", "Starts"] },
  { on: "press:aux", when: RUN, say: "AUX resets the start counter. Every brand has a counter reset, and only the name on the instruction changes.", show: ["Aux_PB", "Starts"] },
];

export const PROFESSIONAL_REMARKS: Record<string, Remark[]> = {
  "m-star-delta": [
    ...STARTER,
    { on: "press:start", when: (m) => Boolean(m.K2_Star), say: "K1 and K2 are in, so the motor starts in star. The windings get less voltage, and the starting current is about a third of what it would be in delta.", show: ["K1_Main", "K2_Star"] },
    { on: "press:start", when: (m) => Boolean(m.K3_Delta), say: "The motor is already running in delta, so Start changes nothing.", show: ["K3_Delta"] },
    { on: "press:stop", when: (m, i, r) => r && !m.Run_Seal, say: "All the contactors drop out, and both timers go back to zero. The next start begins in star again.", show: ["Run_Seal", "Star_T"] },
  ],
  "m-interlock": [
    ...STARTER,
    { on: "press:start", when: (m) => Boolean(m.Weld_Fault), say: "K2 did not open last time, so the fault is latched and Start is blocked. Clear the weld, then press Stop to reset.", show: ["Weld_Fault"], again: true },
    { on: "press:start", when: (m) => Boolean(m.K2_Star), say: "Star and delta must never close together, because that is a short circuit. The program checks its own bits, and it also checks a real contact on K2.", show: ["K2_Star", "K2_Fb"] },
    { on: "press:stop", when: (m, i, r) => r && !m.Run_Seal, say: "The starter is off. Stop also resets a weld fault, but only if K2 has really opened.", show: ["K2_Fb", "Weld_Fault"] },
  ],
  "m-reversing": [
    { on: "press:fwd", when: (m) => Boolean(m.Rev_Run), say: "The motor is running in reverse, and the interlock blocks forward. Stop it first.", show: ["Rev_Run"], again: true },
    { on: "press:rev", when: (m) => Boolean(m.Fwd_Run), say: "The motor is running forward, and the interlock blocks reverse. Stop it first.", show: ["Fwd_Run"], again: true },
    { on: "press:fwd", when: (m) => Boolean(m.Fwd_Run), say: "The shaft was standing still, so forward is allowed. KF closes, and KR is locked out.", show: ["Zero_Speed", "KF_Fwd"] },
    { on: "press:rev", when: (m) => Boolean(m.Rev_Run), say: "The shaft was standing still, so reverse is allowed. Two of the three phases have changed places, and that turns the motor the other way.", show: ["Zero_Speed", "KR_Rev"] },
    { on: "press:rev", when: (m, i) => !i.Zero_Speed, say: "The shaft is still turning, so the request is ignored. Reversing a moving motor gives a huge current and a hard knock.", show: ["Zero_Speed"], again: true },
    { on: "press:fwd", when: (m, i) => !i.Zero_Speed, say: "The shaft is still turning. Wait for the zero speed signal, then try again.", show: ["Zero_Speed"], again: true },
    { on: "press:stop", when: (m, i, r) => r && !m.Fwd_Run && !m.Rev_Run, say: "Both directions are off. Watch the zero speed signal, because nothing will start until it comes on.", show: ["Zero_Speed"] },
  ],
  "m-conveyor": [
    LINE_ESTOP,
    { on: "press:start", when: (m) => Boolean(m.Jam), say: "The jam is still latched, so the line cannot start. Clear the exit, then press Stop to reset it.", show: ["Jam"], again: true },
    { on: "press:start", when: (m) => Boolean(m.Belt_Run), say: "Auto is on and the belt runs. If no carton passes either eye for eight seconds, the belt stops to save energy.", show: ["Auto", "Empty_T"] },
    { on: "press:stop", when: NO_AUTO, say: "Auto is off. Stop also resets a jam, as long as the exit eye is clear.", show: ["Auto", "Jam"] },
    { on: "unswitch:infeed", when: AUTO, say: "No more cartons are coming. The belt carries the last ones out, waits eight seconds, then rests. Auto stays on.", show: ["PE_Entry", "PE_Exit", "Empty_T"] },
    { on: "switch:infeed", when: AUTO, say: "Cartons are coming again. The first one to break the entry beam starts the belt, and nobody has to press Start.", show: ["PE_Entry"] },
  ],
  "m-sorting": [
    LINE_ESTOP,
    { on: "press:start", when: AUTO, say: "The metal sensor sits before the pusher. The program has to remember what it saw until that can arrives.", show: ["Metal_Seen", "PE_Divert"] },
    { on: "press:stop", when: NO_AUTO, say: "The belt stops, but a can that was already seen is still remembered. It will be pushed off after the next start.", show: ["Metal_Seen"] },
    { on: "unswitch:infeed", when: AUTO, say: "The infeed is off. What is on the belt still has to be sorted.", show: ["Belt_Run"] },
  ],
  "m-bottling": [
    LINE_ESTOP,
    { on: "press:start", when: AUTO, say: "The belt runs all the time. Only the gate holds a bottle still while it fills, so the line never has to stop and start.", show: ["Belt_Run", "Fill_Valve"] },
    { on: "press:stop", when: NO_AUTO, say: "The fill valve closes with the line, and the count of bottles goes back to zero.", show: ["Fill_Valve", "Cases"] },
    { on: "unswitch:infeed", when: AUTO, say: "No new bottles are coming. The filler waits, because its rung needs a bottle at the gate.", show: ["PE_Filler"] },
  ],
  "m-traffic": [
    { on: "press:ped", when: (m) => Boolean(m.Walk), say: "The walk man is already lit, so your request is cleared at once. You can cross now.", show: ["Walk", "Ped_Req"] },
    { on: "press:ped", when: (m) => Boolean(m.Ped_Req), say: "Your request is stored. The lights keep to their order, and the walk man comes with the side road's green.", show: ["Ped_Req"] },
    { on: "switch:night", when: RUN, say: "The switch is wired to the PLC, but no rung reads it yet. Flashing amber at night would be a good change to write yourself." },
  ],
  "m-lift": [
    { on: "press:call1", when: (m, i) => Boolean(i.Floor_1) && Boolean(m.Door_Cycle), say: "The car is already at this floor, so it does not move. The doors open instead.", show: ["Floor_1", "Door_Cycle"] },
    { on: "press:call1", when: (m) => Boolean(m.Req_1), say: "The call to floor one is stored. If the car also has a reason to go up, it goes up first, because the down rung gives way.", show: ["Req_1", "Want_Up"] },
    { on: "press:call2", when: (m) => Boolean(m.Req_2), say: "The call is stored, so you can let go. The program compares the floor with the car's position to choose up or down.", show: ["Req_2", "Want_Up", "Want_Down"] },
    { on: "press:call3", when: (m) => Boolean(m.Req_3), say: "Floor three is above the car, so the program wants to go up. The motor still waits for one thing, a door that is proved closed.", show: ["Req_3", "Door_Closed", "Motor_Up"] },
  ],
  "m-mixer": [
    { on: "press:start", when: (m) => Boolean(m.Step_A), say: "Step A is latched, so valve A opens. The step stays on until the mid switch says the level is right.", show: ["Step_A", "LS_Mid", "Valve_A"] },
    { on: "press:start", when: (m) => Boolean(m.Busy), say: "A batch is already running, so Start is ignored. One batch must finish before the next begins.", show: ["Busy"] },
    { on: "press:stop", when: (m, i, r) => r && !m.Busy, say: "Stop drops every step, so each valve and the mixer go off. Whatever is in the vessel stays there, and somebody has to decide what to do with it.", show: ["Stop_PB"] },
  ],
  "p-ep-machine": [
    { on: "press:start", when: (m) => Boolean(m.Fault), say: "The fault is still latched, so Auto cannot come on. Fix the cause, then press Stop to reset.", show: ["Fault"], again: true },
    { on: "press:start", when: NO_AIR, say: "Auto is on, but there is no air, so the first step cannot begin.", show: ["Air_OK"], again: true },
    { on: "press:start", when: AUTO, say: "Auto stays on, so the cell begins a new cycle each time both cylinders are home. A watchdog gives every step three seconds.", show: ["Auto", "Watch"] },
    { on: "press:stop", when: (m, i, r) => r && !m.Auto && Number(m.Step) > 0, say: "Auto is off, but the steps carry on. The cell finishes this part, then stops with both cylinders home.", show: ["Auto"] },
    { on: "press:stop", when: NO_AUTO, say: "The cell was at home, so it stops straight away.", show: ["Auto"] },
    { on: "unswitch:frl", say: "The air is off. If a cylinder was moving, its step will take too long, and the watchdog will say so." },
  ],
  "p-tank-level": [
    { on: "press:start", when: AUTO, say: "The PLC is watching the floats now. The inlet opens only when the water drops below the low one.", show: ["Float_Low", "Filling"] },
    { on: "press:stop", when: NO_AUTO, say: "Auto is off, and that also closes the inlet. The plant keeps drawing water, so the level will fall.", show: ["Auto", "Filling"] },
  ],
  "p-analog": [
    { on: "press:start", when: AUTO, say: "The program decides on a number now. It fills below thirty percent and stops at seventy five, and you can change both without moving a float.", show: ["Filling"] },
    { on: "press:stop", when: NO_AUTO, say: "Auto is off and the inlet closes. The scaling rungs still run, so the level on the screen stays correct.", show: ["Auto"] },
  ],
  "p-duplex": [
    { on: "press:start", when: AUTO, say: "Auto is on, but a pump starts only when the water reaches the lead float. After each cycle, the duty moves to the other pump.", show: ["LS_Lead", "Duty_P2"] },
    { on: "press:stop", when: NO_AUTO, say: "Both calls are cleared, and the pumps stop. The well keeps filling, so do not leave it like this.", show: ["Lead_Call", "Lag_Call"] },
    { on: "press:ack", when: RUN, say: "This program does not use Acknowledge. It has no alarms yet, and the next lesson adds them." },
  ],
  "p-alarms": [
    { on: "press:ack", when: (m) => Boolean(m.Alarm) && Boolean(m.Alarm_Ack), say: "The horn stops because somebody has answered. The lamp stays on until the cause is gone.", show: ["Alarm_Ack", "Horn", "Alarm_Lamp"] },
    { on: "press:ack", when: RUN, say: "There is no alarm waiting now. If one had already cleared, that press removed it.", show: ["Alarm"] },
    { on: "press:start", when: AUTO, say: "Pump one takes the lead call. If it trips, pump two takes over in the same scan, before anyone reaches the panel.", show: ["P1_OK", "P2_Run"] },
    { on: "press:stop", when: NO_AUTO, say: "The pumps stop, but the alarm rungs still run. Alarms should work even when the plant is off.", show: ["Auto", "Alarm"] },
  ],
  "p-inst-tx": [
    { on: "switch:cal", when: RUN, say: "The calibrator is feeding the pressure loop now. The PLC scales that current exactly as it would scale the real transmitter's." },
    { on: "unswitch:cal", when: RUN, say: "The pressure transmitter drives its loop again, and the PLC reads the real pressure." },
  ],
  "p-inst-cal": [
    { on: "switch:cal", when: RUN, say: "The calibrator has taken the transmitter's place. You choose the current, so you know what the PLC should show. Any difference is an error in the loop or the scaling." },
    { on: "unswitch:cal", when: RUN, say: "The transmitter is back in the loop. Now you are testing the instrument itself, against the pressure you apply." },
  ],
  "p-inst-hart": [
    { on: "switch:cal", when: RUN, say: "The calibrator can copy the current, but it cannot answer as the transmitter. Only the real one can report its range and its health." },
    { on: "unswitch:cal", when: RUN, say: "The smart transmitter is back. It sends the pressure as a current, and it sends its range as data on the same two wires." },
  ],
  "p-pid-what": [
    ...LOOP,
    { on: "press:start", when: LOOP_ON, say: "The level is far below the setpoint, so the error is large and the valve opens wide. As the error shrinks, the valve closes with it.", show: ["Run_Lamp"] },
    { on: "press:stop", when: LOOP_OFF, say: "The loop is off, and the valve goes to the hand setting.", show: ["Run_Lamp"] },
  ],
  "p-pid-block": [
    ...LOOP,
    { on: "press:start", when: LOOP_ON, say: "The loop takes over from where you left the valve, so nothing jumps. That is called bumpless transfer.", show: ["Run_Lamp"] },
    { on: "press:stop", when: LOOP_OFF, say: "The PID block stops working out an output, and the hand value takes the valve again.", show: ["Run_Lamp"] },
  ],
  "p-pid-tune": [
    ...LOOP,
    { on: "press:start", when: LOOP_ON, say: "This loop is badly tuned on purpose. Watch the trend swing above and below the setpoint, and count the seconds between the peaks.", show: ["Run_Lamp"] },
    { on: "press:stop", when: LOOP_OFF, say: "The loop is off, so this is the time to change the tuning. Change one value at a time, or you will not know which one helped.", show: ["Run_Lamp"] },
  ],
  "p-pid-cascade": [
    ...LOOP,
    { on: "press:start", when: LOOP_ON, say: "Two loops are working. The level loop asks for a flow, and the flow loop moves the valve until it gets that flow.", show: ["Run_Lamp"] },
    { on: "press:stop", when: LOOP_OFF, say: "Both loops are off. The flow setpoint now follows the real flow, so the next start will be smooth.", show: ["Run_Lamp"] },
  ],
  "p-vsd": [
    { on: "press:start", when: COMMAND, say: "The drive raises the frequency little by little, and the motor follows. There is no big starting current.", show: ["Run_Cmd", "Drive_Run"] },
    { on: "press:stop", when: NO_COMMAND, say: "The run command is gone, and the drive ramps the motor down. The lamp stays on until it has really stopped.", show: ["Run_Cmd", "Drive_Running"] },
    { on: "press:reset", when: RUN, say: "This program does not use Reset. It becomes important in the lesson on drive faults." },
    ...DRIVE_SOURCE,
  ],
  "p-vsd-setup": [
    { on: "press:start", when: COMMAND, say: "The PLC asks for a speed, but the drive's own settings decide how slow, how fast and how quickly it may go.", show: ["Run_Cmd", "Drive_Run"] },
    { on: "press:stop", when: NO_COMMAND, say: "The motor slows at the ramp down time you set in the drive. The PLC only removed the command.", show: ["Run_Cmd"] },
    ...DRIVE_SOURCE,
  ],
  "p-vsd-bus": [
    { on: "press:start", when: COMMAND, say: "The control word goes from 1150 to 1151. Only the last bit changed, and that bit is the run command.", show: ["Run_Cmd"] },
    { on: "press:stop", when: NO_COMMAND, say: "The control word goes back to 1150. The drive stays ready, but the run bit is off.", show: ["Run_Cmd"] },
    { on: "press:reset", when: RUN, say: "Reset sends the acknowledge bit only while the drive reports a fault. The rest of the time, this rung stays false.", show: ["Reset_PB"] },
    { on: "switch:drive", say: "The drive takes its orders from the network now, so the control word works." },
    { on: "unswitch:drive", say: "The drive has stopped listening to the network. The control word still changes, but nothing obeys it." },
  ],
  "p-vsd-faults": [
    { on: "press:start", when: (m) => Boolean(m.Lockout), say: "Three trips have locked the drive out. That is the program telling you to go and look at the machine.", show: ["Lockout"], again: true },
    { on: "press:start", when: (m, i) => Boolean(i.Drive_Fault), say: "The drive has a fault, so the run command is refused.", show: ["Drive_Fault"], again: true },
    { on: "press:start", when: COMMAND, say: "The drive runs. The program is counting trips, and it will only retry twice.", show: ["Run_Cmd", "Trips"] },
    { on: "press:reset", when: (m, i) => Boolean(i.Drive_Fault), say: "The reset went to the drive, but the fault is still there. The cause has not been fixed.", show: ["Reset_PB", "Drive_Fault"], again: true },
    { on: "press:reset", when: RUN, say: "There is no fault left, so Reset clears the lockout and the count of trips.", show: ["Lockout", "Trips"] },
    { on: "press:stop", when: NO_COMMAND, say: "A normal stop does not count as a trip.", show: ["Run_Cmd"] },
  ],
  "p-soft-starter": [
    { on: "press:start", when: COMMAND, say: "The soft starter raises the voltage slowly, which holds the current down. The program is recording the highest current it sees.", show: ["SS_Run", "Start_OS"] },
    { on: "press:stop", when: NO_COMMAND, say: "The run command is gone. With a soft stop set, the pump slows gently, and the pipes do not hammer.", show: ["Run_Cmd"] },
    { on: "press:reset", when: RUN, say: "Reset reaches the soft starter only when it has a fault.", show: ["SS_Fault"] },
  ],
  "p-mpr": [
    { on: "press:start", when: (m, i) => Boolean(i.MPR_Trip), say: "The protection relay has tripped, so Start is blocked. Read the trip code before you do anything else.", show: ["MPR_Trip"], again: true },
    { on: "press:start", when: COMMAND, say: "The contactor closes, and the relay starts to work out how hot the motor is getting. It measures current and time, not temperature.", show: ["K2_Run"] },
    { on: "press:stop", when: NO_COMMAND, say: "The motor is off, but the relay remembers the heat. A hot motor needs time before the next start.", show: ["Run_Cmd"] },
    { on: "press:reset", when: (m, i) => Boolean(i.MPR_Trip), say: "The reset is refused. The motor is still too hot, or the trip was an earth fault, and that needs an electrician first.", show: ["MPR_Trip", "MPR_Reset"], again: true },
    { on: "press:reset", when: RUN, say: "There is no trip now. If one was waiting and the motor had cooled, the relay has just accepted your reset.", show: ["MPR_Reset"] },
  ],
  "p-mcc": [
    { on: "unswitch:f2", when: (m, i) => !i.F2_Isol, say: "The isolator is open, so the feeder has no power. The amber lamp says it is not available.", show: ["F2_Isol", "F2_Avail"] },
    { on: "unswitch:f2", when: (m, i) => !i.F2_Remote, say: "The feeder is in local. Someone may be working at the panel, so the PLC must keep its hands off.", show: ["F2_Remote", "F2_Avail"] },
    { on: "switch:f2", when: (m) => Boolean(m.F2_Avail), say: "The feeder is available again. It does not start by itself.", show: ["F2_Avail"] },
    { on: "press:start", when: (m) => !m.F2_Avail, say: "The feeder is not available, so Start does nothing. Check local or remote, the isolator and the trip.", show: ["F2_Avail"], again: true },
    { on: "press:start", when: (m) => Boolean(m.FTS), say: "The last start failed, and that is still latched. Press Reset once you know why.", show: ["FTS"], again: true },
    { on: "press:start", when: COMMAND, say: "The command is out. The contactor's own contact now has two seconds to answer, or the program calls it a failed start.", show: ["Run_Cmd", "F2_Run_FB", "FTS_T"] },
    { on: "press:stop", when: NO_COMMAND, say: "The command goes, and the feedback should follow it.", show: ["Run_Cmd", "F2_Run_FB"] },
    { on: "press:reset", when: RUN, say: "Reset clears a failed start. It does not try the motor again.", show: ["Reset_PB", "FTS"] },
  ],
  "p-energy": [
    { on: "press:start", when: COMMAND, say: "The program notes the meter reading at this moment, so it can work out what this run uses.", show: ["Run_Cmd", "Run_OS"] },
    { on: "press:stop", when: NO_COMMAND, say: "The motor is off and uses nothing. The cheapest energy saving is still a machine that is switched off when nobody needs it.", show: ["Run_Cmd"] },
  ],
  "p-safe-law": [
    ...RELAY,
    { on: "press:start", when: COMMAND, say: "The program asked, and the safety relay had already agreed. If either one says no, the machine does not run.", show: ["Relay_OK", "Drive_Run"] },
    { on: "switch:door", when: RUN, say: "The guard is open, so the relay removes the power. It did not ask the program.", show: ["Relay_OK"] },
    { on: "unswitch:door", when: RUN, say: "The door is closed, and the machine stays off. Closing a guard must never start a machine.", show: ["Relay_OK"] },
    { on: "switch:curtain", when: RUN, say: "Something broke the beam, and the relay has opened its outputs.", show: ["Relay_OK"] },
  ],
  "p-safe-relay": [
    ...RELAY,
    { on: "press:start", when: COMMAND, say: "Both contactors are closed behind the relay. Either one of them can stop the machine alone.", show: ["Relay_OK", "Drive_Run"] },
    { on: "switch:estop", when: RUN, say: "Two contacts opened, on two separate channels. The relay compares them, and one channel is enough to stop the machine.", show: ["Relay_OK"] },
    { on: "unswitch:estop", when: RUN, say: "The button is out again, but the relay waits for a reset. That gives someone time to look before the machine moves.", show: ["Relay_OK"] },
  ],
  "p-safe-guards": [
    ...RELAY,
    { on: "press:start", when: COMMAND, say: "Let it reach full speed. The stopping time has to be measured at its worst.", show: ["Drive_Run"] },
    { on: "switch:curtain", when: (m, i) => Number(i.Motor_Speed) > 0, say: "The beam is broken and the power is off, but the arm is still turning. The timer is measuring how long it takes to stop.", show: ["LC_OSSD1", "Stop_T"] },
    { on: "switch:curtain", when: RUN, say: "The beam is broken. The machine was not turning, so there is no stopping time to measure. Try it at full speed.", show: ["LC_OSSD1"] },
    { on: "switch:door", when: RUN, say: "The door switch has opened, and the relay drops out. The message only tells the operator which guard it was.", show: ["Door_A", "Door_Msg"] },
    { on: "unswitch:door", when: RUN, say: "The door is closed again. The machine waits for Reset, then Start.", show: ["Door_A"] },
  ],
  "p-fplc-basics": [
    ...SAFETY_PLC,
    { on: "press:start", when: COMMAND, say: "The standard program may run the drive only because the safety program allows it. It can read that bit, but it can never write it.", show: ["F_Enable", "Drive_Run"] },
    { on: "release:reset", when: (m) => Boolean(m.F_Enable), say: "The safety program acts when the button is released. A reset that is jammed or taped down does nothing.", show: ["F_Rst_Prev", "F_Enable"] },
    { on: "release:reset", when: RUN, say: "The reset did not work. One of the safety inputs is open, or a fault is still latched.", show: ["F_Chain_OK", "F_Disc"], again: true },
    { on: "switch:estop", when: RUN, say: "Both channels should open together. If one lags by more than two hundred milliseconds, the program calls it a fault.", show: ["ES_A", "ES_B", "F_Disc_T"] },
    { on: "switch:door", when: RUN, say: "The door is one part of the chain. When it opens, the enable is lost.", show: ["Door_A", "Door_B", "F_Enable"] },
  ],
  "p-fplc-validate": [
    ...SAFETY_PLC,
    { on: "press:start", when: COMMAND, say: "The machine is running, so you can test it. A safety function is proved only by using it on a moving machine.", show: ["Drive_Run"] },
    { on: "release:reset", when: (m) => Boolean(m.F_Enable), say: "The reset is accepted. Write down that it worked, and what you did just before it.", show: ["F_Enable"] },
    { on: "release:reset", when: RUN, say: "The reset was refused. If that is what the test expects, it is a pass. Write it down.", show: ["F_Enable", "Reset_Tried"], again: true },
    { on: "switch:estop", when: RUN, say: "This is test one. Check two things, that the machine stops and that both contactors open.", show: ["F_K1", "F_K2"] },
    { on: "switch:door", when: RUN, say: "This is test two. The machine must stop before a person could reach it.", show: ["Door_A", "F_Enable"] },
    { on: "switch:curtain", when: RUN, say: "This is test three. Break the beam at the top, in the middle and at the bottom.", show: ["LC_OSSD1", "LC_OSSD2"] },
  ],
  "p-sto": [
    ...SAFETY_PLC,
    { on: "press:start", when: COMMAND, say: "Torque is allowed, so the drive can turn the motor. Safe torque off would take that away without opening a contactor.", show: ["F_Enable", "Drive_Run"] },
    { on: "release:reset", when: (m) => Boolean(m.F_Enable), say: "The drive confirmed that its torque was off, so the reset is accepted. Now torque may return.", show: ["STO_Active", "F_Enable"] },
    { on: "release:reset", when: RUN, say: "The reset was refused. The guards must be closed, and the drive must confirm that torque is off. That takes a moment after a stop.", show: ["F_Chain_OK", "STO_Active"], again: true },
    { on: "switch:door", when: RUN, say: "The drive brakes the machine first, while it still has torque. The torque goes off one and a half seconds later.", show: ["F_QS", "SS1_T", "F_STO"] },
    { on: "switch:estop", when: RUN, say: "This is a safe stop one, a controlled stop first and then no torque. The machine does not coast.", show: ["F_QS", "F_STO"] },
  ],
  "n-conveyor-chain": [
    { on: "press:start", when: (m) => Boolean(m.Trip), say: "The trip is still latched. Reset the switch at the belt, press Reset, then start.", show: ["Trip"], again: true },
    { on: "press:start", when: (m) => Boolean(m.Siren), say: "Nothing moves for five seconds. The siren warns anyone along the belts, and you may not be able to see them from here.", show: ["Siren_T", "Siren"] },
    { on: "press:stop", when: (m, i, r) => r && !m.Seq_Run, say: "The feeder stops first. Each machine after it runs on until it is empty, because a loaded belt is hard to start again.", show: ["Seq_Run", "Cr_On", "CV01_On", "CV02_On"] },
    { on: "switch:cv01", when: RUN, say: "Someone pulled the wire. The belt stops at its own starter, and the trip stops the crusher and the feeder so that ore cannot pile up.", show: ["PW_01", "Trip"] },
    { on: "switch:cv02", when: RUN, say: "The last belt is stopped, so everything that feeds it has to stop as well.", show: ["PW_02", "Trip"] },
    { on: "unswitch:cv01", when: (m) => Boolean(m.Trip), say: "The switch is reset at the belt, where you can see that it is clear. The trip in the program stays until you press Reset.", show: ["Trip"] },
    { on: "press:reset", when: (m) => Boolean(m.Trip), say: "The reset is refused. A switch on one of the belts is still tripped, so somebody has to walk there.", show: ["PW_01", "PW_02", "Sway_01", "Sway_02"], again: true },
    { on: "press:reset", when: RUN, say: "The trip is clear. The belts still wait for Start, and for the siren.", show: ["Trip"] },
  ],
  "n-crusher-feed": [
    { on: "press:start", when: (m, i) => Boolean(i.Cr_Trip), say: "The crusher has tripped, so the plant cannot start.", show: ["Cr_Trip"], again: true },
    { on: "press:start", when: (m) => Boolean(m.Run), say: "The belts and the crusher start first. The feeder waits until the crusher is proved running, then the loop finds the right speed.", show: ["Cr_FB", "Feeder_Run"] },
    { on: "press:stop", when: (m, i, r) => r && !m.Run, say: "Everything stops at the same moment here, so ore is left in the crusher. Compare that with the conveyor chain lesson.", show: ["Run"] },
    { on: "switch:cv01", when: RUN, say: "This short program does not watch the pull wires. The belt still stops, because the wire acts on its starter directly." },
  ],
  "n-dewatering": [
    { on: "press:start", when: AUTO, say: "Auto is on. A pump starts when the water reaches the lead float, and the two take turns so that both stay in working order.", show: ["LS_Lead", "Pump_Dem"] },
    { on: "press:stop", when: NO_AUTO, say: "The pumps are off, and the water keeps coming in. Underground, that is a countdown.", show: ["Auto", "Pump_Dem"] },
    { on: "press:ack", when: RUN, say: "Acknowledge clears the failed pump, and puts it back on duty. Make sure that someone has primed it first.", show: ["Ack_PB", "P1_Fail", "P2_Fail"] },
  ],
  "n-ventilation": [
    { on: "press:start", when: (m) => Boolean(m.Vib_Trip), say: "The fan tripped on vibration, and it stays off until the bearing is good and you press Reset.", show: ["Vib_Trip"], again: true },
    { on: "press:start", when: COMMAND, say: "The fan is starting, but the section has no power yet. The air pressure must prove itself first.", show: ["Drive_Run", "Section_Power"] },
    { on: "press:stop", when: NO_COMMAND, say: "The fan is stopping. The section loses power as soon as the air pressure drops, because gas can now build up.", show: ["Section_Power"] },
    { on: "press:reset", when: (m) => Boolean(m.Gas_Trip) || Boolean(m.Vib_Trip), say: "The reset is refused. The gas and the vibration must both be back at a safe level.", show: ["Gas_Trip", "Vib_Trip"], again: true },
    { on: "press:reset", when: RUN, say: "Gas and vibration are both at a safe level, so nothing is left tripped.", show: ["Reset_PB"] },
    ...DRIVE_SOURCE,
  ],
  "n-hoist": [
    { on: "press:call3", when: (m) => Boolean(m.Wind_Up), say: "The skip winds up, fast through the shaft. Near the top, the slow down switch brings it to a creep.", show: ["Wind_Up", "Slow_Up", "Hoist_Fast"] },
    { on: "press:call1", when: (m) => Boolean(m.Wind_Down), say: "The skip is on its way down to the loading box. It creeps for the last part.", show: ["Wind_Down", "Slow_Down", "Hoist_Fast"] },
    { on: "press:call1", when: (m) => Boolean(m.Wind_Up), say: "The skip is still winding up, so the call down is ignored. A winder never changes direction in the middle of a trip.", show: ["Wind_Up"], again: true },
    { on: "press:call3", when: (m) => Boolean(m.Wind_Down), say: "The skip is still going down, so the call up is ignored.", show: ["Wind_Down"], again: true },
    { on: "press:call1", when: (m, i) => Boolean(i.Floor_1), say: "The skip is already at the loading box.", show: ["Floor_1"] },
    { on: "press:call3", when: (m, i) => Boolean(i.Floor_3), say: "The skip is already at the tip.", show: ["Floor_3"] },
    { on: "press:call2", when: RUN, say: "This winder has only two stops, the loading box and the tip. The program does not read this button." },
  ],
  "t-iec": family("IEC 61131 is the standard behind all of these brands. It lets you write this same seal as ladder, structured text or function blocks."),
  "t-siemens": family("On a Siemens controller, this rung would be a network inside a block. The seal itself works in exactly the same way."),
  "t-rockwell": family("Allen Bradley calls these instructions examine if closed, examine if open and output energize. This course uses the same short names."),
  "t-schneider": family("On a Schneider Modicon, a memory bit like this seal has an address that starts with percent M, or simply a name."),
  "t-mitsubishi": family("Mitsubishi calls inputs X, outputs Y and memory bits M. On the FX range, X and Y count in eights, so ten comes straight after seven."),
  "t-omron": family("Omron can also hold a bit with one instruction, called KEEP. It has one input to set the bit and one to reset it."),
  "t-delta": family("Delta uses X for inputs, Y for outputs and M for memory bits. On the DVP range, X and Y count in eights, so ten comes straight after seven."),
};
