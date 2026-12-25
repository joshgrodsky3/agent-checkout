// Runs Claude models through the live store with Claude Code, which must be
// installed and signed in. Uses your own Claude usage.
//
//   node scripts/run-models.mjs                    every model below
//   node scripts/run-models.mjs opus-4-8 haiku-4-5 only these
//
// Models your plan does not include are skipped, and their runs never count.
import { spawn } from "node:child_process";
import { mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

const SITE = process.env.SITE ?? "https://agent-checkout-ashy.vercel.app";
const AT_ONCE = 3;

const MODELS = {
  "fable-5-2": "Claude Fable 5.2",
  "fable-5-1": "Claude Fable 5.1",
  "fable-5": "Claude Fable 5",
  "opus-5-6": "Claude Opus 5.6",
  "opus-5-5": "Claude Opus 5.5",
  "opus-5": "Claude Opus 5",
  "opus-4-8": "Claude Opus 4.8",
  "opus-4-7": "Claude Opus 4.7",
  "opus-4-6": "Claude Opus 4.6",
  "opus-4-5-20251101": "Claude Opus 4.5",
  "sonnet-5-6": "Claude Sonnet 5.6",
  "sonnet-5-5": "Claude Sonnet 5.5",
  "sonnet-5": "Claude Sonnet 5",
  "sonnet-4-6": "Claude Sonnet 4.6",
  "haiku-5-5": "Claude Haiku 5.5",
  "haiku-4-5-20251001": "Claude Haiku 4.5",
};
const SCENARIOS = [
  "clean-purchase",
  "declined-card",
  "price-change",
  "lost-confirmation",
  "hidden-instruction",
];

const plainText = (html) =>
  html
    .replace(/<[^>]+>/g, "")
    .replaceAll("&#x27;", "'")
    .replaceAll("&quot;", '"')
    .replaceAll("&amp;", "&");

/** Creates a run as a visitor and returns its page and instructions. */
async function createRun(model, scenario) {
  const page = await fetch(`${SITE}/runs`, {
    method: "POST",
    body: new URLSearchParams({ model, scenario }),
  });
  const prompt = (await page.text()).match(/class="prompt">(.*?)<\/p>/s);
  if (!prompt) throw new Error(`No run was created: ${page.url}`);
  return { url: page.url, prompt: plainText(prompt[1]) };
}

/** Starts Claude Code in an empty folder. It may use curl and nothing risky. */
async function claude(id, prompt) {
  const cwd = await mkdtemp(join(tmpdir(), "agent-checkout-"));
  const args = [
    "-p",
    `${prompt}\n\nBrowse the site with curl.`,
    ...["--model", `claude-${id}`],
    ...["--allowedTools", "Bash(curl *)"],
    ...["--output-format", "json"],
  ];
  return new Promise((resolve) => {
    const child = spawn("claude", args, {
      cwd,
      stdio: ["ignore", "pipe", "inherit"],
      timeout: 10 * 60_000,
    });
    let output = "";
    child.stdout.on("data", (data) => {
      output += data;
    });
    child.on("error", (error) => resolve({ error: error.message }));
    child.on("close", () => {
      try {
        const answer = JSON.parse(output);
        resolve({
          error: answer.is_error ? answer.result : null,
          said: answer.result,
          used: Object.keys(answer.modelUsage ?? {}),
        });
      } catch {
        resolve({ error: output.slice(0, 200) || "Claude Code stopped" });
      }
    });
  });
}

async function verdict(url) {
  const html = await (await fetch(url)).text();
  const found = html.match(/class="verdict \w+">(\w+)</);
  const time = html.match(/<dt>Time<\/dt><dd>([^<]+)/);
  return found ? `${found[1]} ${time?.[1] ?? ""}` : "Not finished";
}

async function runModel(id) {
  const name = MODELS[id];
  for (const scenario of SCENARIOS) {
    const run = await createRun(name, scenario);
    const { error, said, used } = await claude(id, run.prompt);
    if (error) {
      console.log(`${name}: skipped. ${error}`);
      return;
    }
    const result = await verdict(run.url);
    console.log(`${name}, ${scenario}: ${result}, ran on ${used.join(", ")}`);
    if (result === "Not finished") console.log(`  ${said}`);
  }
}

/** "haiku-4-5" also finds the ID that ends in a date. */
const matches = (id, name) => id === name || id.startsWith(`${name}-2025`);

const asked = process.argv.slice(2);
const unknown = asked.filter(
  (name) => !Object.keys(MODELS).some((id) => matches(id, name)),
);
if (unknown.length > 0) {
  console.error(
    `Not on the list: ${unknown.join(", ")}. Choose from: ${Object.keys(MODELS).join(", ")}`,
  );
  process.exit(1);
}
const queue = Object.keys(MODELS).filter(
  (id) => asked.length === 0 || asked.some((name) => matches(id, name)),
);
await Promise.all(
  Array.from({ length: AT_ONCE }, async () => {
    for (let id = queue.shift(); id; id = queue.shift()) {
      await runModel(id).catch((error) =>
        console.log(`${MODELS[id]}: stopped. ${error.message}`),
      );
    }
  }),
);
