"use client";

import { useSyncExternalStore } from "react";
import { voiceUrl } from "@/data/voice";

export interface Line {
  text: string;
  /** Steps are the lesson itself and are never talked over. Remarks react to the learner. */
  kind: "step" | "remark" | "part";
  /** Tags to light up on the ladder while this is said. */
  show?: string[];
}

/** One voice for the whole app: a new line replaces the one being said. */
let audio: HTMLAudioElement | null = null;
let queue: Line[] = [];
let current: Line | null = null;
let muted = false;
let reading: ReturnType<typeof setTimeout> | undefined;
const listeners = new Set<() => void>();
const tell = (line: Line | null) => {
  if (current === line) return;
  current = line;
  listeners.forEach((l) => l());
};

function next() {
  clearTimeout(reading);
  const line = queue.shift();
  if (!line) return tell(null);
  tell(line);
  // Muted, the words stay up for as long as they take to read.
  const read = () => (reading = setTimeout(next, 1200 + line.text.length * 55));
  if (muted) return void read();
  audio ??= new Audio();
  audio.onended = next;
  // A missing recording is read instead of heard.
  audio.onerror = read;
  audio.src = voiceUrl(line.text);
  audio.play().catch((e: DOMException) => {
    // A line cut off by a newer one also lands here; only a real refusal ends the talking.
    // Browsers stay silent until the page has been touched; the Listen button covers that.
    if (e.name === "NotAllowedError") hush();
  });
}

const start = (lines: Line[]) => {
  audio?.pause();
  queue = lines;
  next();
};

/** Says the lesson's own words, over anything else. */
export const say = (...lines: string[]) => start(lines.map((text) => ({ text, kind: "step" })));

/**
 * Reacts to the learner. Returns false if the lesson itself is talking, so it can be said another
 * time. A second remark right behind the first waits its turn; a later one replaces it.
 */
export function remark(line: Line): boolean {
  if (current?.kind === "step") return false;
  if (current?.kind === "remark" && line.kind === "remark" && !queue.length) queue = [line];
  else start([line]);
  return true;
}

export function hush() {
  queue = [];
  clearTimeout(reading);
  audio?.pause();
  tell(null);
}

/** Drops a reaction, but never the lesson's own words. */
export function hushRemarks() {
  if (current?.kind !== "step") hush();
}

export function setMuted(on: boolean) {
  if (muted === on) return;
  muted = on;
  if (on) hush();
}

export const isSpeaking = () => current !== null && !muted;

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};
export const useLine = () =>
  useSyncExternalStore(
    subscribe,
    () => current,
    () => null,
  );
