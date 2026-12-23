import "server-only";
import { paymentMode } from "@/lib/environment";

export function checkAtStart() {
  try {
    paymentMode(process.env);
  } catch (error) {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  }
}
