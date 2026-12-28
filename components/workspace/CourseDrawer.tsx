"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { CURRICULUM } from "@/data/curriculum";
import { metaOf } from "@/data/catalog";
import { useSim } from "@/store/sim";
import { IconCheck } from "@/components/ui/icons";

/** Every lesson in order, opened over the workspace. */
export function CourseDrawer({ open, onClose, current }: { open: boolean; onClose: () => void; current: string }) {
  const completed = useSim((s) => s.completed);
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) {
      d.showModal();
      d.querySelector('[aria-current="page"]')?.scrollIntoView({ block: "center" });
    } else if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog ref={ref} onClose={onClose} onClick={(e) => e.target === e.currentTarget && onClose()} aria-label="Course" className="m-0 h-dvh max-h-none w-[min(400px,92vw)] max-w-none bg-[#fbfcfc] p-0 text-ink shadow-2xl backdrop:bg-[#1b2430]/45">
      <div className="flex items-center justify-between border-b border-[#d9dedf] px-5 py-3.5">
        <p className="text-[18px] font-semibold">Your course</p>
        <button type="button" onClick={onClose} className="rounded-md px-2 py-1 text-[14px] font-medium text-[#5d666b] hover:bg-[#eceff0]">Close</button>
      </div>
      <div className="h-[calc(100dvh-57px)] overflow-y-auto px-3 pb-10">
        {CURRICULUM.map((t) => {
          const ids = t.chapters.flatMap((c) => c.lessons.map((l) => l.id));
          return (
            <section key={t.id} className="pt-5">
              <h2 className="flex items-baseline justify-between px-2 text-[17px] font-semibold">
                {t.name}
                <span className="text-[13px] font-medium tabular-nums text-[#5d666b]">{ids.filter((i) => completed[i]).length} of {ids.length}</span>
              </h2>
              {t.chapters.map((c) => (
                <div key={c.id} className="pt-2.5">
                  <h3 className="px-2 text-[13.5px] font-medium text-[#5d666b]">{c.title}</h3>
                  {c.lessons.map((l) => (
                    <Link key={l.id} href={`/learn/${l.id}`} onClick={onClose} aria-current={l.id === current ? "page" : undefined} className={`flex items-center gap-2.5 rounded-md px-2 py-[7px] text-[15px] ${l.id === current ? "bg-ink font-semibold text-white" : "hover:bg-[#eceff0]"}`}>
                      <span className={`flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-full ${completed[l.id] ? "bg-[#0ca678] text-white" : "border-2 border-[#c3c9cb]"}`}>{completed[l.id] && <IconCheck size={11} strokeWidth={3.5} />}</span>
                      <span className="min-w-0 flex-1 truncate">{l.title}</span>
                      {metaOf(l.id)?.free && l.id !== current && <span className="text-[12.5px] font-medium text-[#087f5b]">Free</span>}
                    </Link>
                  ))}
                </div>
              ))}
            </section>
          );
        })}
      </div>
    </dialog>
  );
}
