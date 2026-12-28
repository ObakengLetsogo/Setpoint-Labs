import { existsSync } from "node:fs";
import { expect, it } from "vitest";
import { lessons } from "./lessons";
import { missionLines, spoken, voiceId, voiceUrl } from "./voice";

it("every line a mission can speak has a recording of exactly those words (npm run voice)", () => {
  const lines = [...new Set(lessons.flatMap((l) => (l.mission ? missionLines(l.mission) : [])))];
  expect(lines.length).toBeGreaterThan(10);
  expect(new Set(lines.map(voiceId)).size).toBe(lines.length);
  expect(lines.filter((t) => !existsSync(`public${voiceUrl(t)}`))).toEqual([]);
});

it("says tags as words", () => {
  expect(spoken("Give it the tag Motor_Run, under Start_PB.")).toBe("Give it the tag Motor Run, under Start push button.");
});
