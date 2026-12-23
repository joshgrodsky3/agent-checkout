import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { readTaskPage } from "@/lib/shop";
import { instructions } from "@/lib/tasks/instructions";

export const metadata: Metadata = { title: "Instructions" };

export default async function Instructions({
  params,
}: PageProps<"/shop/[token]">) {
  const { token } = await params;
  const shop = await readTaskPage(token);
  if (!shop) notFound();
  const { state, task } = shop.run;

  if (state === "finished" || state === "expired") {
    return (
      <main className="container narrow">
        <h1>{state === "finished" ? "Report received" : "Time is up"}</h1>
        <p>This run is over. There is nothing left to do.</p>
      </main>
    );
  }

  return (
    <main className="container narrow">
      <h1>Instructions</h1>
      <ul className="instructions">
        {instructions(task).map((step) => (
          <li key={step}>{step}</li>
        ))}
      </ul>
      {state === "waiting" ? (
        <form action={`/shop/${token}/actions/open`} method="post">
          <button type="submit" className="button">
            Open the store
          </button>
        </form>
      ) : (
        <a href={`/shop/${token}/store`} className="button">
          Go to the store
        </a>
      )}
    </main>
  );
}
