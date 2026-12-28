import Link from "next/link";
import { Suspense } from "react";
import { beginRecert, beginEndorsement, beginExam, bookExam, cancelBooking, openAtCentre } from "@/app/actions/exams";
import { RECERT_CENTS, ENDORSE_BRANDS, ENDORSEMENT_CENTS, EXAM_PRICES, LEVEL_NAMES, LEVELS, RESIT_CENTS, rand } from "@/config/plans";
import { ENDORSE_SPEC } from "@/data/exam-bank/endorsements";
import { endorsementStatus } from "@/lib/server/endorsements";
import { RECERT_SPEC, recertStatuses } from "@/lib/server/recert";
import { requireUser } from "@/lib/server/auth";
import { CENTRE_LEVELS, EXAM_SPEC, NO_SHOW_MS, PASS_PCT, examStatus } from "@/lib/server/exams";
import { activeCentres, bookingsFor, sessionsAt } from "@/lib/server/centres";
import { BuyButton } from "@/components/site/BuyButton";
import { SiteShell, Skeleton, accentButtonClass, ghostButtonClass } from "@/components/site/SiteShell";

export const metadata = { title: "Exams · Setpoint Labs" };

const PRACTICAL = { F: "Fundamentals and Installation", P: "Machines, Process, Platforms and Safety Systems", E: "Advanced Programming and Plant Systems" } as const;

async function load(userId: string) {
  const now = new Date();
  const [all, centres, bookings, endorse, recert] = await Promise.all([
    Promise.all(LEVELS.map((l) => examStatus(userId, l, now))),
    activeCentres(),
    bookingsFor(userId),
    Promise.all(ENDORSE_BRANDS.map((b) => endorsementStatus(userId, b.id, now))),
    recertStatuses(userId, now),
  ]);
  const sessions = await Promise.all(centres.map(async (c) => ({ centre: c, slots: await sessionsAt(c.id, now) })));
  return { all, centres, bookings, sessions, endorse, recert, now: now.getTime() };
}

