import Image from "next/image";
import Link from "next/link";
import { primary } from "@/components/site/HomeStart";
import { PlantHero } from "@/components/site/PlantHero";
import { SiteFooter, SiteHeader } from "@/components/site/SiteHeader";
import { LEVEL_NAMES, type Level } from "@/config/plans";
import { isFreeLesson } from "@/data/access";
import { CURRICULUM } from "@/data/curriculum";
import { ROOMS, roomStyle, type Room } from "@/data/rooms";

const wrap = "mx-auto max-w-[1320px] px-4 sm:px-6";
const heading = "text-balance font-display text-[clamp(44px,6vw,84px)] font-extrabold uppercase leading-[0.88] tracking-[-0.01em]";

/** A machine in its own room. The grid gives the bigger rooms to the machines with more to show. */
const MACHINES: { file: string; size: [number, number]; name: string; text: string; room: Room; span: string }[] = [
  { file: "bottling", size: [1440, 799], name: "Bottling line", text: "Fill, cap and count without missing a bottle.", room: ROOMS.coral, span: "lg:col-span-7" },
  { file: "safety", size: [1377, 725], name: "Guarded cell", text: "Wire a light curtain that really stops the arm.", room: ROOMS.red, span: "lg:col-span-5" },
  { file: "pid", size: [1391, 854], name: "Level loop", text: "Tune it until the tank holds still.", room: ROOMS.sky, span: "lg:col-span-4" },
  { file: "pickplace", size: [1440, 701], name: "Pick and place", text: "Sequence cylinders that jam if you get it wrong.", room: ROOMS.green, span: "lg:col-span-4" },
  { file: "mixer", size: [1345, 822], name: "Batch mixer", text: "Run a recipe from first valve to empty tank.", room: ROOMS.yellow, span: "lg:col-span-4" },
];

const PATH: { level: Level; able: string; room: Room }[] = [
  { level: "F", able: "Read a drawing, wire a starter, write ladder logic and commission a simple machine.", room: ROOMS.yellow },
  { level: "P", able: "Program real sequences, tune loops, set up drives and design safety circuits.", room: ROOMS.green },
  { level: "E", able: "Structure large programs, connect a plant and move an old system to a new controller.", room: ROOMS.red },
];

