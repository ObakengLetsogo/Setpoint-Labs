"use client";

import Link from "next/link";
import { useEffect } from "react";
import { catalog, metaOf } from "@/data/catalog";
import { useSim } from "@/store/sim";

export const primary = "inline-flex min-h-13 items-center justify-center rounded-md bg-accent px-6 py-3 text-[17px] font-semibold text-white shadow-[0_10px_24px_-10px_rgba(242,107,29,0.9)] hover:brightness-95";
const quiet = "inline-flex min-h-13 items-center justify-center rounded-md border border-[#98a2a5] bg-white/60 px-6 py-3 text-[17px] font-semibold text-ink hover:border-ink";

/** A first visit starts on the free job; a returning learner goes straight back to where they were. */
export function HomeStart() {
  const completed = useSim((s) => s.completed);
  const started = useSim((s) => Object.keys(s.ranLessons).length > 0 || Object.values(s.completed).some(Boolean));
  const here = useSim((s) => metaOf(s.lessonId));
  useEffect(() => void useSim.persist.rehydrate(), []);
  const next = !started ? undefined : here && !completed[here.id] ? here : catalog.find((l) => !l.locked && !completed[l.id]);
  return (
    <div className="flex flex-wrap gap-3">
      <Link href={`/learn/${next?.id ?? "foundations-2"}`} className={primary}>{next ? `Continue: ${next.title}` : "Fix your first machine"}</Link>
      <Link href="#course" className={quiet}>See the course</Link>
    </div>
  );
}
