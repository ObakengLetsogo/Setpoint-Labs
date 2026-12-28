"use client";

import Image from "next/image";
import { useCallback, useEffect, useRef, useState } from "react";
import { ROOMS, roomStyle } from "@/data/rooms";
import { HomeStart } from "./HomeStart";

/**
 * The home page is a working rung. Holding Start lets power through to the plant, and letting go
 * stops it, because nothing on the rung remembers: the exact problem the first free job solves.
 */
export function PlantHero() {
  const film = useRef<HTMLVideoElement>(null);
  const ramp = useRef(0);
  const [on, setOn] = useState(false);
  const [tried, setTried] = useState(false);

  const press = useCallback((down: boolean) => {
    setOn(down);
    if (!down) setTried(true);
    const v = film.current;
    if (!v) return;
    cancelAnimationFrame(ramp.current);
    // Machines take a moment to reach speed and to coast to a stop.
    let rate = v.paused ? 0.1 : v.playbackRate;
    if (down) void v.play().catch(() => undefined);
    const go = () => {
      rate = down ? Math.min(1, rate + 0.05) : rate - 0.06;
      if (rate <= 0.1) return v.pause();
      v.playbackRate = rate;
      if (rate < 1) ramp.current = requestAnimationFrame(go);
    };
    go();
  }, []);

  useEffect(() => {
    if (!on) return;
    const up = () => press(false);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
    window.addEventListener("blur", up);
    return () => {
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
      window.removeEventListener("blur", up);
    };
  }, [on, press]);
  useEffect(() => () => cancelAnimationFrame(ramp.current), []);

  const wire = `h-[5px] rounded-full transition-colors duration-150 ${on ? "bg-[#5ff0bf] shadow-[0_0_18px_2px_rgba(95,240,191,0.75)]" : "bg-white/35"}`;
  return (
    <section className="room relative isolate overflow-hidden" style={roomStyle(ROOMS.blue)}>
      <div className="relative order-2 aspect-[5/4] w-full overflow-hidden sm:aspect-[16/9] lg:absolute lg:inset-0 lg:aspect-auto" aria-hidden="true">
        <Image src="/film/plant-still.webp" alt="" fill priority sizes="(min-width: 1024px) 100vw, 170vw" className="object-cover object-[86%_50%]" />
        <video ref={film} src="/film/plant.mp4" muted loop playsInline preload="auto" className={`absolute inset-0 h-full w-full object-cover object-[86%_50%] transition-opacity duration-500 ${on ? "opacity-100 !duration-100" : "opacity-0"}`} />
      </div>

      <div className="relative mx-auto flex max-w-[1320px] flex-col px-4 pb-9 pt-9 sm:px-6 lg:min-h-[min(820px,calc(100dvh-62px))] lg:justify-center lg:pb-14">
        <h1 className="max-w-[10ch] font-display text-[clamp(62px,9.2vw,132px)] font-extrabold uppercase leading-[0.84] tracking-[-0.015em]">Run the plant</h1>
        <p className="mt-5 max-w-[39ch] text-[19px] leading-[1.5] text-white/90 sm:text-[21px]">Learn PLCs by programming machines that move, jam and trip. In your browser, with nothing to install.</p>

        <div className="mt-8 flex max-w-[470px] items-center" role="group" aria-label="Try it">
          <span className={`h-[92px] w-[7px] shrink-0 rounded-full transition-colors ${on ? "bg-[#5ff0bf]" : "bg-white/70"}`} />
          <span className={`${wire} w-6 shrink-0 sm:w-9`} />
          <button
            type="button"
            aria-pressed={on}
            data-down={on}
            style={{ "--cap": "#1f9d57" } as React.CSSProperties}
            className="op-cap h-[86px] w-[86px] shrink-0 touch-none select-none font-display text-[23px] font-bold uppercase text-white [text-shadow:0_1px_2px_rgba(0,0,0,0.45)]"
            onPointerDown={() => press(true)}
            onContextMenu={(e) => e.preventDefault()}
            onKeyDown={(e) => (e.key === " " || e.key === "Enter") && !e.repeat && (e.preventDefault(), press(true))}
            onKeyUp={(e) => (e.key === " " || e.key === "Enter") && press(false)}
          >
            Start
          </button>
          <span className={`${wire} w-6 shrink-0 sm:w-12`} />
          <p className="max-w-[17ch] pl-3.5 text-[18px] font-semibold leading-[1.25]" aria-live="polite">
            {on ? "It runs. Now let go." : tried ? "It stopped. Your first job is to fix that." : "Hold the button. The plant is waiting."}
          </p>
        </div>

        <div className="mt-8"><HomeStart /></div>
        <p className="mt-3.5 text-[15.5px] text-white/80">The first lessons are free. No account, no card.</p>
      </div>
    </section>
  );
}
