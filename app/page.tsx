import Link from "next/link";
import { HomeBench } from "@/components/site/HomeBench";
import { HomeStart } from "@/components/site/HomeStart";
import { SiteFooter, SiteHeader } from "@/components/site/SiteHeader";
import { LEVEL_NAMES, type Level } from "@/config/plans";
import { isFreeLesson } from "@/data/access";
import { CURRICULUM } from "@/data/curriculum";

const wrap = "mx-auto max-w-[1200px] px-4 sm:px-6";

const PATH: { level: Level; able: string }[] = [
  { level: "F", able: "Read a drawing, wire a starter, write ladder logic and commission a simple machine." },
  { level: "P", able: "Program real sequences, tune loops, set up drives and design safety circuits." },
  { level: "E", able: "Structure large programs, connect a plant and move an old system to a new controller." },
];

export default function Home() {
  return (
    <div className="bg-[#f4f6f6] text-ink">
      <SiteHeader />
      <main>
        <div className={`${wrap} pb-16 pt-10 sm:pt-14`}>
          <div className="mb-8 flex flex-wrap items-end justify-between gap-x-10 gap-y-6">
            <div>
              <h1 className="max-w-[20ch] text-balance text-[38px] font-semibold leading-[1.08] tracking-[-0.02em] sm:text-[52px]">Learn PLCs on real working machines</h1>
              <p className="mt-4 max-w-[54ch] text-[18.5px] leading-[1.55] text-[#3b454a]">Press the buttons, change the code, and a teacher explains what happens. Try it here, free, with nothing to install.</p>
            </div>
            <HomeStart />
          </div>
          <HomeBench />
        </div>

        <section id="course" className="scroll-mt-4 bg-white py-16 sm:py-20">
          <div className={wrap}>
            <h2 className="text-[32px] font-semibold tracking-[-0.015em]">The course</h2>
            <p className="mt-2 max-w-[62ch] text-[17.5px] leading-[1.55] text-[#3b454a]">Three levels. Each ends in an exam with practical work marked by the machine, and a certificate employers can check online.</p>
            {PATH.map(({ level, able }) => {
              const tracks = CURRICULUM.filter((t) => t.level === level);
              return (
                <section key={level} className="mt-10 grid gap-x-12 gap-y-3 border-t border-[#aeb7ba] pt-6 lg:grid-cols-[300px_minmax(0,1fr)]">
                  <div>
                    <h3 className="text-[24px] font-semibold">{LEVEL_NAMES[level]}</h3>
                    <p className="mt-1.5 text-[16.5px] leading-[1.5] text-[#3b454a]">{able}</p>
                  </div>
                  <div className="lg:-mt-3">
                    {tracks.map((t) => (
                      <details key={t.id} className="group border-b border-[#dde2e3] last:border-0">
                        <summary className="flex cursor-pointer list-none items-baseline justify-between gap-4 py-3.5 [&::-webkit-details-marker]:hidden">
                          <span className="text-[18px] font-medium group-hover:underline">{t.name}{t.industry ? " (optional)" : ""}</span>
                          <span className="shrink-0 text-[15.5px] text-[#5d666b]">{t.chapters.reduce((n, c) => n + c.lessons.length, 0)} lessons</span>
                        </summary>
                        <div className="grid gap-x-8 gap-y-5 pb-6 sm:grid-cols-2">
                          {t.chapters.map((c) => (
                            <div key={c.id}>
                              <h4 className="text-[15.5px] font-semibold text-[#5d666b]">{c.title}</h4>
                              <ul>
                                {c.lessons.map((x) => (
                                  <li key={x.id}>
                                    <Link href={`/learn/${x.id}`} className="flex items-baseline justify-between gap-3 py-1 text-[16.5px] hover:underline">
                                      {x.title}
                                      {isFreeLesson(x.id) && <span className="text-[14px] font-semibold text-[#087f5b]">Free</span>}
                                    </Link>
                                  </li>
                                ))}
                              </ul>
                            </div>
                          ))}
                        </div>
                      </details>
                    ))}
                  </div>
                </section>
              );
            })}
            <p className="mt-12 border-t border-[#aeb7ba] pt-6 text-[17.5px] leading-[1.6]">
              See the <Link href="/pricing" className="font-semibold underline underline-offset-4">prices</Link>. Training a team or a class? There are seats and reports for <Link href="/pricing#companies" className="font-semibold underline underline-offset-4">companies</Link> and <Link href="/pricing#institutions" className="font-semibold underline underline-offset-4">colleges</Link>.
            </p>
          </div>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
