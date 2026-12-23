import "server-only";
import { paymentMode } from "@/lib/environment";
import type { PaymentGateway } from "@/lib/payments/gateway";
import { simulator } from "@/lib/payments/simulator";
import { stripeGateway } from "@/lib/payments/stripe";

let gateway: PaymentGateway | undefined;

export function payments(): PaymentGateway {
  gateway ??=
    paymentMode(process.env) === "stripe" ? stripeGateway() : simulator;
  return gateway;
}
