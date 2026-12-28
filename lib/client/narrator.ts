"use client";

import { useSyncExternalStore } from "react";
import { voiceUrl } from "@/data/voice";

/** One voice for the whole app: a new line replaces the one being said. */
let audio: HTMLAudioElement | null = null;
let queue: string[] = [];
let speaking = false;
const listeners = new Set<() => void>();
const tell = (now: boolean) => {
  if (speaking === now) return;
  speaking = now;
  listeners.forEach((l) => l());
};

function next() {
  const line = queue.shift();
  if (!line) return tell(false);
  audio ??= new Audio();
  audio.onended = next;
  // A missing recording is skipped: the words are on screen as well.
  audio.onerror = next;
  audio.src = voiceUrl(line);
  audio.play().then(
    () => tell(true),
    // Browsers stay silent until the page has been touched; the Listen button covers that.
    (e: DOMException) => {
      // A line cut off by a newer one also lands here; only a real refusal ends the talking.
      if (e.name !== "NotAllowedError") return;
      queue = [];
      tell(false);
    },
  );
}

export function say(...lines: string[]) {
  queue = [...lines];
  next();
}

export function hush() {
  queue = [];
  audio?.pause();
  tell(false);
}

export const useSpeaking = () =>
  useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => speaking,
    () => false,
  );
