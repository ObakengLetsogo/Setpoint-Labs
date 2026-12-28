"use client";

import Link from "next/link";
import { useState } from "react";
import { bundleOf, useSim } from "@/store/sim";
import { catalog, type LessonMeta } from "@/data/catalog";
import { roomOf, roomStyle } from "@/data/rooms";
import { IconCheck } from "@/components/ui/icons";
import { Quiz } from "@/components/teach/Quiz";
import { LessonVideo } from "@/components/teach/LessonVideo";
import { WiringTable, WiringView } from "@/components/teach/WiringView";
import { withChips } from "@/components/teach/chips";

export type JobTab = "job" | "learn" | "wiring" | "quiz";
const TABS: [JobTab, string][] = [["job", "Job"], ["learn", "Learn"], ["wiring", "Wiring"], ["quiz", "Quiz"]];

const nextOf = (id: string) => catalog.slice(catalog.findIndex((l) => l.id === id) + 1).find((l) => !l.locked);

function Tick({ state, n }: { state: "done" | "now" | "later"; n: number }) {
  return (
    <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[14px] font-semibold ${state === "done" ? "bg-[#0ca678] text-white" : state === "now" ? "bg-accent text-white" : "bg-[#dfe4e5] text-[#5d666b]"}`}>
      {state === "done" ? <IconCheck size={14} strokeWidth={3} /> : n}
    </span>
  );
}

function Finished({ lesson, onQuiz }: { lesson: LessonMeta; onQuiz: () => void }) {
  const next = nextOf(lesson.id);
  const quizDone = useSim((s) => s.quizScores[lesson.id] !== undefined);
  const strong = "flex h-11 items-center justify-center rounded-md bg-accent px-4 text-[15px] font-semibold text-white hover:brightness-95";
  const quiet = "flex h-11 items-center justify-center rounded-md border-2 border-white/50 px-4 text-[15px] font-semibold text-white hover:border-white";
  return (
    <div className="mt-6 rounded-lg bg-[#0b7a5b] p-5 text-white">
      <p className="font-display text-[38px] font-extrabold uppercase leading-[0.9]">Job done.</p>
      <p className="mt-1 text-[15.5px] leading-[1.5] text-white/90">{quizDone ? "Your machine works and your quiz is marked. Move on when you are ready." : "Ten quick questions will fix it in your memory."}</p>
      <div className="mt-3 grid gap-2">
        {!quizDone && <button type="button" onClick={onQuiz} className={strong}>Take the quiz</button>}
        {next && <Link href={`/learn/${next.id}`} className={quizDone ? strong : quiet}>Next: {next.title}</Link>}
      </div>
    </div>
  );
}

/** The top of the job, painted like the room its machine stands in. */
function JobCard({ lesson, text }: { lesson: LessonMeta; text: string }) {
  return (
    <div className="room -mx-5 -mt-5 mb-6 px-5 pb-6 pt-6" style={roomStyle(roomOf(lesson.rig))}>
      <h1 className="text-balance font-display text-[40px] font-extrabold uppercase leading-[0.9]">{lesson.title}</h1>
      <p className="mt-3 text-[16.5px] leading-[1.5]">{text}</p>
    </div>
  );
}

function Mission({ lesson, onQuiz }: { lesson: LessonMeta; onQuiz: () => void }) {
  const mission = bundleOf(lesson.id)!.mission!;
  const at = useSim((s) => s.missions[lesson.id] ?? 0);
  const [shown, setShown] = useState<Record<number, number>>({});
  const { startMission, setSource } = useSim.getState();
  const all = mission.objectives.length;
  return (
    <div>
      <JobCard lesson={lesson} text={mission.job} />
      <ol className="mt-5 flex flex-col">
        {mission.objectives.map((o, i) => {
          const state = i < at ? "done" : i === at ? "now" : "later";
          const open = shown[i] ?? 0;
          return (
            <li key={o.title} className="relative flex gap-3 pb-5 last:pb-0">
              {i < all - 1 && <span className={`absolute bottom-0 left-[13px] top-8 w-0.5 ${i < at ? "bg-[#0ca678]" : "bg-[#dfe4e5]"}`} />}
              <Tick state={state} n={i + 1} />
              <div className="min-w-0 flex-1 pt-0.5">
                <p className={`text-[16px] font-semibold leading-snug ${state === "later" ? "text-[#5d666b]" : "text-ink"}`}>{o.title}</p>
                {state === "done" && <p className="mt-1 text-[14px] leading-[1.5] text-[#2b6b55]">{o.done}</p>}
                {state === "now" && (
                  <div aria-live="polite">
                    <p className="mt-1 text-[14.5px] leading-[1.5] text-[#3b454a]">{o.text}</p>
                    {o.hints.slice(0, open).map((h, k) => (
                      <p key={k} className="animate-fade-up mt-2 rounded-md bg-[#fff4ec] px-3 py-2 text-[14px] leading-[1.5] text-[#7a3510]">{h}</p>
                    ))}
                    {open < o.hints.length && (
                      <button type="button" onClick={() => setShown({ ...shown, [i]: open + 1 })} className="mt-2 text-[14px] font-semibold text-[#b5450b] hover:underline">
                        {open === 0 ? "Give me a hint" : "Another hint"}
                      </button>
                    )}
                    {open === o.hints.length && i > 0 && (
                      <button type="button" onClick={() => setSource(bundleOf(lesson.id)!.code.join("\n"))} className="mt-2 block text-[14px] font-semibold text-[#b5450b] hover:underline">
                        Show me a working program
                      </button>
                    )}
                  </div>
                )}
              </div>
            </li>
          );
        })}
      </ol>
      {at >= all && <Finished lesson={lesson} onQuiz={onQuiz} />}
      <button type="button" onClick={() => { setShown({}); startMission(); }} className="mt-6 text-[13.5px] font-medium text-[#5d666b] hover:text-ink hover:underline">
        Start this job again
      </button>
    </div>
  );
}

function Guided({ lesson, onQuiz }: { lesson: LessonMeta; onQuiz: () => void }) {
  const bundle = bundleOf(lesson.id)!;
  const done = useSim((s) => Boolean(s.completed[lesson.id]));
  const [ticked, setTicked] = useState<Record<number, boolean>>({});
  return (
    <div>
      <JobCard lesson={lesson} text={bundle.teach.goal} />
      <ol className="mt-5 flex flex-col gap-1">
        {bundle.teach.steps.map((s, i) => (
          <li key={i}>
            <button type="button" aria-pressed={Boolean(ticked[i])} onClick={() => setTicked({ ...ticked, [i]: !ticked[i] })} className="flex w-full gap-3 rounded-md px-1 py-2 text-left hover:bg-[#f1f4f4]">
              <Tick state={ticked[i] ? "done" : "later"} n={i + 1} />
              <span className="min-w-0 pt-0.5 text-[14.5px] leading-[1.5] text-ink">{withChips(s)}</span>
            </button>
          </li>
        ))}
      </ol>
      {done && <Finished lesson={lesson} onQuiz={onQuiz} />}
    </div>
  );
}

/** What to do, why it works, how it is wired, and a quiz. */
export function JobPanel({ lesson, tab, setTab }: { lesson: LessonMeta; tab: JobTab; setTab: (t: JobTab) => void }) {
  const bundle = bundleOf(lesson.id);
  if (!bundle) return null;
  const { teach } = bundle;
  return (
    <div className="flex h-full min-h-0 flex-col bg-[#fbfcfc]">
      <div role="tablist" className="flex shrink-0 gap-5 border-b border-[#d9dedf] px-5">
        {TABS.filter(([id]) => id !== "quiz" || bundle.quiz.length > 0).map(([id, label]) => (
          <button key={id} type="button" role="tab" aria-selected={tab === id} onClick={() => setTab(id)} className={`-mb-px border-b-[3px] pb-2.5 pt-3 text-[15px] font-semibold ${tab === id ? "border-accent text-ink" : "border-transparent text-[#5d666b] hover:text-ink"}`}>
            {label}
          </button>
        ))}
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto px-5 pb-8 pt-5" role="tabpanel">
        {tab === "job" && (bundle.mission ? <Mission lesson={lesson} onQuiz={() => setTab("quiz")} /> : <Guided lesson={lesson} onQuiz={() => setTab("quiz")} />)}
        {tab === "learn" && (
          <div className="flex flex-col gap-6">
            <p className="text-[16px] leading-[1.6] text-ink">{bundle.summary}</p>
            {bundle.video && <LessonVideo video={bundle.video} title={lesson.title} />}
            {teach.tour.map((s) => (
              <section key={s.title}>
                <h3 className="text-[17px] font-semibold text-ink">{s.title}</h3>
                <p className="mt-1 text-[14.5px] leading-[1.55] text-[#3b454a]">{s.lead} {s.body}</p>
              </section>
            ))}
          </div>
        )}
        {tab === "wiring" && (
          <div className="flex flex-col gap-5">
            <WiringView key={lesson.id} wires={teach.wires} />
            <WiringTable wires={teach.wires} />
          </div>
        )}
        {tab === "quiz" && <div className="[&_.sm\:grid-cols-2]:grid-cols-1"><Quiz key={lesson.id} lessonId={lesson.id} questions={bundle.quiz} /></div>}
      </div>
    </div>
  );
}
