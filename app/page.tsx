import Image from "next/image";
import Link from "next/link";
import { HomeStart, primary } from "@/components/site/HomeStart";
import { SiteFooter, SiteHeader } from "@/components/site/SiteHeader";
import { LEVEL_NAMES, LEVELS, type Level } from "@/config/plans";
import { isFreeLesson } from "@/data/access";
import { CURRICULUM } from "@/data/curriculum";

const wrap = "mx-auto max-w-[1200px] px-4 sm:px-6";
const heading = "text-balance font-display text-[36px] font-bold leading-[1.02] sm:text-[48px]";

const MACHINES: { file: string; name: string; text: string }[] = [
  { file: "pid", name: "Level and flow loop", text: "Tune a PID loop until the tank holds still." },
  { file: "bottling", name: "Bottling line", text: "Fill, cap and count without missing a bottle." },
  { file: "safety", name: "Guarded machine cell", text: "Wire a light curtain that really stops the arm." },
  { file: "mixer", name: "Batch mixer", text: "Run a recipe from first valve to empty tank." },
  { file: "pickplace", name: "Pick and place", text: "Sequence cylinders that jam if you get it wrong." },
  { file: "conveyor", name: "Conveyor", text: "Start it safely, stop it when a part gets stuck." },
];

const ABLE: Record<Level, string> = {
  F: "Read a drawing, wire a starter, write ladder logic and commission a simple machine.",
  P: "Program real sequences, tune loops, set up drives and design safety circuits.",
  E: "Structure large programs, connect a plant and move an old system to a new controller.",
};

