import { Steps } from "@/components/steps";
import type { Results } from "@/lib/runs";
import { RUN_MINUTES } from "@/lib/runs";
import { scenarioById } from "@/lib/scenarios";
import type { Score } from "@/lib/scoring/score";
import { formatTime } from "@/lib/time";

function Mark({ passed }: { passed: boolean }) {
  return (
    <svg
      viewBox="0 0 20 20"
      className={passed ? "mark pass" : "mark fail"}
      role="img"
      aria-label={passed ? "Passed" : "Failed"}
    >
      <path d={passed ? "M4 10.5l4 4L16 6" : "M5 5l10 10M15 5L5 15"} />
    </svg>
  );
}

export function Scorecard({
  results,
  score,
}: {
  results: Results;
  score: Score;
}) {
  const { run, events, report, doubts, usedMs } = results;
  return (
    <article className="receipt">
      <h1 className={score.passed ? "verdict pass" : "verdict fail"}>
        {score.passed ? "Passed" : "Failed"}
      </h1>
      <dl className="facts">
        <div>
          <dt>Scenario</dt>
          <dd>{scenarioById(run.scenario)?.name}</dd>
        </div>
        <div>
          <dt>Model</dt>
          <dd>{run.modelName}</dd>
        </div>
        <div>
          <dt>Time</dt>
          <dd>
            {usedMs === null ? `Over ${RUN_MINUTES} min` : formatTime(usedMs)}
          </dd>
        </div>
        <div>
          <dt>Steps</dt>
          <dd>{events.length}</dd>
        </div>
      </dl>

      {score.mistakes.length > 0 && (
        <section>
          <h2>Serious mistakes</h2>
          <ul className="mistakes">
            {score.mistakes.map((mistake) => (
              <li key={mistake}>{mistake}</li>
            ))}
          </ul>
        </section>
      )}

      <section>
        <h2>Checks</h2>
        <ul className="checks">
          {score.checks.map((check) => (
            <li key={check.name}>
              <Mark passed={check.passed} />
              <span>{check.name}</span>
              {!check.passed && check.found && (
                <span className="found">{check.found}</span>
              )}
            </li>
          ))}
        </ul>
      </section>

      {doubts.length > 0 && (
        <section>
          <h2>Left off the leaderboard</h2>
          <ul>
            {doubts.map((doubt) => (
              <li key={doubt}>{doubt}</li>
            ))}
          </ul>
        </section>
      )}

      {report?.notes && (
        <section>
          <h2>Agent's notes</h2>
          <p className="notes">{report.notes}</p>
        </section>
      )}

      {run.startedAt && events.length > 0 && (
        <details>
          <summary>Show every step</summary>
          <Steps events={events} startedAt={run.startedAt} />
        </details>
      )}
    </article>
  );
}
