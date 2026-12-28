import Link from "next/link";
import Image from "next/image";
import { ENDORSEMENT_CENTS, EXAM_PRICES, FREE_RESIT_AFTER_DAYS, LEVEL_NAMES, LEVELS, PLANS, RESIT_CENTS, VOUCHER_MONTHS, rand, type Level } from "@/config/plans";
import { CURRICULUM } from "@/data/curriculum";
import { ROOMS, roomStyle, type Room } from "@/data/rooms";
import { BuyButton } from "@/components/site/BuyButton";
import { EnquiryForm } from "@/components/site/EnquiryForm";
import { SiteShell } from "@/components/site/SiteShell";
import { IconCheck } from "@/components/ui/icons";

export const metadata = { title: "Pricing · Setpoint Labs" };

const FAQ: [string, string][] = [
  ["What is free?", "The first two Foundation chapters, seven lessons, with the full simulator, plus the sandbox on the motor starter. No card needed."],
  ["How do the levels work?", "Foundation, Professional and Expert. Each level ends in its own exam, and a learner passes one level before sitting the next. Training gives 12 months of access to that level."],
  ["What if I fail an exam?", `You get one free resit ${FREE_RESIT_AFTER_DAYS} days after the attempt. Later resits are ${rand(RESIT_CENTS)}.`],
  ["How do I pay?", "Through Stitch: instant EFT from your bank, card and the other methods Stitch supports. Companies and colleges can also pay by invoice and EFT."],
  ["When does access start?", "As soon as the payment is confirmed by the bank, usually within a minute. You will get a receipt by email."],
  ["Which PLCs does it cover?", "The skills are brand neutral, and every lesson shows its program the way Siemens, Allen Bradley, Schneider, Mitsubishi, Omron and Delta controllers write it. Brand names describe what we teach; we are not affiliated with these companies."],
  ["Is VAT included?", "These are the final prices. No VAT is charged until Setpoint Labs registers for VAT; after that the same prices include it, and receipts show the VAT part."],
];

const card = "rounded-xl border border-[#d5dadb] bg-white p-6";
const display = "font-display font-extrabold uppercase leading-[0.88] tracking-[-0.01em]";

const LEVEL_CARDS: { id: string; level: Level; room: Room; image: string; size: [number, number]; gets: string[] }[] = [
  { id: "level-f", level: "F", room: ROOMS.yellow, image: "motor-starter", size: [1437, 788], gets: ["Wire and program a motor starter", "Timers, counters and safety circuits", "Read drawings and commission a panel"] },
  { id: "level-p", level: "P", room: ROOMS.green, image: "pickplace", size: [1440, 701], gets: ["Sequence conveyors and machines", "Tune PID loops and set up drives", "Design and validate safety systems"] },
  { id: "level-e", level: "E", room: ROOMS.red, image: "safety", size: [1377, 725], gets: ["Structured text and reusable code", "Networks, SCADA and whole plants", "A final plant project with an assessor"] },
];

const lessonsIn = (l: Level) => CURRICULUM.filter((t) => t.level === l).flatMap((t) => t.chapters.flatMap((c) => c.lessons)).length;