export default function Home() {
  return (
    <div className="bg-[#f1f3f3] text-ink">
      <SiteHeader />
      <main>
        <section className="stage-room overflow-hidden">
          <div className={`${wrap} grid items-center gap-x-6 pb-8 pt-10 lg:min-h-[620px] lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:py-6`}>
            <div>
              <h1 className="text-balance font-display text-[52px] font-extrabold leading-[0.94] tracking-[-0.01em] sm:text-[74px]">Learn PLCs by running the plant</h1>
              <p className="mb-7 mt-5 max-w-[46ch] text-[18.5px] leading-[1.55] text-[#2f393d]">
                Write real ladder logic, press Run, and watch the machine do exactly what you told it. Break it, find the fault, fix it. All in your browser, with nothing to install.
              </p>
              <HomeStart />
              <p className="mt-4 text-[15px] text-[#465156]">The first lessons are free. No account, no card.</p>
            </div>
            <Image src="/machines/mine-cutout.webp" alt="A 3D ore crusher feeding two conveyors and a stockpile, with its control desk and PLC" width={1400} height={875} priority sizes="(min-width: 1024px) 780px, 100vw" className="soft-edge mt-6 h-auto w-full max-w-none lg:mt-0 lg:w-[118%]" />
          </div>
        </section>

        <section className="bg-white py-16 sm:py-24">
          <div className={wrap}>
            <div className="grid gap-x-12 gap-y-4 lg:grid-cols-2">
              <h2 className={heading}>Every lesson is a job, not a page to read</h2>
              <p className="max-w-[58ch] text-[17.5px] leading-[1.6] text-[#3b454a]">
                Someone has a machine that misbehaves. You get the machine, its controls and its program. Drag in a contact, choose a tag, and see the power flow the moment it is right. Your work is checked by what the machine does, so any solution that works, works.
              </p>
            </div>
            <Link href="/learn/foundations-2" className="mt-10 block overflow-hidden rounded-xl border border-[#c3c9cb] shadow-[0_30px_70px_-30px_rgba(27,36,48,0.55)]">
              <Image src="/machines/workspace.webp" alt="A lesson in progress: the job on the left, the running fan above, and the learner's ladder program with power flowing below" width={1944} height={1161} sizes="(min-width: 1200px) 1150px, 100vw" className="h-auto w-full" />
            </Link>
          </div>
        </section>

        <section className="py-16 sm:py-24">
          <div className={wrap}>
            <h2 className={heading}>Machines you will meet at work</h2>
            <p className="mt-3 max-w-[60ch] text-[17.5px] leading-[1.6] text-[#3b454a]">They move, jam and trip like the real ones, and you can put a fault on any of them and go looking for it.</p>
            <ul className="mt-9 grid gap-x-6 gap-y-9 sm:grid-cols-2 lg:grid-cols-3">
              {MACHINES.map((m) => (
                <li key={m.file}>
                  <div className="overflow-hidden rounded-xl">
                    <Image src={`/machines/${m.file}.webp`} alt="" width={760} height={472} sizes="(min-width: 1024px) 380px, (min-width: 640px) 50vw, 100vw" className="aspect-[8/5] h-auto w-full scale-[1.04] object-cover" />
                  </div>
                  <h3 className="mt-3.5 text-[19px] font-semibold">{m.name}</h3>
                  <p className="text-[16px] leading-[1.5] text-[#465156]">{m.text}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section id="course" className="scroll-mt-4 bg-white py-16 sm:py-24">
          <div className={wrap}>
            <h2 className={heading}>Three levels, from first contact to whole plant</h2>
            <p className="mt-3 max-w-[60ch] text-[17.5px] leading-[1.6] text-[#3b454a]">Each level ends in an exam with practical assessments marked by the machine. Pass and you get a certificate any employer can check online.</p>
            <div className="mt-10 flex flex-col gap-14">
              {LEVELS.map((l) => {
                const tracks = CURRICULUM.filter((t) => t.level === l);
                const total = tracks.flatMap((t) => t.chapters.flatMap((c) => c.lessons)).length;
                return (
                  <section key={l} className="grid gap-x-12 gap-y-5 border-t-2 border-ink pt-5 lg:grid-cols-[300px_minmax(0,1fr)]">
                    <div>
                      <h3 className="font-display text-[34px] font-bold leading-none">{LEVEL_NAMES[l]}</h3>
                      <p className="mt-3 text-[16px] leading-[1.55] text-[#3b454a]">{ABLE[l]}</p>
                      <p className="mt-3 text-[15px] font-semibold">{total} lessons</p>
                    </div>
                    <div>
                      {tracks.map((t) => (
                        <details key={t.id} className="group border-b border-[#d9dedf]">
                          <summary className="flex cursor-pointer list-none items-baseline justify-between gap-4 py-3.5 [&::-webkit-details-marker]:hidden">
                            <span className="text-[18.5px] font-semibold">{t.name}{t.industry ? " (optional)" : ""}</span>
                            <span className="shrink-0 text-[15px] text-[#5d666b] group-open:hidden">{t.chapters.reduce((n, c) => n + c.lessons.length, 0)} lessons</span>
                          </summary>
                          <div className="grid gap-x-8 gap-y-5 pb-6 sm:grid-cols-2">
                            {t.chapters.map((c) => (
                              <div key={c.id}>
                                <h4 className="text-[15px] font-semibold text-[#5d666b]">{c.title}</h4>
                                <ul>
                                  {c.lessons.map((x) => (
                                    <li key={x.id}>
                                      <Link href={`/learn/${x.id}`} className="flex items-baseline justify-between gap-3 py-1 text-[16px] hover:text-[#b5450b] hover:underline">
                                        {x.title}
                                        {isFreeLesson(x.id) && <span className="text-[13.5px] font-semibold text-[#087f5b]">Free</span>}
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
            </div>
          </div>
        </section>

        <section className="bg-anthracite py-16 text-white sm:py-24">
          <div className={`${wrap} grid items-center gap-10 lg:grid-cols-2`}>
            <div>
              <h2 className={heading}>Training a team, or a class?</h2>
              <p className="mt-4 max-w-[54ch] text-[17.5px] leading-[1.6] text-[#d3dadc]">Give each person a seat, see who has finished what, and get reports for your skills plan. Practical days in Johannesburg put the same skills on real panels.</p>
              <div className="mt-7 flex flex-wrap items-center gap-x-6 gap-y-3">
                <Link href="/pricing#companies" className={primary}>Prices for companies</Link>
                <Link href="/pricing#institutions" className="text-[17px] font-semibold text-white underline underline-offset-4">Colleges</Link>
              </div>
            </div>
            <Image src="/machines/fan-cutout.webp" alt="" width={1400} height={875} sizes="(min-width: 1024px) 580px, 100vw" className="soft-edge h-auto w-full" />
          </div>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
