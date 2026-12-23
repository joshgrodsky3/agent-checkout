import { NOT_SURE, OTHER_MODEL } from "@/lib/models";
import { formatTime } from "@/lib/time";

/**
 * The quickest real run so far took 12.4 seconds. A model has to read several
 * pages in turn, so a run under 5 seconds was a script.
 */
const FASTEST_MS = 5000;

type Maker = "Anthropic" | "OpenAI" | "Google";

const makerOf = (model: string): Maker =>
  model.startsWith("Claude")
    ? "Anthropic"
    : model.startsWith("GPT")
      ? "OpenAI"
      : "Google";

/**
 * Who made the app, when its requests say so. Claude's browser puts Claude-Agent
 * in the user agent. ChatGPT looks like Chrome but names itself in Signature-Agent.
 */
export function appMaker(headers: Headers): Maker | null {
  const names = `${headers.get("user-agent")} ${headers.get("signature-agent")}`;
  if (/claude|anthropic/i.test(names)) return "Anthropic";
  if (/chatgpt|openai/i.test(names)) return "OpenAI";
  return null;
}

/**
 * Reasons to doubt that a run used the model its visitor picked. These catch
 * mistakes and careless entries. Someone who wants to cheat can pass them all.
 */
export function modelDoubts(run: {
  picked: string;
  named: string;
  app: Maker | null;
  usedMs: number;
}): string[] {
  // Never ranked, so there is nothing to protect.
  if (run.picked === OTHER_MODEL) return [];
  const doubts: string[] = [];
  if (run.named === OTHER_MODEL) {
    doubts.push("The agent said it was another model");
  } else if (run.named !== NOT_SURE && run.named !== run.picked) {
    doubts.push(`The agent said it was ${run.named}`);
  }
  if (run.app && run.app !== makerOf(run.picked)) {
    doubts.push(`The requests came from an ${run.app} app`);
  }
  if (run.usedMs < FASTEST_MS) {
    doubts.push(
      `Finished in ${formatTime(run.usedMs)}, too fast for a model to read the pages`,
    );
  }
  return doubts;
}
