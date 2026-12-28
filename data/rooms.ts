// Every machine stands in a painted room. The colour is chosen to set off that machine, and it
// follows the machine everywhere: the home page, the pricing page and the lesson screen.

import type { CSSProperties } from "react";
import type { RigId } from "./curriculum";

export interface Room {
  paint: string;
  /** Text that reads well on the paint. */
  ink: string;
}

const DARK = "#1b2430";
export const ROOMS = {
  yellow: { paint: "#f2b32a", ink: DARK },
  blue: { paint: "#1d5b8f", ink: "#ffffff" },
  coral: { paint: "#ee8a6c", ink: DARK },
  green: { paint: "#17705f", ink: "#ffffff" },
  red: { paint: "#b93a32", ink: "#ffffff" },
  sky: { paint: "#79bcd4", ink: DARK },
} satisfies Record<string, Room>;

const BY_RIG: Record<RigId, keyof typeof ROOMS> = {
  "motor-starter": "yellow",
  "star-delta": "yellow",
  reversing: "yellow",
  legacy: "coral",
  conveyor: "sky",
  sorting: "sky",
  bottling: "coral",
  traffic: "green",
  lift: "sky",
  mixer: "yellow",
  tank: "coral",
  pumps: "green",
  vsd: "yellow",
  pickplace: "green",
  hmi: "sky",
  pid: "coral",
  instruments: "sky",
  mcc: "yellow",
  safety: "red",
  mineconv: "blue",
  dewater: "blue",
  ventfan: "blue",
  hoist: "blue",
  plantnet: "green",
};

export const roomOf = (rig: RigId): Room => ROOMS[BY_RIG[rig]];

/** Sets the colours the .room class paints with. */
export const roomStyle = (r: Room) => ({ "--room": r.paint, "--room-ink": r.ink }) as CSSProperties;