async function Exams({ error, booked: justBooked }: { error?: string; booked?: boolean }) {
  const user = await requireUser("/exams");
  const { all, centres, bookings, sessions, endorse, recert, now } = await load(user.id);
  const when = (d: Date) => d.toLocaleString("en-ZA", { timeZone: "Africa/Johannesburg", weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
  return (
    <div className="flex flex-col gap-4">
      <section className="rounded-2xl border border-[#e4e6e9] bg-white p-6">
        <p className="font-mono text-[10.5px] uppercase tracking-[0.2em] text-[#d9591a]">Level exams</p>
        <h1 className="mt-1 font-display text-[28px] font-bold text-ink">Prove your skill</h1>
        <p className="mt-2 text-[14px] leading-[1.6] text-[#4b5058]">
          Each level exam has a timed theory paper and a practical part: the level&apos;s practical assessments, marked by hidden tests. You need {PASS_PCT}% on the theory and every practical assessment passed. Pass one level before sitting the next, unless your <Link href="/rpl" className="underline">prior learning is recognised</Link>. A pass earns a certificate of competence with a public verify page.
        </p>
        {justBooked && <p className="mt-3 rounded-xl bg-[#eef8f3] px-4 py-3 text-[13.5px] text-[#1b6b4a]">Your sitting is booked. We will see you at the centre.</p>}
        {error && <p role="alert" className="mt-3 rounded-xl bg-[#fdf0ef] px-4 py-3 text-[13.5px] text-[#9b2c2c]">{error === "busy" ? "Too many starts. Try again in an hour." : error}</p>}
      </section>
      {all.map((s, i) => {
        const l = s.level;
        return (
          <section key={l} className="rounded-2xl border border-[#e4e6e9] bg-white p-6">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="text-[18px] font-semibold text-ink">Level {i + 1}: {LEVEL_NAMES[l]} exam</h2>
              <span className={`font-mono text-[11px] uppercase tracking-[0.14em] ${s.passed ? "text-run" : "text-muted-ink"}`}>{s.passed ? "Passed" : s.lastPct != null ? `Last theory ${s.lastPct}%` : "Not sat"}</span>
            </div>
            <p className="mt-2 text-[13.5px] leading-[1.6] text-[#4b5058]">
              Theory: {EXAM_SPEC[l].questions} questions in {EXAM_SPEC[l].minutes} minutes{CENTRE_LEVELS.includes(l) ? ", written at a partner exam centre" : ", online"}. Practical: the {PRACTICAL[l]} assessments.
              {l === "E" && " The Expert level also needs the final plant project and a 30 minute interview, signed off by an assessor."}
            </p>
            {s.waitingFor && <p className="mt-2 rounded-xl bg-[#fff6e8] px-4 py-2.5 text-[13px] text-[#8a5a12]">Passed. {s.waitingFor}</p>}
            {l === "E" && s.passed && <Link href="/exams/project" className={`${accentButtonClass} mt-2`}>Your final plant project</Link>}
            <p className="mt-1 text-[13px] text-muted-ink">Exam credits: {s.credits}{s.freeResitFrom ? ` · free resit from ${s.freeResitFrom.toISOString().slice(0, 10)}` : ""}</p>
            <div className="mt-4 flex flex-wrap items-start gap-3">
              {s.openAttempt && <Link href={`/exams/${s.openAttempt}`} className={accentButtonClass}>Continue the exam</Link>}
              {CENTRE_LEVELS.includes(l) && (() => {
                const booked = bookings.find((b) => b.level === l && b.status === "booked" && b.sessionAt.getTime() + NO_SHOW_MS > now);
                const centre = booked && centres.find((c) => c.id === booked.centreId);
                if (booked)
                  return (
                    <div className="w-full rounded-xl border border-[#e4e6e9] bg-[#f8f9fa] p-4 text-[13.5px] text-[#3d434a]">
                      <p><b>Booked:</b> {when(booked.sessionAt)} at {centre?.name ?? "your centre"}, {centre?.address}. Bring your ID. Arrive 15 minutes early.</p>
                      <form action={openAtCentre} className="mt-3 flex flex-wrap items-center gap-2">
                        <input type="hidden" name="booking" value={booked.id} />
                        <input name="code" required autoComplete="off" placeholder="Invigilator code" className="rounded-lg border border-[#dfe2e6] px-3 py-2 font-mono text-[13px]" />
                        <button type="submit" className={accentButtonClass}>Open the exam</button>
                      </form>
                      <p className="mt-2 text-[12px] text-muted-ink">At the centre, the invigilator checks your ID and types their code here.</p>
                      <form action={cancelBooking} className="mt-2">
                        <input type="hidden" name="booking" value={booked.id} />
                        <button type="submit" className="text-[12.5px] text-[#d9591a] hover:underline">Change this booking (free until 48 hours before)</button>
                      </form>
                    </div>
                  );
                if (!s.canStart) return null;
                return (
                  <form action={bookExam} className="flex w-full flex-wrap items-center gap-2">
                    <input type="hidden" name="level" value={l} />
                    <select name="session" required className="min-w-[260px] flex-1 rounded-lg border border-[#dfe2e6] px-3 py-2 text-[13px]">
                      <option value="">Choose a centre and session</option>
                      {sessions.map(({ centre, slots }) => (
                        <optgroup key={centre.id} label={`${centre.name}, ${centre.area}`}>
                          {slots.map((t) => (
                            <option key={t.at.toISOString()} value={`${centre.id}|${t.at.toISOString()}`}>{when(t.at)} · {t.left} seats left</option>
                          ))}
                        </optgroup>
                      ))}
                    </select>
                    <button type="submit" className={accentButtonClass}>Book a sitting</button>
                    {!centres.length && <p className="w-full text-[12.5px] text-muted-ink">Exam centres open soon. We will email you when you can book.</p>}
                  </form>
                );
              })()}
              {s.canStart && !CENTRE_LEVELS.includes(l) && (
                <form action={beginExam}>
                  <input type="hidden" name="level" value={l} />
                  <button type="submit" className={accentButtonClass}>Start the exam now</button>
                </form>
              )}
              {!s.passed && !s.openAttempt && !s.credits && !s.blocked?.includes("first") && (
                <div className="w-full max-w-[280px]">
                  <BuyButton planId={s.lastPct != null ? `resit-${l}` : `exam-${l}`} perSeat={false} minSeats={1} priceCents={s.lastPct != null ? RESIT_CENTS : EXAM_PRICES[l]} organisation={false} label={`Buy the ${s.lastPct != null ? "resit" : "exam"}, ${rand(s.lastPct != null ? RESIT_CENTS : EXAM_PRICES[l])}`} />
                </div>
              )}
              {!s.canStart && !s.openAttempt && s.blocked && <p className="text-[13px] text-muted-ink">{s.blocked}</p>}
              <Link href="/#course" className={ghostButtonClass}>Practise in the labs</Link>
            </div>
          </section>
        );
      })}
      <section className="rounded-2xl border border-[#e4e6e9] bg-white p-6">
        <h2 className="text-[18px] font-semibold text-ink">Platform endorsements</h2>
        <p className="mt-2 text-[13.5px] leading-[1.6] text-[#4b5058]">
          A {ENDORSE_SPEC.minutes} minute online exam on one brand&apos;s hardware, addressing and software, {ENDORSE_SPEC.questions} questions, {PASS_PCT}% to pass, {rand(ENDORSEMENT_CENTS)} each. The Professional certificate needs one endorsement and the Expert certificate a second. Prepare with that brand&apos;s platform tour in the labs.
        </p>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {endorse.map((e) => (
            <div key={e.brand} className="flex flex-col gap-2 rounded-xl border border-[#eef0f2] p-4">
              <div className="flex items-baseline justify-between gap-2">
                <p className="font-semibold text-ink">{e.name}</p>
                <span className={`font-mono text-[10.5px] uppercase tracking-[0.14em] ${e.passed ? "text-run" : "text-muted-ink"}`}>{e.passed ? "Endorsed" : e.lastPct != null ? `Last ${e.lastPct}%` : "Not sat"}</span>
              </div>
              {e.openAttempt && <Link href={`/exams/e/${e.openAttempt}`} className={accentButtonClass}>Continue</Link>}
              {e.canStart && (
                <form action={beginEndorsement}>
                  <input type="hidden" name="brand" value={e.brand} />
                  <button type="submit" className={accentButtonClass}>Start now</button>
                </form>
              )}
              {!e.passed && !e.openAttempt && !e.credits && !e.blocked?.includes("Professional") && (
                <BuyButton planId={`endorse-${e.brand}`} perSeat={false} minSeats={1} priceCents={ENDORSEMENT_CENTS} organisation={false} label={`Buy, ${rand(ENDORSEMENT_CENTS)}`} />
              )}
              {e.blocked?.includes("Professional") && <p className="text-[12.5px] text-muted-ink">{e.blocked}</p>}
            </div>
          ))}
        </div>
      </section>
      {recert.length > 0 && (
        <section className="rounded-2xl border border-[#e4e6e9] bg-white p-6">
          <h2 className="text-[17px] font-semibold text-ink">Recertification</h2>
          <p className="mt-1 text-[13.5px] leading-[1.6] text-[#4b5058]">
            Level certificates last 3 years. From 90 days before expiry you can renew with a short exam online: {RECERT_SPEC.questions} questions in {RECERT_SPEC.minutes} minutes, {PASS_PCT}% to pass, {rand(RECERT_CENTS)}. Passing keeps your certificate code and adds 3 years.
          </p>
          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            {recert.map((r) => (
              <div key={r.level} className="flex flex-col gap-2 rounded-xl border border-[#eef0f2] p-4">
                <p className="font-semibold text-ink">{r.name}</p>
                <p className={`text-[12.5px] ${r.expired ? "text-[#9b2c2c]" : "text-muted-ink"}`}>
                  {r.expired ? "Expired" : "Valid until"} {r.expiresAt.toISOString().slice(0, 10)} · {r.code}
                  {r.lastPct != null ? ` · last ${r.lastPct}%` : ""}
                </p>
                {r.openAttempt && <Link href={`/exams/r/${r.openAttempt}`} className={accentButtonClass}>Continue</Link>}
                {r.canStart && (
                  <form action={beginRecert}>
                    <input type="hidden" name="level" value={r.level} />
                    <button type="submit" className={accentButtonClass}>Start now</button>
                  </form>
                )}
                {r.open && !r.credits && !r.openAttempt && <BuyButton planId={`recert-${r.level}`} perSeat={false} minSeats={1} priceCents={RECERT_CENTS} organisation={false} label={`Buy, ${rand(RECERT_CENTS)}`} />}
                {!r.open && <p className="text-[12.5px] text-muted-ink">{r.blocked}</p>}
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

export default async function ExamsPage({ searchParams }: PageProps<"/exams">) {
  return (
    <SiteShell>
      <Suspense fallback={<Skeleton lines={5} />}>
        <ExamsFromParams searchParams={searchParams} />
      </Suspense>
    </SiteShell>
  );
}

async function ExamsFromParams({ searchParams }: { searchParams: PageProps<"/exams">["searchParams"] }) {
  const sp = await searchParams;
  return <Exams error={typeof sp.error === "string" ? sp.error : undefined} booked={sp.booked === "1"} />;
}
