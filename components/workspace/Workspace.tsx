"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { LogoMark } from "@/components/Logo";
import { AutomationApi } from "@/components/AutomationApi";
import { LessonGate } from "@/components/teach/LessonGate";
import { IconChevronLeft, IconChevronRight, IconList } from "@/components/ui/icons";
import { catalog, metaOf } from "@/data/catalog";
import { isSandbox } from "@/data/sandbox";
import { unsetCount } from "@/engine/edit";
import { startSync } from "@/lib/client/sync";
import { bundleOf, useRig, useSim } from "@/store/sim";
import { CourseDrawer } from "./CourseDrawer";
import { JobPanel, type JobTab } from "./JobPanel";
import { LadderEditor } from "./LadderEditor";
import { MachineView } from "./MachineView";
import { OperatorPanel } from "./OperatorPanel";

type View = "ladder" | "text" | "st";

function RunSwitch() {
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

function TextEditor({ st }: { st: boolean }) {
  const lessonId = useSim((s) => s.lessonId);
  const value = useSim((s) => (st ? s.stSources[lessonId] : s.sources[lessonId]));
  const error = useSim((s) => (st ? s.stError : s.error));
  const setSource = useSim((s) => s.setSource);
  const [fallback, setFallback] = useState("");
  useEffect(() => {
    // Structured text is translated from the ladder until it is edited.
    if (st) void import("@/store/sim").then((m) => setFallback(m.defaultST(lessonId)));
  }, [st, lessonId]);
  const text = value ?? fallback;
  const gutter = useRef<HTMLPreElement>(null);
  return (
    <div className="flex h-full min-h-0 flex-col bg-white">
      <div className="flex min-h-0 flex-1 font-mono text-[14px] leading-[1.7]">
        <pre ref={gutter} aria-hidden="true" className="w-12 shrink-0 select-none overflow-hidden bg-[#f4f6f6] py-3 pr-3 text-right text-[#8b979b]">{text.split("\n").map((_, i) => i + 1).join("\n")}</pre>
        <textarea aria-label="Program text" value={text} spellCheck={false} wrap="off" onChange={(e) => setSource(e.target.value)} onScroll={(e) => gutter.current && (gutter.current.scrollTop = e.currentTarget.scrollTop)} className="min-w-0 flex-1 resize-none bg-white p-3 text-ink outline-none" />
      </div>
      {error && <p className="shrink-0 border-t border-[#f3c5c1] bg-[#fdeceb] px-4 py-2 text-[13.5px] text-[#8c1d18]">{error.message}</p>}
    </div>
  );
}

function ProgramPane({ stOnly }: { stOnly: boolean }) {
  const lessonId = useSim((s) => s.lessonId);
  const codeLang = useSim((s) => s.codeLang);
  const setCodeLang = useSim((s) => s.setCodeLang);
  const [text, setText] = useState(false);
  const view: View = codeLang === "st" ? "st" : text ? "text" : "ladder";
  const pick = (v: View) => {
    setText(v === "text");
    setCodeLang(v === "st" ? "st" : "ladder");
  };
  const options: [View, string][] = stOnly ? [["st", "Structured text"]] : [["ladder", "Ladder"], ["text", "Ladder as text"], ["st", "Structured text"]];
  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex h-9 shrink-0 items-center gap-1 bg-[#dde2e3] px-2">
        {options.map(([v, label]) => (
          <button key={v} type="button" aria-pressed={view === v} onClick={() => pick(v)} className={`h-full border-b-2 px-3 text-[13.5px] font-semibold ${view === v ? "border-ink text-ink" : "border-transparent text-[#5d666b] hover:text-ink"}`}>
            {label}
          </button>
        ))}
      </div>
      <div className="min-h-0 flex-1">{view === "ladder" ? <LadderEditor key={lessonId} /> : <TextEditor st={view === "st"} />}</div>
    </div>
  );
}

/** The learner's screen: the job on the left, the machine and its program on the right. */
export function Workspace({ lessonId }: { lessonId: string }) {
  const lesson = metaOf(lessonId);
  const sandbox = isSandbox(lessonId);
  const rig = useRig();
  const [drawer, setDrawer] = useState(false);
  const [tab, setTab] = useState<JobTab>("job");
  const [pane, setPane] = useState<"job" | "program">("job");
  const [split, setSplit] = useState(50);
  const right = useRef<HTMLDivElement>(null);
  useSim((s) => s.contentVersion);
  // The store opens this lesson after the first render; until then it still holds the last one.
  const ready = useSim((s) => s.lessonId) === lessonId;
  const status = useSim((s) => s.contentStatus[lessonId]);
  const user = useSim((s) => s.account?.user);
  const bundle = bundleOf(lessonId);
  const account = useSim((s) => s.account);
  // The motor starter is free to play with; the other machines come with a plan.
  const locked = sandbox && rig.id !== "motor-starter" && !account?.paid;

  useEffect(() => {
    void useSim.persist.rehydrate();
    useSim.getState().setLesson(lessonId);
    void useSim.getState().loadAccount().then(startSync);
    return () => useSim.getState().setRunning(false);
  }, [lessonId]);

  useEffect(() => {
    if (ready && bundle?.mission && useSim.getState().missions[lessonId] === undefined) useSim.getState().startMission();
  }, [ready, bundle, lessonId]);

  const i = catalog.findIndex((l) => l.id === lessonId);
  const step = "flex h-9 w-8 items-center justify-center rounded-md text-[#c5cdcf] hover:bg-white/10 hover:text-white";
  const open = (sandbox && !locked) || Boolean(bundle);

  const drag = (e: React.PointerEvent) => {
    const box = right.current!.getBoundingClientRect();
    e.currentTarget.setPointerCapture(e.pointerId);
    const el = e.currentTarget as HTMLElement;
    const move = (ev: PointerEvent) => setSplit(Math.min(75, Math.max(25, ((ev.clientY - box.top) / box.height) * 100)));
    const up = () => {
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerup", up);
    };
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerup", up);
  };

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-[#dde2e3] text-ink">
      <AutomationApi />
      <header className="flex h-[54px] shrink-0 items-center gap-2 bg-anthracite px-3 text-white">
        <Link href="/" aria-label="Setpoint Labs home" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-[#f4f6f6]"><LogoMark className="h-6 w-6" /></Link>
        <button type="button" onClick={() => setDrawer(true)} className="flex h-9 min-w-0 items-center gap-2 rounded-md px-2.5 text-left hover:bg-white/10">
          <IconList size={17} />
          <span className="truncate text-[16px] font-semibold">{lesson?.title ?? `Sandbox: ${rig.name.toLowerCase()}`}</span>
        </button>
        {lesson && (
          <div className="hidden items-center sm:flex">
            {catalog[i - 1] && <Link href={`/learn/${catalog[i - 1].id}`} aria-label={`Previous: ${catalog[i - 1].title}`} className={step}><IconChevronLeft size={17} /></Link>}
            {catalog[i + 1] && <Link href={`/learn/${catalog[i + 1].id}`} aria-label={`Next: ${catalog[i + 1].title}`} className={step}><IconChevronRight size={17} /></Link>}
          </div>
        )}
        <div className="ml-auto flex shrink-0 items-center gap-3">
          <Link href={user ? "/account" : `/login?next=${encodeURIComponent(`/learn/${lessonId}`)}`} className="hidden text-[14.5px] font-medium text-[#c5cdcf] hover:text-white md:block">{user ? user.name.split(" ")[0] : "Sign in"}</Link>
          {open && <RunSwitch />}
        </div>
      </header>

      {open && ready ? (
        <div className="flex min-h-0 flex-1 flex-col lg:grid lg:grid-cols-[372px_minmax(0,1fr)]">
          <aside className={`order-3 min-h-0 border-r border-[#b9c1c3] lg:order-1 lg:block ${sandbox ? "lg:hidden" : ""} ${pane === "job" && !sandbox ? "flex-1" : "hidden"}`}>
            {lesson && <JobPanel lesson={lesson} tab={tab} setTab={setTab} />}
          </aside>
          <div ref={right} className={`order-1 flex min-h-0 flex-col lg:order-2 ${sandbox ? "lg:col-span-2" : ""} ${pane === "program" || sandbox ? "flex-1" : ""}`}>
            <div className="flex h-[40dvh] shrink-0 flex-col lg:h-[var(--split)]" style={{ "--split": `${split}%` } as React.CSSProperties}>
              <MachineView />
              <OperatorPanel />
            </div>
            <div role="separator" aria-orientation="horizontal" aria-label="Resize" onPointerDown={drag} className="hidden h-2 shrink-0 cursor-row-resize touch-none items-center justify-center bg-anthracite lg:flex">
              <span className="h-0.5 w-10 rounded bg-white/40" />
            </div>
            {!sandbox && (
              <div className="flex shrink-0 bg-anthracite p-1 lg:hidden">
                {(["job", "program"] as const).map((p) => (
                  <button key={p} type="button" aria-pressed={pane === p} onClick={() => setPane(p)} className={`h-9 flex-1 rounded text-[15px] font-semibold ${pane === p ? "bg-[#f4f6f6] text-ink" : "text-[#c5cdcf]"}`}>{p === "job" ? "Job" : "Program"}</button>
                ))}
              </div>
            )}
            <div className={`min-h-0 flex-1 lg:block ${pane === "program" || sandbox ? "" : "hidden"}`}><ProgramPane stOnly={Boolean(bundle?.stOnly)} /></div>
          </div>
        </div>
      ) : (
        <div className="min-h-0 flex-1 overflow-y-auto"><div className="mx-auto w-full max-w-[820px] px-4 py-10">{lesson && <LessonGate lesson={lesson} status={status} />}
          {locked && account && (
            <section className="rounded-xl bg-white px-6 py-10 text-center">
              <h1 className="text-[24px] font-semibold">Free play on the {rig.name.toLowerCase()} comes with a plan</h1>
              <p className="mx-auto mt-2 max-w-[44ch] text-[16px] leading-[1.55] text-[#3b454a]">Any level or the monthly plan opens the sandbox on every machine. The motor starter is free.</p>
              <div className="mt-6 flex flex-wrap justify-center gap-3">
                <Link href="/pricing" className="rounded-md bg-accent px-5 py-3 text-[16px] font-semibold text-white">See plans</Link>
                <Link href="/learn/sandbox:motor-starter" className="rounded-md border border-[#98a2a5] px-5 py-3 text-[16px] font-semibold">Use the motor starter</Link>
              </div>
            </section>
          )}
        </div></div>
      )}
      <CourseDrawer open={drawer} onClose={() => setDrawer(false)} current={lessonId} />
    </div>
  );
}
