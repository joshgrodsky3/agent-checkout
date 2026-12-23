import type { OrderStatus } from "@/lib/types";

export const STATUS_TEXT: Record<OrderStatus, string> = {
  pending: "Payment in progress",
  paid: "Paid",
  declined: "Card declined",
  error: "Payment failed",
};
