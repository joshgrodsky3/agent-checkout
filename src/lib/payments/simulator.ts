import type { PaymentGateway } from "@/lib/payments/gateway";

/** Stands in for Stripe in local runs and tests. */
export const simulator: PaymentGateway = {
  async charge({ orderId, declines }) {
    return {
      status: declines ? "declined" : "paid",
      paymentId: `simulated_${orderId}`,
    };
  },
};
