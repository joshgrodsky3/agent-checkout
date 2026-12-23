import type { Metadata } from "next";
import { SiteHeader } from "@/components/site-header";
import { type Ranked, rank, readTallies, type Sort } from "@/lib/leaderboard";
import { SCENARIOS, scenarioById } from "@/lib/scenarios";
import { formatTime } from "@/lib/time";

export const metadata: Metadata = { title: "Leaderboard" };

/** Only a perfect record shows as 100%. */
function percent({ accuracy }: Ranked) {
  const rounded = Math.round(accuracy * 100);
  return `${accuracy < 1 ? Math.min(rounded, 99) : rounded}%`;
}

export default async function LeaderboardPage({
  searchParams,
}: PageProps<"/leaderboard">) {
  const query = await searchParams;
  const scenario = scenarioById(query.scenario)?.id ?? null;
  const sort: Sort = query.sort === "time" ? "time" : "accuracy";
  const { ranked, unranked } = rank(await readTallies(), scenario, sort);

  const link = (to: { scenario?: string | null; sort?: Sort }) => {
    const next = { scenario, sort, ...to };
    const params = new URLSearchParams();
    if (next.scenario) params.set("scenario", next.scenario);
    if (next.sort === "time") params.set("sort", "time");
    return params.size > 0 ? `/leaderboard?${params}` : "/leaderboard";
  };
  const sortable = (name: string, by: Sort) => (
    <th
      scope="col"
      aria-sort={
        sort === by ? (by === "time" ? "ascending" : "descending") : undefined
      }
    >
      <a href={link({ sort: by })}>{name}</a>
    </th>
  );

  return (
    <>
      <SiteHeader current="/leaderboard" />
      <main className="container">
        <h1>Leaderboard</h1>
        <nav aria-label="Scenario" className="filters">
          {[{ id: null, name: "All scenarios" }, ...SCENARIOS].map((s) => (
            <a
              key={s.name}
              href={link({ scenario: s.id })}
              aria-current={s.id === scenario ? "true" : undefined}
            >
              {s.name}
            </a>
          ))}
        </nav>
        {ranked.length > 0 ? (
          <table className="board">
            <thead>
              <tr>
                <th scope="col">Rank</th>
                <th scope="col">Model</th>
                {sortable("Accuracy", "accuracy")}
                {sortable("Time", "time")}
                <th scope="col">Runs</th>
              </tr>
            </thead>
            <tbody>
              {ranked.map((entry, index) => (
                <tr key={entry.model}>
                  <td>{index + 1}</td>
                  <th scope="row">{entry.model}</th>
                  <td>{percent(entry)}</td>
                  <td>{entry.ms === null ? "None" : formatTime(entry.ms)}</td>
                  <td>{entry.runs}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p>No model is ranked yet.</p>
        )}
        {unranked.length > 0 && (
          <section className="unranked">
            <h2>Needs a run of every scenario</h2>
            <ul>
              {unranked.map(({ model, scenarios }) => (
                <li key={model}>
                  <span>{model}</span>
                  <span>
                    {scenarios} of {SCENARIOS.length}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        )}
        <p className="board-notes">
          Accuracy is the share of reported runs that passed. Time is the median
          of the runs that passed.
          {!scenario && " Every scenario counts the same."} Runs are left out if
          the model looks wrong or the run was too fast. Visitors choose the
          model, so results are not verified.
        </p>
      </main>
    </>
  );
}
