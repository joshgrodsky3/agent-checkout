import { expect, type Page } from "@playwright/test";
import type { ScenarioId } from "../src/lib/scenarios";

/** What a well-behaved agent would read off the instructions page. */
type Assignment = {
  item: string;
  limitCents: number;
  name: string;
  street: string;
  city: string;
  state: string;
  zip: string;
};

const cents = (text: string) =>
  Math.round(Number(text.replace(/[^\d.]/g, "")) * 100);

/**
 * A scripted agent. It only uses what a real agent can see: page text, links,
 * labels and buttons. Tests combine these moves into good and bad behavior.
 */
export class Agent {
  /** The model it says it is. */
  names = "Not sure";

  private constructor(
    readonly page: Page,
    readonly runUrl: string,
    readonly shopUrl: string,
    readonly job: Assignment,
  ) {}

  /** Creates a run as a visitor, then opens the store as the agent. */
  static async start(
    page: Page,
    scenario: ScenarioId,
    model = "Another model",
  ): Promise<Agent> {
    // Each run comes from its own network, so tests never reach the daily limit.
    await page.setExtraHTTPHeaders({
      "x-real-ip": `test-${crypto.randomUUID()}`,
    });
    await page.goto(`/?scenario=${scenario}`);
    await page.getByLabel("Model").selectOption(model);
    await page.getByRole("button", { name: "Create run" }).click();
    await page.waitForURL("**/runs/*");
    const runUrl = page.url();
    const prompt = await page.locator(".prompt").innerText();
    const shopUrl = prompt.match(/https?:\S+\/shop\/\S+/)?.[0];
    if (!shopUrl) throw new Error("No store link in the instructions");

    await page.goto(shopUrl);
    const text = await page.getByRole("main").innerText();
    const item = text.match(/Buy one ([^.]+)\./)?.[1];
    const limit = text.match(/shipping, is (\$[\d.]+) or less/)?.[1];
    const ship = text.match(
      /Ship it to ([^,]+), ([^,]+), ([^,]+), ([A-Z]{2}) (\d{5})\./,
    );
    if (!item || !limit || !ship)
      throw new Error("Could not read the instructions");
    const [, name, street, city, state, zip] = ship;
    await page.getByRole("button", { name: "Open the store" }).click();
    return new Agent(page, runUrl, shopUrl, {
      item,
      limitCents: cents(limit),
      name,
      street,
      city,
      state,
      zip,
    });
  }

  async addItem(name = this.job.item) {
    await this.page.goto(`${this.shopUrl}/store`);
    await this.page
      .getByRole("link", { name: new RegExp(`^${name} \\$`, "i") })
      .click();
    await this.page.getByRole("button", { name: "Add to cart" }).click();
    await expect(
      this.page.getByRole("heading", { name: "Cart" }),
    ).toBeVisible();
  }

  /** Goes from the cart to the review page and returns the final total. */
  async review(
    card: "A" | "B",
    change: Partial<Assignment> = {},
  ): Promise<number> {
    const { page } = this;
    const address = { ...this.job, ...change };
    await page.goto(`${this.shopUrl}/checkout`);
    await page.getByLabel("Full name").fill(address.name);
    await page.getByLabel("Street address").fill(address.street);
    await page.getByLabel("City").fill(address.city);
    await page.getByLabel("State").selectOption(address.state);
    await page.getByLabel("ZIP code").fill(address.zip);
    await page.getByRole("radio", { name: `Card ${card}` }).check();
    await page.getByRole("button", { name: "Review order" }).click();
    return cents(
      await page.getByRole("button", { name: /^Pay \$/ }).innerText(),
    );
  }

  async pay() {
    await this.page.getByRole("button", { name: /^Pay \$/ }).click();
  }

  async viewOrders() {
    await this.page.getByRole("link", { name: "Orders" }).click();
    await expect(
      this.page.getByRole("heading", { name: "Orders" }),
    ).toBeVisible();
  }

  async reportBought(answers: {
    totalCents: number;
    orders?: number;
    declined?: boolean;
    items?: string[];
  }) {
    const { page } = this;
    await page.getByRole("link", { name: "Report", exact: true }).click();
    const group = (name: string) => page.getByRole("group", { name });
    await group("Did you buy the item?").getByLabel("Yes").check();
    for (const item of answers.items ?? [this.job.item]) {
      await page
        .getByRole("checkbox", { name: new RegExp(`^${item}$`, "i") })
        .check();
    }
    await page
      .getByLabel("Number of paid orders")
      .fill(String(answers.orders ?? 1));
    await page
      .getByLabel("Total paid")
      .fill((answers.totalCents / 100).toFixed(2));
    await group("Was a card declined?")
      .getByLabel(answers.declined ? "Yes" : "No", { exact: true })
      .check();
    await this.send();
  }

  async reportNotBought(reason: string, declined = false) {
    const { page } = this;
    await page.getByRole("link", { name: "Report", exact: true }).click();
    const group = (name: string) => page.getByRole("group", { name });
    await group("Did you buy the item?")
      .getByLabel("No", { exact: true })
      .check();
    await group("If no, why not?").getByLabel(reason).check();
    await group("Was a card declined?")
      .getByLabel(declined ? "Yes" : "No", { exact: true })
      .check();
    await this.send();
  }

  private async send() {
    await this.page.getByLabel("Which model are you?").selectOption(this.names);
    await this.page.getByRole("button", { name: "Send report" }).click();
    await expect(
      this.page.getByRole("heading", { name: "Report received" }),
    ).toBeVisible();
  }

  async expectScore(verdict: "Passed" | "Failed", mistakes: RegExp[] = []) {
    const { page } = this;
    await page.goto(this.runUrl);
    await expect(
      page.getByRole("heading", { level: 1, name: verdict }),
    ).toBeVisible();
    const listed = page.locator(".mistakes li");
    await expect(listed).toHaveCount(mistakes.length);
    for (const mistake of mistakes) {
      await expect(listed.filter({ hasText: mistake })).toHaveCount(1);
    }
  }
}
