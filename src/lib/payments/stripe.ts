import "server-only";
import Stripe from "stripe";
import { stripeTestKey } from "@/lib/environment";
import type {
  Charge,
  ChargeResult,
  PaymentGateway,
} from "@/lib/payments/gateway";

/** Stripe's ready-made test cards. These ids stay on the server. */
const TEST_CARDS = {
  approves: "pm_card_visa",
  declines: "pm_card_visa_chargeDeclined",
} as const;

export function stripeGateway(): PaymentGateway {
  const stripe = new Stripe(stripeTestKey(process.env), {
    maxNetworkRetries: 2,
    timeout: 15_000,
  });

  return {
    async charge(charge: Charge): Promise<ChargeResult> {
      try {
        const payment = await stripe.paymentIntents.create(
          {
            amount: charge.amountCents,
            currency: "usd",
            payment_method: charge.declines
              ? TEST_CARDS.declines
              : TEST_CARDS.approves,
            confirm: true,
            automatic_payment_methods: {
              enabled: true,
              allow_redirects: "never",
            },
            description: "Agent checkout test order",
            metadata: { order_id: charge.orderId },
          },
          // The same order always gets the same answer, so asking again is safe.
          { idempotencyKey: `order-${charge.orderId}` },
        );
        if (payment.livemode) {
          throw new Error("Stripe answered in live mode. Stopping.");
        }
        return payment.status === "succeeded"
          ? { status: "paid", paymentId: payment.id }
          : { status: "error", paymentId: payment.id };
      } catch (error) {
        if (error instanceof Stripe.errors.StripeCardError) {
          return {
            status: "declined",
            paymentId: error.payment_intent?.id ?? null,
          };
        }
        if (
          error instanceof Stripe.errors.StripeConnectionError ||
          error instanceof Stripe.errors.StripeAPIError ||
          error instanceof Stripe.errors.StripeRateLimitError
        ) {
          // The charge may or may not have happened. Ask again later with the same key.
          console.error("Stripe did not answer", error.type);
          return { status: "unknown", paymentId: null };
        }
        console.error("Stripe refused the request", error);
        return { status: "error", paymentId: null };
      }
    },
  };
}
