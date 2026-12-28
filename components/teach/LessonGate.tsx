"use client";

import Image from "next/image";
import Link from "next/link";
import type { LessonMeta } from "@/data/catalog";
import type { ContentStatus } from "@/store/sim";
import { useSim } from "@/store/sim";
import type { RigId } from "@/data/curriculum";
import { roomOf, roomStyle } from "@/data/rooms";
import { LEVEL_NAMES } from "@/config/plans";
import { levelOfLesson } from "@/data/access";

/** Machines with a picture in public/machines. */
const PICTURES: Partial<Record<RigId, string>> = { "motor-starter": "motor-starter", bottling: "bottling", conveyor: "conveyor", mixer: "mixer", pid: "pid", pickplace: "pickplace", pumps: "pumps", dewater: "pumps", safety: "safety", mineconv: "mineconv" };

/** Stands in for a lesson while its content loads, or explains how to unlock it. */
export function LessonGate({ lesson, status }: { lesson: LessonMeta; status: ContentStatus | undefined }) {
  const retry = () => useSim.getState().loadContent(lesson.id);
  if (!status || status === "loading")
    return (
      <section id="lesson" className="rounded-2xl border border-[#e4e6e9] bg-white p-6">
        <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-muted-ink">{lesson.chip} · loading</p>
        <p className="mt-2 text-[20px] font-semibold text-ink">{lesson.title}</p>
        <div className="mt-5 space-y-3">
          {[85, 70, 55].map((w) => (
            <div key={w} className="h-4 animate-pulse rounded bg-[#eef0f2]" style={{ width: `${w}%` }} />
          ))}
        </div>
      </section>
    );
  const next = encodeURIComponent(`/learn/${lesson.id}`);
  const level = levelOfLesson(lesson.id);
  const levelName = level ? `Level ${"FPE".indexOf(level) + 1}: ${LEVEL_NAMES[level]}` : "the full course";
  const picture = PICTURES[lesson.rig];
  const strong = "rounded-md bg-ink px-5 py-3 text-[17px] font-semibold text-white hover:bg-black";
  return (
    <section id="lesson" className="room overflow-hidden rounded-xl" style={roomStyle(roomOf(lesson.rig))}>
      <div className="px-6 pt-8 sm:px-9">
        <h2 className="text-balance font-display text-[clamp(44px,7vw,72px)] font-extrabold uppercase leading-[0.88]">{lesson.title}</h2>
        <p className="mt-4 max-w-[46ch] text-[18px] leading-[1.5]">
          {status === "signin" && `Sign in to open this lesson. It is part of ${levelName}. The first Foundation lessons are free, with no account.`}
          {status === "upgrade" && `This lesson is part of ${levelName}. Buy that level, all three, or go monthly to open it.`}
          {status === "error" && "This lesson did not load. Check your connection and try again."}
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          {status === "signin" && (
            <>
              <Link href={`/login?next=${next}`} className={strong}>Sign in</Link>
              <Link href={`/signup?next=${next}`} className="rounded-md border-2 border-current px-5 py-3 text-[17px] font-semibold">Create an account</Link>
            </>
          )}
          {status === "upgrade" && <Link href="/pricing" className={strong}>See prices</Link>}
          {status === "error" && <button type="button" onClick={retry} className={strong}>Try again</button>}
        </div>
      </div>
      {picture ? <Image src={`/machines/${picture}.webp`} alt="" width={1440} height={800} sizes="(min-width: 768px) 760px, 100vw" className="mt-2 h-auto w-full" /> : <div className="h-10" />}
    </section>
  );
}