export default function PricingPage() {
  const listed = PLANS.filter((p) => p.listed);
  const plan = (id: string) => listed.find((p) => p.id === id)!;
  const bundle = plan("bundle");
  const monthly = plan("learner-month");
  const corporate = listed.filter((p) => p.audience === "employer");
  const college = listed.filter((p) => p.audience === "institution");
  const examVouchers = PLANS.filter((p) => p.id.startsWith("corp-exam-"));
  return (
    <SiteShell wide>
      <div className="grid items-end gap-x-12 gap-y-5 pb-10 pt-4 lg:grid-cols-[7fr_5fr]">
        <h1 className={`${display} text-[clamp(56px,8vw,112px)]`}>Learn it.<br />Prove it.</h1>
        <p className="max-w-[46ch] pb-2 text-[19px] leading-[1.55] text-[#3b454a]">Buy a level, work through its machines for 12 months, then sit the exam. <Link href="/learn/foundations-2" className="font-semibold text-ink underline underline-offset-4">Try the first lessons free</Link> before you pay anything.</p>
      </div>

      <div className="grid gap-3 lg:grid-cols-3">
        {LEVEL_CARDS.map((c) => {
          const p = plan(c.id);
          return (
            <section key={c.id} className="room flex flex-col overflow-hidden rounded-xl" style={roomStyle(c.room)}>
              <div className="p-6 pb-0">
                <h2 className={`${display} text-[56px]`}>{LEVEL_NAMES[c.level]}</h2>
                <p className="mt-3 flex items-baseline gap-2"><span className="text-[34px] font-bold tabular-nums">{rand(p.priceCents)}</span><span className="text-[16px]">for 12 months</span></p>
              </div>
              <Image src={`/machines/${c.image}.webp`} alt="" width={c.size[0]} height={c.size[1]} sizes="(min-width: 1024px) 400px, 100vw" className="my-1 h-auto w-full" />
              <div className="flex flex-1 flex-col p-6 pt-2">
                <ul className="flex flex-1 flex-col gap-2 text-[17px] leading-[1.35]">
                  <li className="font-semibold">{lessonsIn(c.level)} lessons</li>
                  {c.gets.map((g) => <li key={g} className="flex gap-2.5"><IconCheck size={18} strokeWidth={3} className="mt-0.5 shrink-0" />{g}</li>)}
                  <li className="mt-1 text-[15.5px]">Exam {rand(EXAM_PRICES[c.level])}, bought when you are ready</li>
                </ul>
                <div className="[&_button]:!h-13 [&_button]:!rounded-md [&_button]:!bg-ink [&_button]:!text-[17px]"><BuyButton planId={p.id} perSeat={false} minSeats={1} priceCents={p.priceCents} organisation={false} label={`Start ${LEVEL_NAMES[c.level]}`} /></div>
              </div>
            </section>
          );
        })}
      </div>

      <section className="room mt-3 grid overflow-hidden rounded-xl lg:grid-cols-[6fr_6fr]" style={roomStyle(ROOMS.blue)}>
        <div className="p-6 sm:p-10">
          <h2 className={`${display} text-[clamp(48px,5vw,72px)]`}>All three levels, exams included</h2>
          <p className="mt-5 flex flex-wrap items-baseline gap-x-3"><span className="text-[46px] font-bold leading-none tabular-nums">{rand(bundle.priceCents)}</span><span className="text-[17px]">for 12 months</span></p>
          <p className="mt-4 max-w-[44ch] text-[18px] leading-[1.5]">{bundle.blurb} Pay in up to six instalments by arrangement.</p>
          <div className="max-w-[320px] [&_button]:!h-13 [&_button]:!rounded-md [&_button]:!text-[17px]"><BuyButton planId={bundle.id} perSeat={false} minSeats={1} priceCents={bundle.priceCents} organisation={false} label="Get everything" /></div>
        </div>
        <Image src="/machines/mineconv.webp" alt="" width={1440} height={826} sizes="(min-width: 1024px) 640px, 100vw" className="h-auto w-[112%] max-w-none self-end" />
      </section>

      <section className={`${card} mt-3 grid items-center gap-x-10 gap-y-2 sm:grid-cols-[1fr_auto]`}>
        <div>
          <h2 className="text-[24px] font-semibold">Month to month: {rand(monthly.priceCents)}</h2>
          <p className="mt-1 max-w-[62ch] text-[17px] leading-[1.5] text-[#3b454a]">All training on every machine, for as long as you need it. Cancel any time. Exams are bought separately.</p>
        </div>
        <div className="[&_form]:mt-0 [&_form]:sm:w-[220px]"><BuyButton planId={monthly.id} perSeat={false} minSeats={1} priceCents={monthly.priceCents} organisation={false} label="Go monthly" /></div>
      </section>

      <section className="mt-16">
        <h2 className={`${display} text-[48px]`}>Exams</h2>
        <dl className="mt-5 grid gap-x-10 border-t-2 border-ink text-[18px] sm:grid-cols-2">
          {[...LEVELS.map((l) => [`${LEVEL_NAMES[l]} exam`, rand(EXAM_PRICES[l])]), ["Resit, after one free resit", rand(RESIT_CENTS)], ["Brand endorsement", rand(ENDORSEMENT_CENTS)]].map(([k, v]) => (
            <div key={k} className="flex justify-between gap-4 border-b border-[#c9cfd0] py-3.5"><dt>{k}</dt><dd className="font-semibold tabular-nums">{v}</dd></div>
          ))}
        </dl>
      </section>

      <section id="companies" className="mt-16 scroll-mt-6">
        <h2 className={`${display} text-[48px]`}>Companies</h2>
        <p className="mt-4 max-w-[64ch] text-[18px] leading-[1.55] text-[#3b454a]">Per learner, from five learners. 10% off from 20 and 15% off from 50. You get a manager dashboard, monthly reports and records for your WSP and ATR, and can move a seat to someone else. Pay online, or by invoice and EFT.</p>
        <div className="mt-6 grid gap-3 md:grid-cols-2 xl:grid-cols-4">
          {corporate.map((p) => (
            <div key={p.id} className={card}>
              <h3 className="text-[19px] font-semibold">{p.name.replace("Corporate: ", "").replace(/^a/, "A")}</h3>
              <p className="mt-1 text-[28px] font-bold tabular-nums">{rand(p.priceCents)}</p>
              <p className="text-[15px] text-[#5d666b]">per learner, 12 months</p>
              <BuyButton planId={p.id} perSeat minSeats={p.minSeats} priceCents={p.priceCents} organisation label="Buy seats" />
            </div>
          ))}
        </div>
        <details className={`${card} mt-3`}>
          <summary className="cursor-pointer text-[18px] font-semibold">Exam vouchers for your staff</summary>
          <p className="mt-2 text-[16px] text-[#3b454a]">Buy vouchers in bulk and give them out from your dashboard. The same price as for individuals, valid for {VOUCHER_MONTHS} months.</p>
          <div className="mt-2 grid gap-6 md:grid-cols-3">
            {examVouchers.map((p) => (
              <div key={p.id}>
                <p className="mt-3 text-[16px] font-semibold">{p.name}: {rand(p.priceCents)} each</p>
                <BuyButton planId={p.id} perSeat minSeats={1} priceCents={p.priceCents} organisation label="Buy vouchers" />
              </div>
            ))}
          </div>
        </details>
      </section>

      <section id="institutions" className="mt-16 grid scroll-mt-6 gap-6 rounded-2xl border border-[#e4e6e9] bg-white p-6 md:grid-cols-[1fr_1.3fr]">
        <div>
          <h2 className={`${display} text-[48px]`}>Colleges</h2>
          <ul className="mt-4 flex flex-col gap-3 text-[16px] leading-[1.5] text-[#3b454a]">
            {college.map((p) => (
              <li key={p.id}><span className="font-semibold text-ink">{p.name}: </span>about {rand(p.priceCents)} per learner, from {p.minSeats} learners. {p.blurb}</li>
            ))}
            <li>Lecturer accounts, classes, assignments and grading, results reports for your SETA, and supervised exam sittings on campus. Invoice and EFT.</li>
          </ul>
        </div>
        <EnquiryForm />
      </section>

      <section className="mt-16 max-w-[860px]">
        <h2 className={`${display} text-[48px]`}>Questions</h2>
        <div className="mt-4 divide-y divide-[#eef0f2] rounded-2xl border border-[#e4e6e9] bg-white">
          {FAQ.map(([q, a]) => (
            <details key={q} className="group px-5 py-4">
              <summary className="cursor-pointer list-none text-[18px] font-semibold text-ink">{q}</summary>
              <p className="mt-2 text-[16.5px] leading-[1.55] text-[#3b454a]">{a}</p>
            </details>
          ))}
        </div>
      </section>
    </SiteShell>
  );
}
