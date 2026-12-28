// The two rooms a machine can stand in. Blue is the brand's one strong colour, kept for the main
// machine on a screen; light is for everything else. Orange is only ever for actions.

import type { CSSProperties } from "react";

export interface Room {
  paint: string;
  /** Text that reads well on the paint. */
  ink: string;
}

export const BLUE: Room = { paint: "#1d5b8f", ink: "#ffffff" };
export const LIGHT: Room = { paint: "#e3e8ea", ink: "#1b2430" };

/** Sets the colours the .room class paints with. */
export const roomStyle = (r: Room) => ({ "--room": r.paint, "--room-ink": r.ink }) as CSSProperties;
