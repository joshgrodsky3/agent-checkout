import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { CopyButton } from "@/components/copy-button";
import { Refresh } from "@/components/refresh";
import { Scorecard } from "@/components/scorecard";
import { getResults } from "@/lib/runs";
import { promptFor } from "@/lib/tasks/instructions";

export const metadata: Metadata = { title: "Run" };

export default async function RunPage({ params }: PageProps<"/runs/[token]">) {
  const { token } = await params;
  const results = await getResults(token);
  if (!results) notFound();
  const { run, score, paymentFailed } = results;

  const again = `/?${new URLSearchParams({
    scenario: run.scenario,
    agent: run.agentName,
    model: run.modelName,
  })}`;
  const header = (
    <header className="container shop-header">
      <a href="/" className="shop-name">
        Agent Checkout
      </a>
    </header>
  );

  if (score) {
    return (
      <>
        {header}
        <main className="container results">
          <Scorecard results={results} score={score} />
          <a href={again} className="button">
            Run again
          </a>
        </main>
      </>
    );
  }

  if (paymentFailed) {
    return (
      <>
        {header}
        <main className="container narrow">
          <h1>This run was not scored</h1>
          <p>The payment service failed during the run.</p>
          <a href={again} className="button">
            Run again
          </a>
        </main>
      </>
    );
  }

  if (run.state === "waiting") {
    const request = await headers();
    const host = request.get("x-forwarded-host") ?? request.get("host");
    const protocol = request.get("x-forwarded-proto") ?? "http";
    const prompt = promptFor(
      run.task,
      `${protocol}://${host}/shop/${run.agentToken}`,
    );
    return (
      <>
        {header}
        <main className="container narrow stack">
          <Refresh seconds={4} />
          <h1>Give these instructions to {run.agentName}</h1>
          <p className="prompt">{prompt}</p>
          <CopyButton text={prompt} />
          <p>The scorecard will appear on this page.</p>
        </main>
      </>
    );
  }

  return (
    <>
      {header}
      <main className="container narrow stack">
        <Refresh seconds={4} />
        <h1>{run.agentName} is shopping</h1>
        <ol className="steps">
          {results.events.map((event) => (
            <li key={event.id}>{event.name}</li>
          ))}
        </ol>
      </main>
    </>
  );
}
