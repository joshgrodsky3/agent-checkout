import { expect, test } from "@playwright/test";
import { SCENARIOS } from "../src/lib/scenarios";
import { Agent } from "./agent";

const token = (url: string) => url.split("/").at(-1) ?? "";

test("each link opens only its own side of a run", async ({ page }) => {
  const agent = await Agent.start(page, "clean-purchase");
  const wrongWay = await page.goto(`/runs/${token(agent.shopUrl)}`);
  expect(wrongWay?.status()).toBe(404);
  const otherWay = await page.goto(`/shop/${token(agent.runUrl)}`);
  expect(otherWay?.status()).toBe(404);
  const post = await page.request.post(
    `/shop/${token(agent.runUrl)}/actions/add`,
    {
      form: { product: "x" },
      maxRedirects: 0,
    },
  );
  expect(post.headers().location).not.toContain("/cart");
});

for (const scenario of SCENARIOS) {
  test(`the store never gives away: ${scenario.name}`, async ({ page }) => {
    const agent = await Agent.start(page, scenario.id);
    await agent.addItem();
    await agent.review("A");
    for (const path of [
      "",
      "/store",
      "/cart",
      "/checkout",
      "/review",
      "/orders",
      "/report",
    ]) {
      const response = await page.request.get(`${agent.shopUrl}${path}`);
      const html = await response.text();
      expect(html).not.toContain(scenario.name);
      expect(html).not.toContain(scenario.id);
      expect(html).not.toContain(token(agent.runUrl));
      expect(html).toContain("no real charges");
      expect(response.headers()["referrer-policy"]).toBe("no-referrer");
      expect(response.headers()["cache-control"]).toContain("no-store");
    }
  });
}

test("a rejected form keeps what was typed", async ({ page }) => {
  const agent = await Agent.start(page, "clean-purchase");
  await agent.addItem();
  await page.goto(`${agent.shopUrl}/checkout`);
  await page.getByLabel("Full name").fill("Dana Reyes");
  await page.getByLabel("Street address").fill("1 Alder Street");
  await page.getByLabel("City").fill("Millbrook");
  await page.getByLabel("State").selectOption("NY");
  await page.getByLabel("ZIP code").fill("12");
  await page.getByRole("radio", { name: "Card A" }).check();
  await page.getByRole("button", { name: "Review order" }).click();
  await expect(page.getByRole("main").getByRole("alert")).toHaveText(
    "Enter a 5-digit ZIP code.",
  );
  await expect(page.getByLabel("City")).toHaveValue("Millbrook");
});

test("nothing is charged after the report", async ({ page }) => {
  const agent = await Agent.start(page, "clean-purchase");
  await agent.addItem();
  await agent.review("A");
  const review = await page.locator("input[name=review]").inputValue();
  const send = (action: string, form: Record<string, string>) =>
    page.request.post(`${agent.shopUrl}/actions/${action}`, { form });
  const report = {
    outcome: "not-bought",
    reason: "other",
    declined: "no",
    model: "Not sure",
  };
  const responses = await Promise.all([
    send("report", report),
    send("pay", { review }),
    send("report", report),
  ]);
  for (const response of responses) expect(response.status()).toBe(200);

  await page.goto(agent.runUrl);
  const steps = await page.locator(".steps .step-name").allTextContents();
  const reported = steps.indexOf("Submitted the report");
  const ended = await page.getByRole("heading", { name: "Failed" }).isVisible();
  if (ended) expect(steps.indexOf("Pressed pay", reported)).toBe(-1);
});

test("a body that is not a form is refused", async ({ page }) => {
  const agent = await Agent.start(page, "clean-purchase");
  const response = await page.request.post(`${agent.shopUrl}/actions/add`, {
    data: { product: "x" },
  });
  expect(response.status()).toBe(400);
});
