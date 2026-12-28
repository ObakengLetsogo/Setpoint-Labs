"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { AutomationApi } from "@/components/AutomationApi";
import { Coach } from "@/components/workspace/Coach";
import { LadderEditor } from "@/components/workspace/LadderEditor";
import { MachineView } from "@/components/workspace/MachineView";
import { OperatorPanel } from "@/components/workspace/OperatorPanel";
import { RunSwitch, SoundSwitch } from "@/components/workspace/Switches";
import { bundleOf, useSim } from "@/store/sim";
import { metaOf } from "@/data/catalog";

const FIRST = "foundations-2";

/**
 * The real bench, on the home page. A visitor gets the first free job; a returning learner gets the
 * lesson they were on. It is the same lesson and the same program as the full screen, so work
 * started here carries on there.
 */
export function HomeBench() {
  const [id, setId] = useState<string | null>(null);
  useSim((s) => s.contentVersion);
  const failed = useSim((s) => Boolean(id && s.contentStatus[id] && s.contentStatus[id] !== "loading"));
  const ready = useSim((s) => s.lessonId) === id;
  const at = useSim((s) => (id ? s.missions[id] : undefined));
  const bundle = id ? bundleOf(id) : undefined;
  const mission = bundle?.mission;

  useEffect(() => {
    void useSim.persist.rehydrate();
    const s = useSim.getState();
    const started = Object.keys(s.ranLessons).length > 0;
    const open = started && metaOf(s.lessonId)?.free ? s.lessonId : FIRST;
    s.setLesson(open);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- known only once this browser's progress is read
    setId(open);
    return () => useSim.getState().setRunning(false);
  }, []);
  useEffect(() => {
    if (ready && mission && at === undefined) useSim.getState().startMission();
  }, [ready, mission, at]);

  const objective = mission?.objectives[at ?? 0];
  const title = id ? metaOf(id)?.title : "";
  return (
    <section aria-label="Try it here" className="overflow-hidden rounded-xl border border-[#bcc4c6] bg-white shadow-[0_24px_60px_-36px_rgba(27,36,48,0.5)]">
      <AutomationApi />
      <div className="flex min-h-[64px] flex-wrap items-center gap-x-4 gap-y-2 bg-anthracite px-4 py-2.5 text-white">
        <p className="min-w-0 flex-1 basis-[260px] text-[16px] leading-[1.4]">
          {objective ? <><b className="font-semibold">{objective.title}.</b> {objective.text}</> : bundle?.teach.goal ?? "Setting up the bench"}
        </p>
        <div className="flex items-center gap-2"><SoundSwitch /><RunSwitch /></div>
      </div>
      {ready && bundle ? (
        <>
          <div className="flex h-[440px] flex-col sm:h-[500px]"><MachineView><Coach mission={mission} remarks={bundle.remarks} rigId={metaOf(id!)?.rig} /></MachineView><OperatorPanel /></div>
          <div className="h-[290px] border-t-[6px] border-anthracite"><LadderEditor key={id} /></div>
          <Link href={`/learn/${id}`} className="flex items-center justify-between gap-4 border-t border-[#d9dedf] px-5 py-4 text-[17px] font-semibold hover:bg-[#f4f6f6]">Open “{title}” full screen <span aria-hidden="true">→</span></Link>
        </>
      ) : (
        <div className="flex h-[560px] items-center justify-center bg-[#eef1f1] px-6 text-center text-[17px] text-[#465156]">{failed ? "The bench did not load. Check your connection and refresh the page." : "Setting up the bench"}</div>
      )}
    </section>
  );
}
