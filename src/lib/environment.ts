export type PaymentMode = "stripe" | "simulator";

type Env = Record<string, string | undefined>;

const LIVE_KEY = /^(sk|rk|pk)_live_/;
const TEST_KEY = /^(sk|rk)_test_/;

const clean = (value: string) => value.replace(/^["'\s]+|["'\s]+$/g, "");

/** Stops the app if any variable holds a live Stripe key. Never prints the value. */
export function rejectLiveKeys(env: Env): void {
  for (const [name, value] of Object.entries(env)) {
    if (value && LIVE_KEY.test(clean(value))) {
      throw new Error(
        `${name} holds a live Stripe key. This store only runs with test keys.`,
      );
    }
  }
}

export function stripeTestKey(env: Env): string {
  const key = clean(env.STRIPE_SECRET_KEY ?? "");
  if (!TEST_KEY.test(key)) {
    throw new Error(
      "STRIPE_SECRET_KEY must be a Stripe test key. For local use without Stripe, set PAYMENTS=simulator.",
    );
  }
  return key;
}

/** Decides how payments run, and refuses anything that is not a test setup. */
export function paymentMode(env: Env): PaymentMode {
  rejectLiveKeys(env);
  if (env.PAYMENTS === "simulator") {
    if (env.VERCEL) {
      throw new Error("PAYMENTS=simulator is for local use and tests only.");
    }
    return "simulator";
  }
  stripeTestKey(env);
  return "stripe";
}
