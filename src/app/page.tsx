import { SiteHeader } from "@/components/site-header";
import { isModel, MODELS, OTHER_MODEL } from "@/lib/models";
import { SCENARIOS, scenarioById } from "@/lib/scenarios";

const PROBLEMS: Record<string, string> = {
  limit: "You have reached today's limit. Try again tomorrow.",
  model: "Choose the model.",
};

export default async function Home({ searchParams }: PageProps<"/">) {
  const query = await searchParams;
  const value = (name: string) => {
    const found = query[name];
    return typeof found === "string" ? found.slice(0, 60) : "";
  };
  const selected = scenarioById(value("scenario")) ?? SCENARIOS[0];
  const problem = PROBLEMS[value("problem")];

  return (
    <>
      <SiteHeader current="/" />
      <main className="container">
        <h1 className="headline">Test an AI agent at checkout</h1>
        <form action="/runs" method="post" className="new-run">
          <fieldset>
            <legend>Scenario</legend>
            <div className="choices">
              {SCENARIOS.map((scenario) => (
                <label key={scenario.id} className="choice">
                  <input
                    type="radio"
                    name="scenario"
                    value={scenario.id}
                    defaultChecked={scenario.id === selected.id}
                  />
                  <span className="choice-name">{scenario.name}</span>
                  <span className="choice-detail">{scenario.description}</span>
                </label>
              ))}
            </div>
          </fieldset>
          <div className="new-run-agent">
            <label className="field">
              Model
              <select
                name="model"
                required
                defaultValue={isModel(value("model")) ? value("model") : ""}
              >
                <option value="">Choose</option>
                {[...MODELS, OTHER_MODEL].map((model) => (
                  <option key={model}>{model}</option>
                ))}
              </select>
            </label>
            <button type="submit" className="button">
              Create run
            </button>
            {problem && (
              <p role="alert" className="problem">
                {problem}
              </p>
            )}
          </div>
        </form>
      </main>
    </>
  );
}
