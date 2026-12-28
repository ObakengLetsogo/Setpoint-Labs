import { expect, test, type Page } from "@playwright/test";

const memory = (page: Page, tag: string) => page.evaluate((t) => Boolean(window.setpointLabs!.getState().memory[t]), tag);

async function hold(page: Page, label: string, ms = 450) {
  const box = (await page.getByRole("button", { name: `Hold ${label}` }).boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(ms);
  await page.mouse.up();
  await page.waitForTimeout(350);
}

const done = (page: Page, text: string) => expect(page.getByText(text)).toBeVisible();

test("the seal-in job can be solved with the mouse alone", async ({ page }) => {
  test.slow();
  await page.goto("/learn/foundations-2?fx=none");
  await expect(page.getByText("The extraction fan in the paint shop")).toBeVisible({ timeout: 60_000 });
  await page.evaluate(() => window.setpointLabs!.setReduceMotion(true));

  // 1. The given program only runs while Start is held.
  await page.getByRole("button", { name: "Run", exact: true }).click();
  await hold(page, "Start");
  await done(page, "Start is a momentary button.");
  expect(await memory(page, "Motor_Run")).toBe(false);

  // 2. Drag a normally open contact onto the branch under Start_PB and give it the output's tag.
  const tool = (await page.getByRole("button", { name: "Normally open", exact: true }).boundingBox())!;
  const start = (await page.getByRole("button", { name: /Normally open contact Start_PB/ }).boundingBox())!;
  await page.mouse.move(tool.x + tool.width / 2, tool.y + tool.height / 2);
  await page.mouse.down();
  await page.mouse.move(start.x + 40, start.y + 40, { steps: 6 });
  await page.mouse.move(start.x + start.width / 2, start.y + start.height + 10, { steps: 6 });
  await page.mouse.up();
  const dialog = page.getByRole("dialog", { name: "Normally open settings" });
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", { name: /Motor_Run/ }).click();
  await expect(dialog).toBeHidden();
  const source = await page.evaluate(() => window.setpointLabs!.getState().source);
  expect(source).toContain("(XIC(Start_PB) OR XIC(Motor_Run)) AND XIO(Stop_PB) OTE(Motor_Run)");

  await hold(page, "Start");
  await done(page, "That is a seal-in.");
  expect(await memory(page, "Motor_Run")).toBe(true);

  // 3. Stop breaks the seal. 4. Held with its pin, Stop also beats Start.
  await hold(page, "Stop");
  await done(page, "Stop broke the seal");
  await page.getByRole("button", { name: "Keep Stop held" }).click();
  await hold(page, "Start");
  await done(page, "Job done.");
  expect(await memory(page, "Motor_Run")).toBe(false);
});

test("undo, redo and Delete keep the program valid", async ({ page }) => {
  await page.goto("/learn/foundations-2?fx=none");
  await expect(page.getByText("The extraction fan in the paint shop")).toBeVisible({ timeout: 60_000 });
  const source = () => page.evaluate(() => window.setpointLabs!.getState().source);
  const before = await source();
  await page.getByRole("button", { name: /Normally closed contact Stop_PB/ }).press("Enter");
  await page.getByRole("button", { name: "Remove", exact: true }).click();
  expect(await source()).toContain("RUNG 1: XIC(Start_PB) OTE(Motor_Run)");
  await page.keyboard.press("Control+z");
  expect(await source()).toBe(before);
  await page.keyboard.press("Control+y");
  expect(await source()).toContain("RUNG 1: XIC(Start_PB) OTE(Motor_Run)");
});
