// The teacher's lines for the Expert lessons. See lesson-remarks.ts. Conditions are sent to the
// browser as source, so each one may read only its own arguments.

import type { Remark } from "./types";
import { BLOCKED } from "./remarks-foundation";

type When = NonNullable<Remark["when"]>;

const RUN: When = (m, i, r) => r;
const AUTO: When = (m) => Boolean(m.Auto);
const NO_AUTO: When = (m, i, r) => r && !m.Auto;
const MOTOR: When = (m) => Boolean(m.Motor_Run);
const NO_MOTOR: When = (m, i, r) => r && !m.Motor_Run;
const NO_ESTOP: When = (m, i) => !i.EStop_OK;
const NO_GUARD: When = (m, i) => !i.Guard_OK;
const CUT_0: When = (m, i) => i.Cutover === 0;
const CUT_1: When = (m, i) => i.Cutover === 1;

/** The key and the vendor's switch, in the lessons that do not read them. */
const NO_REMOTE: Remark[] = [
  { on: "switch:key", when: RUN, say: "The key is on, but this program does not read it. The lesson on remote access puts it to work." },
  { on: "switch:vendor", when: RUN, say: "The vendor is asking for access. This program does not answer, and no answer is the safe answer." },
];

const ESTOP_LINE: Remark = { on: "press:start", when: NO_ESTOP, say: "The emergency stop is pressed, so the belt may not run.", again: true };

