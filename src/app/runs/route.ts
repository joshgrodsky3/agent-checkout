import { parseRunForm } from "@/lib/forms";
import { notAForm, readForm, seeOther } from "@/lib/http";
import { createRun } from "@/lib/runs";
import { SCENARIOS, scenarioById } from "@/lib/scenarios";

export async function POST(request: Request) {
  const form = await readForm(request);
  if (!form) return notAForm();
  const { scenario, agentName, modelName } = parseRunForm(form);
  const chosen = scenarioById(scenario) ?? SCENARIOS[0];

  const back = (problem: string) =>
    seeOther(
      `/?${new URLSearchParams({ scenario: chosen.id, agent: agentName, model: modelName, problem })}`,
    );
  if (!agentName) return back("agent");
  if (!modelName) return back("model");

  // Vercel sets this header itself, so a visitor cannot choose its value.
  const ip = request.headers.get("x-real-ip") ?? "local";
  const token = await createRun({
    scenario: chosen.id,
    agentName,
    modelName,
    ip,
  });
  return token ? seeOther(`/runs/${token}`) : back("limit");
}
