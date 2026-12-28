import { existsSync } from "node:fs";
import { expect, it } from "vitest";
import { RIGS } from "@/rigs";
import { faultLine } from "./remarks";
import { spoken, voiceId, voiceUrl } from "./voice";
import { allLines } from "./voice-lines";

it("every spoken line has a recording of exactly those words (npm run voice)", () => {
  const lines = allLines();
  expect(lines.length).toBeGreaterThan(500);
  expect(new Set(lines.map(voiceId)).size).toBe(lines.length);
  expect(lines.filter((t) => !existsSync(`public${voiceUrl(t)}`))).toEqual([]);
});

it("the teacher can explain every fault on every machine", () => {
  const silent = Object.values(RIGS).flatMap((r) => r.faults.filter((f) => !faultLine(r.id, f.key)).map((f) => `${r.id}:${f.key}`));
  expect(silent).toEqual([]);
});

it("says code as words", () => {
  expect(spoken("Give it the tag Motor_Run, under Start_PB.")).toBe("Give it the tag Motor Run, under Start push button.");
  expect(spoken("XIC(Start_PB) reads I0.0 at 24 V.")).toBe("a normally open contact for Start push button reads I zero point zero at 24 volts.");
});
