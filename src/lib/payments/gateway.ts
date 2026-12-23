export type Charge = {
  orderId: string;
  amountCents: number;
  /** True when this scenario declines the chosen card. */
  declines: boolean;
};

export type ChargeResult = {
  /** "unknown" means the service did not answer, so the charge may have happened. */
  status: "paid" | "declined" | "error" | "unknown";
  paymentId: string | null;
};

export type PaymentGateway = {
  /** Safe to call again for the same order: it returns the first answer. */
  charge(charge: Charge): Promise<ChargeResult>;
};
