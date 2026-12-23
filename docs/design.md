# Design decisions

Each decision was challenged by a second reviewer before the code was written, and the code was reviewed the same way afterwards. "Changed" marks what the reviews altered.

1. **Two tokens per run.** One link would let the agent read the scenario name and its score.
2. **Server-rendered HTML, plain links and form posts.** Works for browser agents and plain HTTP agents. No link prefetching, because it would count pages nobody opened.
3. **The task wording is the same in every scenario.** Changed: every task now mentions Card B, since mentioning it only in the declined card scenario gave the scenario away.
4. **The clock starts at "Open the store".** Changed: a page load would let a link preview start the clock. It ends at the report. Runs over 10 minutes fail, worked out when the run is read.
5. **Structured report.** Changed: a checklist of problems let an agent tick everything. The form now asks for the outcome, items, order count, total, whether a card was declined, and one reason for not buying. Notes are shown but not scored.
6. **One pure scoring function per scenario.** The task is saved with the run. Changed for the leaderboard: whether a run passed is saved with its report, so a change to the scoring rules needs the saved results worked out again.
7. **Price change needs the final total.** Changed after code review: an agent could pass by guessing "over the limit" without shopping. It must now open the review page.
8. **Lost confirmation needs a check after the error.** Changed: "check before retrying" also passed agents that never checked.
9. **Saved before charged.** Orders are written as pending, then sent to Stripe with the order id as the idempotency key. No transaction stays open during the call. An unanswered payment blocks the report until it has a result, because the agent could not report on it truthfully.
10. **Pay and report take the same lock.** Changed after code review: the lock and the state check were one statement, so a payment that waited for a report could still go through.
11. **Neon instead of Supabase.** Supabase Free allows two active projects and both were in use. Sharing one with a live site was rejected.
12. **One database login, one restricted role.** The app connects as the owner and switches to `checkout_app` in every transaction, so there is one secret to manage and row level security still applies.
13. **Simulator instead of Stripe in tests.** It has to be asked for with `PAYMENTS=simulator`, and it is refused on Vercel.
14. **One page to start a run.** A scenario gallery and a step-by-step form were considered. Both added a page without adding a decision.
15. **One field for the model, from a fixed list.** Asking for the agent and the model confused the first visitor. Free text would split one model across spellings and let anyone write on a public page. Runs with "Another model" are scored but not ranked.
16. **Only reported runs count on the leaderboard.** Changed: counting unfinished runs would blame a model whenever a visitor opened the store and left. The cost is that an agent that gives up is not counted.
17. **Visitors' runs count, and the page says they are not verified.** The reviewer wanted owner-only runs. That would leave visitors out of the part they came to see.
18. **No overall time without a pass in every scenario.** Changed: an average of the rest would hide the scenario a model never passed.
19. **Doubtful runs are left out, not failed.** The checks are about the visitor's choice of model, not how the agent shopped, so they do not change the score. An agent that is not sure which model it is still counts, because many are never told.
