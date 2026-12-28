"use client";

import { unsetCount } from "@/engine/edit";
import { useSim } from "@/store/sim";

/** One switch for everything that makes a sound: the teacher and the machine. */
export function SoundSwitch() {
  const on = useSim((s) => s.settings.voice || s.settings.sound);
  const setSetting = useSim((s) => s.setSetting);
  return (
    <button
      type="button"
      aria-pressed={on}
      aria-label="Sound"
      title={on ? "Mute the teacher and the machine" : "Turn the sound on"}
      onClick={() => {
        setSetting("voice", !on);
        setSetting("sound", !on);
      }}
      className="flex h-9 w-9 items-center justify-center rounded-md text-[#c5cdcf] hover:bg-white/10 hover:text-white"
    >
      <svg viewBox="0 0 20 20" width={20} height={20} fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M3 7.5v5h3l4 3.5V4L6 7.5z" fill="currentColor" />
        {on ? <path d="M13 7.2a4 4 0 0 1 0 5.6M15.3 5a7 7 0 0 1 0 10" /> : <path d="m13 8 4 4m0-4-4 4" />}
      </svg>
    </button>
  );
}

export function RunSwitch() {
  const running = useSim((s) => s.running);
  const ready = useSim((s) => (s.codeLang === "st" ? Boolean(s.stProgram) : Boolean(s.program) && unsetCount(s.program) === 0));
  const setRunning = useSim((s) => s.setRunning);
  const side = "flex h-9 items-center gap-2 rounded-[5px] px-3.5 text-[14.5px] font-semibold transition-colors";
  return (
    <div role="group" aria-label="PLC mode" className="flex rounded-md bg-black/35 p-[3px]">
      <button type="button" aria-pressed={!running} onClick={() => setRunning(false)} className={`${side} ${running ? "text-[#c5cdcf] hover:text-white" : "bg-[#e8eced] text-ink"}`}>
        <span className={`h-2.5 w-2.5 rounded-[2px] ${running ? "bg-[#7d8a8f]" : "bg-[#d9480f]"}`} /> Stop
      </button>
      <button type="button" aria-pressed={running} disabled={!ready} title={ready ? "Run the program" : "Finish the program first"} onClick={() => !running && setRunning(true)} className={`${side} ${running ? "bg-[#0ca678] text-white" : "text-white hover:bg-white/10 disabled:opacity-40"}`}>
        <span className={`h-2.5 w-2.5 rounded-full ${running ? "bg-white shadow-[0_0_0_4px_rgba(255,255,255,0.3)]" : "bg-[#38d9a9]"}`} /> {running ? "Running" : "Run"}
      </button>
    </div>
  );
}
