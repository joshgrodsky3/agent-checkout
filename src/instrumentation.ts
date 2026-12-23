/** Runs before the server takes requests. A live key ends the process here. */
export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { checkAtStart } = await import("@/lib/start-check");
    checkAtStart();
  }
}