export const EXPERT_REMARKS: Record<string, Remark[]> = {
  "e-architecture": [
    { on: "press:start", when: AUTO, say: "You started the station at the machine itself. That is level one, and it works even if every computer above it is switched off.", show: ["Start_PB", "Auto"] },
    { on: "press:scada", when: AUTO, say: "That command came from the control room. Level two asked, but level one decides, because the stop button sits in the same rung.", show: ["SCADA_Start", "Stop_PB"] },
    { on: "press:stop", when: NO_AUTO, say: "The local stop beats everything above it. A person standing at the machine always has the last word.", show: ["Stop_PB", "Auto"] },
    ...NO_REMOTE,
  ],
  "e-dcs": [
    { on: "press:ack", when: (m) => Boolean(m.Alarm_Lamp), say: "The failure stays, because the pump is still tripped. Acknowledge works only once the pump is healthy.", again: true },
    { on: "press:ack", when: RUN, say: "Both pumps are healthy, so no failure is left. The same four lines did this for each pump, because it is one template used twice." },
    { on: "press:start", when: AUTO, say: "Auto is on. The loop runs the same template for pump one, then for pump two, in every scan." },
    { on: "press:stop", when: NO_AUTO, say: "Auto is off, so both commands go false, and the template turns both outputs off." },
  ],
  "e-batch": [
    { on: "press:stop", when: (m) => Boolean(m.Held), say: "The batch is held. The valves and the mixer are off, but the phase and its seconds are kept, so no product is thrown away." },
    { on: "press:stop", when: RUN, say: "No batch is running, so there is nothing to hold." },
    { on: "press:start", when: (m) => Number(m.Phase) > 0 && Number(m.Secs) > 0, say: "The batch carries on in the same phase, from the same second." },
    { on: "press:start", when: (m) => Number(m.Phase) > 0, say: "Phase one begins. The recipe says how long each phase lasts, and the sequence itself does not know the product." },
  ],
  "e-alarm-mgmt": [
    { on: "press:ack", when: (m) => Number(m.Active) > 0, say: "You have accepted the alarms, so the lamp goes steady. They stay on the list, because the causes are still there." },
    { on: "press:ack", when: RUN, say: "Nothing is active. An operator who has to press this all day soon stops reading what it says." },
    { on: "press:start", when: AUTO, say: "The station is in auto. Four alarms are being watched, and only the most serious one is allowed to sound the horn." },
    { on: "press:stop", when: NO_AUTO, say: "The pumps stop, and the alarms keep watching." },
  ],
  "e-historian": [
    { on: "press:start", when: AUTO, say: "Auto is on. A sample is taken every five seconds, but it is stored only if the level has moved more than two percent." },
    { on: "press:stop", when: NO_AUTO, say: "The pumps are off, and sampling carries on. A historian must also record the times when nothing was running." },
    { on: "press:ack", when: RUN, say: "This program does not use Acknowledge. It only records." },
  ],
  "e-fat-sat": [
    { on: "press:start", when: (m, i) => !i.EStop_OK, say: "The emergency stop is pressed, so the belt may not run. That is the expected result, and it belongs on the test sheet.", show: ["EStop_OK"], again: true },
    { on: "press:start", when: (m) => Boolean(m.Belt_Run) && Number(m.Test) === 5, say: "All five tests have passed. Now each result needs a signature beside it.", show: ["Belt_Run"] },
    { on: "press:start", when: (m) => Boolean(m.Belt_Run), say: "The belt runs, and the program records it. A test passes on what really happened, and never on what should have happened.", show: ["Belt_Run"] },
    { on: "press:stop", when: (m, i, r) => r && Number(m.Test) === 2, say: "The belt stopped, so test two has passed. The next test needs the belt running, then the emergency stop.", show: ["Stop_PB", "Belt_Run"] },
    { on: "press:stop", when: RUN, say: "The belt is stopped. The tests go in order, so this press does not count for the test you are on.", show: ["Stop_PB"] },
    { on: "switch:estop", when: (m, i, r) => r && Number(m.Test) === 3, say: "The belt is stopped by the emergency stop, and test three has passed. Next comes the jam.", show: ["EStop_OK"] },
  ],
  "e-quoting": [
    { on: "press:start", when: RUN, say: "This program is a calculator, so the buttons do nothing here. Change the numbers in the code, then watch the quote." },
    { on: "press:stop", when: RUN, say: "There is nothing to stop. The program only works out a price." },
  ],
  "e-upg-why": [
    { on: "press:start", when: (m, i) => !i.Old_Healthy, say: "The old PLC is dead, so the button does nothing. The cost is still climbing, one second at a time.", show: ["Old_Healthy", "Down_S"], again: true },
    { on: "press:start", when: (m, i) => Boolean(i.Old_Motor), say: "The old PLC is running the conveyor. Your new one is only watching, and adding up what each failure costs.", show: ["Old_Healthy"] },
    { on: "press:start", when: RUN, say: "The old PLC did not start the motor. Look at the guard, and remember what you just did, because the next lesson is about this.", again: true },
    { on: "press:stop", when: RUN, say: "This is a planned stop, so it is not counted as a failure. Only the old PLC's faults go into the case.", show: ["Old_Healthy"] },
  ],
  "e-upg-audit": [
    { on: "press:start", when: (m, i) => Boolean(i.Old_Motor), say: "The old PLC accepted the start. The audit counts it, and does not interfere.", show: ["Old_Motor", "Old_Starts"] },
    { on: "press:start", when: NO_GUARD, say: "The guard is open, so of course it will not start. That is not the hidden behaviour we are looking for.", show: ["Guard_OK"], again: true },
    { on: "press:start", when: RUN, say: "Every condition you can see is healthy, and the old PLC still refused. Something in its program is not in the drawings. Keep holding, and the audit logs it.", show: ["Guard_OK", "Ref_T", "Refused"], again: true },
    { on: "switch:guard", when: RUN, say: "The guard is open. Note the moment you close it again, because the old program cares about that.", show: ["Guard_OK"] },
    { on: "unswitch:guard", when: RUN, say: "The guard has just closed. Hold Start now, then try it again after five seconds, and compare.", show: ["Start_PB", "Guard_OK"] },
  ],
  "e-upg-map": [
    { on: "press:start", when: CUT_0, say: "The changeover is at zero, so nothing is being compared yet. Move it to one, for shadow.", show: ["Cutover"], again: true },
    { on: "press:start", when: (m, i) => i.Cutover === 1 && Boolean(m.Motor_Run) && Boolean(i.Old_Motor), say: "Both programs started at the same moment. The new one's output is not connected yet, so this test is safe.", show: ["Motor_Run"] },
    { on: "press:start", when: (m, i) => i.Cutover === 1 && !m.Motor_Run && !i.Old_Motor, say: "Both programs refused, so they still agree. Copying the old behaviour means copying its refusals too.", show: ["Guard_T"] },
    { on: "press:stop", when: (m, i) => i.Cutover === 1 && !m.Motor_Run, say: "Both programs have stopped. Look at the count of mismatches, because that is your proof.", show: ["Stop_PB"] },
    { on: "switch:guard", when: (m, i) => i.Cutover === 1 && !m.Motor_Run, say: "The guard opened, and both programs dropped out. That is one more behaviour proved the same.", show: ["Guard_OK"] },
  ],
  "e-upg-plan": [
    { on: "press:start", when: CUT_0, say: "The changeover is at zero, so this test does not count. Move it to one first.", show: ["Cutover"], again: true },
    { on: "press:start", when: (m, i) => i.Cutover === 1 && Boolean(i.Old_Motor), say: "The start is on the test list, and it is ticked. The program is scoring the tests for you.", show: ["C_Start", "Coverage"] },
    { on: "press:start", when: (m, i) => i.Cutover === 1 && Boolean(m.C_Refuse), say: "The old PLC refused the start, and that is a test as well. It is easy to forget the things that should not happen.", show: ["C_Refuse", "Coverage"] },
    { on: "press:stop", when: (m, i) => i.Cutover === 1 && Boolean(m.C_Stop), say: "The stop test is ticked. It counts only because the motor was running when you pressed it.", show: ["C_Stop", "Coverage"] },
    { on: "switch:guard", when: (m, i) => i.Cutover === 1 && Boolean(m.C_Guard), say: "The guard test is ticked, because it opened while the motor was running.", show: ["C_Guard", "Coverage"] },
    { on: "switch:guard", when: CUT_1, say: "The motor was not running, so opening the guard proves nothing yet. Start the motor first, then open it.", show: ["C_Guard"], again: true },
  ],
  "e-upg-cutover": [
    { on: "press:start", when: NO_GUARD, say: "The guard is open, and the new program refuses, exactly as the old one did.", show: ["Guard_OK"], again: true },
    { on: "press:start", when: (m, i) => i.Cutover === 2 && Boolean(m.Motor_Run), say: "The new PLC is driving the motor now. Keep the old one in its place for a while, because it is your way back.", show: ["Motor_Run", "Ready"] },
    { on: "press:start", when: (m, i) => i.Cutover === 2 && Boolean(m.Run_Seal) && !m.Ready, say: "The new PLC has not proved itself, so it refuses to drive the motor. Go back to shadow, and wait for Ready.", show: ["Ready", "Proof_T"], again: true },
    { on: "press:start", when: (m, i) => i.Cutover !== 2, say: "The old PLC still drives the motor. Yours runs beside it, and is being compared.", show: ["Proof_T"] },
    { on: "press:stop", when: NO_MOTOR, say: "Stop works. After a cutover, it is the first thing to test, before anyone runs production.", show: ["Stop_PB"] },
  ],
  "a-structured-text": [
    ...BLOCKED,
    { on: "press:start", when: MOTOR, say: "The first line became true. The word OR is the seal, and it does the same work as the branch in the ladder.", show: ["Run_Seal"] },
    { on: "release:start", when: MOTOR, say: "The button is up, and the line is still true, because Run_Seal appears on both sides of it.", show: ["Run_Seal"] },
    { on: "press:stop", when: NO_MOTOR, say: "NOT Stop_PB has gone false, so the whole line is false. The timer resets with it.", show: ["Stop_PB", "Run_T"] },
    { on: "press:aux", when: RUN, say: "This program does not read AUX." },
  ],
  "a-function-blocks": [
    ...BLOCKED,
    { on: "press:start", when: MOTOR, say: "The edge block gives one short pulse, and the counter adds one. Holding the button does not count twice.", show: ["Start_Edge", "Starts"] },
    { on: "press:stop", when: NO_MOTOR, say: "The motor stops and the count stays, because a block remembers its own data from scan to scan.", show: ["Starts"] },
    { on: "press:aux", when: RUN, say: "AUX is wired to the reset input of the counter block, so the count is back at zero.", show: ["Aux_PB", "Starts"] },
  ],
  "e-structure": [
    { on: "press:start", when: NO_ESTOP, say: "The emergency stop holds the machine in state five, aborted. Release it first.", again: true },
    { on: "press:start", when: (m) => m.State === 2, say: "The machine moves to state two, starting. The belt is still off, and in two seconds the state changes to execute." },
    { on: "press:start", when: (m) => m.State === 1, say: "The machine was aborted, so the first press only takes it back to stopped. Press Start again to run." },
    { on: "press:start", when: (m) => m.State === 3, say: "The machine is already in execute, and that state does not listen to Start." },
    { on: "press:stop", when: (m) => m.State === 4, say: "This is state four, stopping. The belt runs for three more seconds, to empty itself in good order." },
    { on: "press:stop", when: RUN, say: "Only the execute state listens to Stop, so nothing changes here." },
    { on: "switch:estop", when: RUN, say: "The machine jumps to aborted from any state. That line stands before the CASE, so nothing can step around it." },
    { on: "unswitch:estop", when: RUN, say: "The button is out, but the machine stays aborted until someone presses Start to clear it." },
  ],
  "e-arrays": [
    ESTOP_LINE,
    { on: "press:start", when: (m) => Boolean(m.Belt_Run), say: "Each carton writes its gap into the next place in the array. After the fifth place, the index goes back to zero." },
    { on: "unswitch:infeed", when: RUN, say: "The cartons have stopped. The timer keeps measuring, and the long gap is stored when the next carton arrives." },
    { on: "switch:infeed", when: RUN, say: "Cartons are coming again. The next one to break the beam puts that long gap into the array." },
    { on: "press:stop", when: (m, i, r) => r && !m.Belt_Run, say: "The belt has stopped. The five stored gaps are kept." },
  ],
  "e-recipes": [
    { on: "press:start", when: (m) => m.Step === 1, say: "Step one reads its time from the recipe table. The sequence is the same for every product, and only the row changes." },
    { on: "press:start", when: (m) => Number(m.Step) > 1, say: "A batch is already running, so Start is ignored." },
    { on: "press:stop", when: (m, i, r) => r && m.Step === 0, say: "Stop sends the sequence back to step zero, and this batch is not logged. A batch that can be held is a different lesson." },
  ],
  "e-testing": [
    { on: "press:fwd", when: (m) => Boolean(m.KF_Fwd), say: "Forward is on. In every scan, the last lines ask whether both contactors are ever on together." },
    { on: "press:rev", when: (m) => Boolean(m.KR_Rev), say: "Reverse is on, and still no rule is broken. Trying the ways it could fail is the whole point of a test." },
    { on: "press:fwd", when: RUN, say: "The interlock refused forward. Look at the violations, because a refusal is not a broken rule.", again: true },
    { on: "press:rev", when: RUN, say: "The interlock refused reverse. The program protected the motor, so nothing is counted against it.", again: true },
    { on: "press:stop", when: (m, i, r) => r && !m.Fwd_Run && !m.Rev_Run, say: "Both directions are off. The checks keep counting, because they run in every scan." },
  ],
  "a-comms": [
    { on: "press:start", when: (m) => Boolean(m.Comms_Fault), say: "The fault is still latched, so the start is refused. Fix the drive, then press Reset.", show: ["Comms_Fault"], again: true },
    { on: "press:start", when: (m, i) => !i.Drive_Ready && !m.Run_Cmd, say: "The drive is not ready, so the start is refused.", show: ["Drive_Ready"], again: true },
    { on: "press:start", when: (m) => Boolean(m.Run_Cmd), say: "The command is sent, and now the drive has eight seconds to answer that it is running. No answer counts as a fault.", show: ["Drive_Run", "Drive_Running", "Reply_T"] },
    { on: "press:stop", when: (m, i, r) => r && !m.Run_Cmd, say: "The command is gone, so the reply timer resets. The heartbeat keeps counting, to show that the PLC is alive.", show: ["Reply_T", "Beat_T"] },
    { on: "press:reset", when: RUN, say: "Reset clears the communication fault. If the drive still cannot answer, the fault will come back after the next start.", show: ["Reset_PB", "Comms_Fault"] },
    { on: "switch:drive", say: "The drive now listens only to its control word, and this program does not send one. If the drive was running, the reply timer will find that out." },
    { on: "unswitch:drive", say: "The drive takes this program's run command again." },
  ],
  "e-remote-io": [
    { on: "press:start", when: AUTO, say: "The level comes from a reservoir far away. The pump may run only while that reading is known to be fresh.", show: ["Res_HB", "Comms_Fault"] },
    { on: "press:stop", when: NO_AUTO, say: "The pump stops here. The remote station keeps sending its heartbeat.", show: ["Auto", "Res_HB"] },
    { on: "press:scada", when: RUN, say: "This program does not take a start from the control room." },
    ...NO_REMOTE,
  ],
  "a-hmi": [
    { on: "press:start", when: AUTO, say: "The state number changes with the machine. The screen needs only that one number to choose the right words and colour.", show: ["Auto"] },
    { on: "press:stop", when: (m) => Boolean(m.Low_Alarm), say: "The alarm is still latched. The water must come back above fifteen percent before Stop can acknowledge it.", show: ["Low_Alarm"], again: true },
    { on: "press:stop", when: NO_AUTO, say: "The state goes back to zero. On this panel, Stop also acknowledges the alarm, once the level is healthy.", show: ["Stop_PB", "Low_Alarm"] },
  ],
  "a-fault-finding": [
    { on: "press:start", when: (m) => Boolean(m.Start_Stuck) || Boolean(m.Stalled), say: "The beacon is on because the program found a fault, and it blocks the start. Fix the cause, then press AUX.", show: ["Start_Stuck", "Stalled"], again: true },
    ...BLOCKED,
    { on: "press:start", when: MOTOR, say: "The motor runs. The program is also timing your finger, because no one holds Start for five seconds on purpose.", show: ["Held_T"] },
    { on: "press:stop", when: NO_MOTOR, say: "A normal stop. The diagnostics have nothing to report.", show: ["Stop_PB"] },
    { on: "press:aux", when: (m) => Boolean(m.Start_Stuck) || Boolean(m.Stalled), say: "The reset is refused, because the start contact is still closed.", show: ["Start_PB"], again: true },
    { on: "press:aux", when: RUN, say: "AUX clears both diagnostics. If the cause is still there, the beacon will be back.", show: ["Aux_PB", "Start_Stuck", "Stalled"] },
  ],
  "e-diagnostics": [
    { on: "press:start", when: AUTO, say: "Auto is on. The log writes a line only when something changes, with the second when it happened." },
    { on: "press:ack", when: RUN, say: "Acknowledge clears the first alarm once both pumps are healthy. The log keeps its lines, because it is the history." },
    { on: "press:stop", when: NO_AUTO, say: "The pumps are off. A normal stop is not an event in this log, though you could add a code for it." },
  ],
  "a-documentation": [
    ...BLOCKED,
    { on: "press:start", when: MOTOR, say: "Read the comment above that rung. It says what the rung is for, and which drawing to open.", show: ["Run_Seal"] },
    { on: "press:stop", when: NO_MOTOR, say: "The comment lists everything that can stop this motor, so nobody has to work it out at two in the morning.", show: ["Run_Seal"] },
    { on: "switch:estop", when: RUN, say: "In this program, the fault lamp also lights for the emergency stop. The comment says so, and the rung agrees with it.", show: ["EStop_OK", "Fault_Lamp"] },
    { on: "press:aux", when: RUN, say: "AUX is not used here, and the comments do not mention it. Good documents describe what is really there." },
  ],
  "e-opcua": [
    { on: "press:start", when: AUTO, say: "You started it at the station. The setpoint still comes from the control room, and the PLC checks it before using it.", show: ["Auto"] },
    { on: "press:scada", when: AUTO, say: "That start came over OPC UA. To the PLC it is one more contact, in parallel with the button.", show: ["SCADA_Start", "Auto"] },
    { on: "press:stop", when: NO_AUTO, say: "The local stop is a real wire. It does not depend on the network.", show: ["Stop_PB"] },
    ...NO_REMOTE,
  ],
  "e-cyber": [
    { on: "press:scada", when: (m) => Boolean(m.Remote_Lock), say: "Remote control is locked, so the command is ignored. Only a person on site can open it again.", show: ["Remote_Lock"], again: true },
    { on: "press:scada", when: (m) => Number(m.Rejects) > 0, say: "The program counts every start that comes within ten seconds of the one before it as a reject. Three rejects lock the control room out.", show: ["Recent", "Rejects"] },
    { on: "press:scada", when: AUTO, say: "One start from the control room is normal, so it is accepted. Try it again straight away, and see what the program thinks.", show: ["Start_Req", "Recent"] },
    { on: "press:start", when: (m) => Boolean(m.Remote_Lock), say: "The station runs in local, because a person is standing here. Remote control stays locked until the key is turned as well.", show: ["Key_Allow", "Remote_Lock"] },
    { on: "press:start", when: AUTO, say: "A local start is always accepted. With the key turned, it also clears a lockout.", show: ["Start_PB", "Key_Allow"] },
    { on: "press:stop", when: NO_AUTO, say: "The local stop works whatever the network is doing.", show: ["Stop_PB"] },
    { on: "switch:key", when: RUN, say: "The key proves that someone is on site. It does nothing alone, because the program also wants the local Start.", show: ["Key_Allow"] },
  ],
  "e-remote-access": [
    { on: "switch:vendor", when: (m) => Boolean(m.Session), say: "Someone on site had turned the key, so the session opens. The amber lamp tells everyone that an outsider is connected.", show: ["Session", "Remote_Lamp"] },
    { on: "switch:vendor", when: RUN, say: "The vendor asked, but the key is off, so nothing opens. The request alone is never enough.", show: ["Remote_Req", "Key_Allow"], again: true },
    { on: "switch:key", when: (m, i) => Boolean(i.Remote_Req), say: "The key came after the request, so nothing opens. The vendor must ask again while the key is on.", show: ["Req_OS", "Key_Allow"] },
    { on: "switch:key", when: RUN, say: "You have allowed remote access. Nothing opens until the vendor asks for it.", show: ["Key_Allow"] },
    { on: "unswitch:key", when: RUN, say: "With the key off, no session can stay open. The person on site always decides.", show: ["Key_Allow", "Session"] },
    { on: "unswitch:vendor", when: RUN, say: "The vendor has gone, so the session is closed.", show: ["Remote_Req", "Session"] },
    { on: "press:start", when: AUTO, say: "The station runs as usual. It does not need a remote session to do its work.", show: ["Auto"] },
    { on: "press:scada", when: RUN, say: "This program does not take a start from the control room." },
  ],
};
