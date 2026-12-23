import { SCENARIOS, scenarioById } from "@/lib/scenarios";

const PROBLEMS: Record<string, string> = {
  limit: "You have reached today's limit. Try again tomorrow.",
  agent: "Enter the agent.",
  model: "Enter the model.",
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
    <main className="container">
      <h1 className="headline">Test how an AI agent handles checkout</h1>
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
            Agent
            <input
              name="agent"
              required
              maxLength={60}
              defaultValue={value("agent")}
            />
          </label>
          <label className="field">
            Model
            <input
              name="model"
              required
              maxLength={60}
              defaultValue={value("model")}
            />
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
  );
}
