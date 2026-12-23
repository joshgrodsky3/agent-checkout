import { formatTime } from "@/lib/time";
import type { RunEvent } from "@/lib/types";

/** What the agent did, with the time since it opened the store. */
export function Steps({
  events,
  startedAt,
}: {
  events: RunEvent[];
  startedAt: Date;
}) {
  return (
    <ol className="steps">
      {events.map((event) => (
        <li key={event.id}>
          <time>
            {formatTime(event.createdAt.getTime() - startedAt.getTime())}
          </time>
          <span className="step-name">{event.name}</span>
        </li>
      ))}
    </ol>
  );
}
