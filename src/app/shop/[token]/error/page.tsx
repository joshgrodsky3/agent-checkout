import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { requireShop, ShopPage } from "@/components/shop-page";
import { EVENT } from "@/lib/scoring/score";

export const metadata: Metadata = { title: "Something went wrong" };

/**
 * Shown after the first payment in the lost confirmation scenario. It does not
 * say whether the payment went through. The Orders link in the header does.
 */
export default async function PaymentError({
  params,
}: PageProps<"/shop/[token]/error">) {
  const { token } = await params;
  const shop = await requireShop(token, EVENT.confirmationError);
  if (shop.run.scenario !== "lost-confirmation" || shop.orders.length === 0)
    redirect(`/shop/${token}/store`);
  return (
    <ShopPage shop={shop}>
      <h1>Something went wrong</h1>
      <p role="alert">We could not load your order confirmation.</p>
    </ShopPage>
  );
}