export default function Home() {
  return (
    <div className="overflow-x-clip bg-white text-ink">
      <SiteHeader />
      <main>
        <PlantHero />

        <section className="room relative" style={roomStyle(ROOMS.yellow)}>
          <div className={`${wrap} pb-0 pt-16 sm:pt-24`}>
            <div className="grid items-end gap-x-12 gap-y-6 lg:grid-cols-[7fr_5fr]">
              <h2 className={heading}>Every lesson is a machine that needs you</h2>
              <p className="max-w-[52ch] text-[19px] leading-[1.55]">
                The fan stops when it should not. The belt will not start. Drag in a contact, choose its tag, and see power flow the moment you get it right. The machine marks your work, so any answer that works is right.
              </p>
            </div>
            <Link href="/learn/foundations-2" className="mt-12 block overflow-hidden rounded-t-xl shadow-[0_-10px_80px_-20px_rgba(60,35,0,0.6)] transition-transform duration-300 hover:-translate-y-1.5">
              <Image src="/film/workspace.webp" alt="A lesson in progress: the job on the left, the running fan above, and the learner's ladder program with power flowing below" width={1944} height={1161} sizes="(min-width: 1320px) 1270px, 100vw" className="h-auto w-full" />
            </Link>
          </div>
        </section>

        <section className="bg-white py-16 sm:py-28">
          <div className={wrap}>
            <h2 className={`${heading} max-w-[14ch]`}>The machines you meet at work</h2>
            <p className="mt-5 max-w-[52ch] text-[19px] leading-[1.55] text-[#3b454a]">Put a fault on any of them, then go looking for it. That is most of the job.</p>
            <ul className="mt-11 grid gap-3 sm:grid-cols-2 lg:grid-cols-12">
              {MACHINES.map((m) => (
                <li key={m.file} style={roomStyle(m.room)} className={`room group relative flex min-h-[380px] flex-col justify-between overflow-hidden rounded-xl sm:min-h-[430px] ${m.span}`}>
                  <div className="p-6 pb-0">
                    <h3 className="font-display text-[38px] font-bold uppercase leading-[0.95]">{m.name}</h3>
                    <p className="mt-1.5 max-w-[30ch] text-[17px] leading-[1.4]">{m.text}</p>
                  </div>
                  <Image src={`/machines/${m.file}.webp`} alt="" width={m.size[0]} height={m.size[1]} sizes="(min-width: 1024px) 700px, (min-width: 640px) 60vw, 110vw" className="-mb-3 ml-[4%] h-auto w-[104%] max-w-none transition-transform duration-500 group-hover:scale-[1.035]" />
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section id="course" className="scroll-mt-2">
          <div className={`${wrap} pb-10`}>
            <h2 className={`${heading} max-w-[16ch]`}>From first contact to whole plant</h2>
            <p className="mt-5 max-w-[56ch] text-[19px] leading-[1.55] text-[#3b454a]">Three levels. Each ends in an exam with practical work marked by the machine, and a certificate any employer can check online.</p>
          </div>
          {PATH.map(({ level, able, room }) => {
            const tracks = CURRICULUM.filter((t) => t.level === level);
            const total = tracks.flatMap((t) => t.chapters.flatMap((c) => c.lessons)).length;
            return (
              <section key={level} className="room" style={roomStyle(room)}>
                <div className={`${wrap} grid gap-x-12 gap-y-8 py-12 sm:py-16 lg:grid-cols-[5fr_7fr]`}>
                  <div>
                    <h3 className="font-display text-[clamp(56px,7vw,100px)] font-extrabold uppercase leading-[0.82] tracking-[-0.015em]">{LEVEL_NAMES[level]}</h3>
                    <p className="mt-5 max-w-[36ch] text-[19px] leading-[1.5]">{able}</p>
                    <p className="mt-4 text-[17px] font-semibold">{total} lessons</p>
                  </div>
                  <div className="border-t-2 border-current">
                    {tracks.map((t) => (
                      <details key={t.id} className="group border-b-2 border-current">
                        <summary className="flex cursor-pointer list-none items-baseline justify-between gap-4 py-4 [&::-webkit-details-marker]:hidden">
                          <span className="text-[21px] font-semibold group-hover:underline">{t.name}{t.industry ? " (optional)" : ""}</span>
                          <span className="shrink-0 text-[16px] font-medium">{t.chapters.reduce((n, c) => n + c.lessons.length, 0)} lessons</span>
                        </summary>
                        <div className="grid gap-x-8 gap-y-5 pb-7 pt-1 sm:grid-cols-2">
                          {t.chapters.map((c) => (
                            <div key={c.id}>
                              <h4 className="text-[16px] font-bold">{c.title}</h4>
                              <ul>
                                {c.lessons.map((x) => (
                                  <li key={x.id}>
                                    <Link href={`/learn/${x.id}`} className="flex items-baseline justify-between gap-3 py-1 text-[17px] hover:underline">
                                      {x.title}
                                      {isFreeLesson(x.id) && <span className="text-[14px] font-bold">Free</span>}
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
                </div>
              </section>
            );
          })}
        </section>

        <section className="bg-white">
          <div className={`${wrap} grid items-center gap-10 py-16 sm:py-24 lg:grid-cols-[5fr_7fr]`}>
            <div>
              <h2 className={heading}>Training a team?</h2>
              <p className="mt-5 max-w-[46ch] text-[19px] leading-[1.55] text-[#3b454a]">Give each person a seat, see who has finished what, and get reports for your skills plan. Practical days in Johannesburg put the same skills on real panels.</p>
              <div className="mt-7 flex flex-wrap items-center gap-x-6 gap-y-3">
                <Link href="/pricing#companies" className={primary}>Prices for companies</Link>
                <Link href="/pricing#institutions" className="text-[17px] font-semibold underline underline-offset-4">Colleges</Link>
              </div>
            </div>
            <Image src="/machines/motor-starter.webp" alt="" width={1437} height={788} sizes="(min-width: 1024px) 760px, 100vw" className="h-auto w-full" />
          </div>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
