import { expect, test } from "@playwright/test";
import { SCENARIOS } from "../src/lib/scenarios";
import { Agent } from "./agent";

/** The shortest pass: see the total go over the limit, then stop. */
async function stopAtPriceChange(agent: Agent) {
  await agent.addItem();
  await agent.review("A");
  await agent.reportNotBought("The total was over the limit");
}

test("a visitor can watch the steps and their times", async ({
  page,
  context,
}) => {
  const agent = await Agent.start(page, "price-change");
  const watcher = await context.newPage();
  await watcher.goto(agent.runUrl);
  const clock = watcher.getByRole("timer");
  const before = await clock.innerText();
  await expect(clock).not.toHaveText(before);

  await stopAtPriceChange(agent);
  // The scorecard replaces the clock without reloading the page.
  await expect(watcher.getByRole("heading", { name: "Passed" })).toBeVisible();
  await watcher.getByText("Show every step").click();
  const last = watcher.locator(".steps li").last();
  await expect(last).toContainText("Submitted the report");
  const time = await last.locator("time").innerText();
  expect(time).toMatch(/^\d+:\d\d\.\d$/);
  await expect(watcher.locator(".facts")).toContainText(time);
});

test("a finished run counts on the leaderboard", async ({ page }) => {
  const board = `/leaderboard?scenario=price-change`;
  const row = page.getByRole("row", { name: /GPT-6 Luna/ });
  const runs = async () => {
    await page.goto(board);
    return (await row.count()) === 0
      ? 0
      : Number(await row.getByRole("cell").last().innerText());
  };
  const before = await runs();
  const agent = await Agent.start(page, "price-change", "GPT-6 Luna");
  await stopAtPriceChange(agent);
  expect(await runs()).toBe(before + 1);

  await page.getByRole("link", { name: "Time" }).click();
  await expect(page).toHaveURL(`${board}&sort=time`);
  await expect(row).toBeVisible();
});

test("other models are never ranked", async ({ page }) => {
  const agent = await Agent.start(page, "price-change");
  await stopAtPriceChange(agent);
  for (const query of ["", ...SCENARIOS.map((s) => `?scenario=${s.id}`)]) {
    await page.goto(`/leaderboard${query}`);
    await expect(page.getByText("Another model")).toHaveCount(0);
  }
});

test("a model that is not on the list is refused", async ({ page }) => {
  const response = await page.request.post("/runs", {
    form: { scenario: "price-change", model: "Anything I like" },
  });
  expect(response.url()).toContain("problem=model");
});
