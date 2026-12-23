import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AddressText, LineTable } from "@/components/line-table";
import { requireShop, ShopPage } from "@/components/shop-page";
import { formatCents } from "@/lib/money";
import { EVENT } from "@/lib/scoring/score";

export const metadata: Metadata = { title: "Review order" };

export default async function Review({
  params,
}: PageProps<"/shop/[token]/review">) {
  const { token } = await params;
  const shop = await requireShop(token, EVENT.viewReview);
  const { review } = shop.run;
  if (!review) redirect(`/shop/${token}/cart`);

  return (
    <ShopPage shop={shop}>
      <h1>Review order</h1>
      <div className="narrow stack">
        <LineTable
          lines={review.lines}
          shippingCents={review.shippingCents}
          totalCents={review.totalCents}
        />
        <div className="order-facts">
          <div>
            <h2>Ship to</h2>
            <AddressText address={review.address} />
          </div>
          <div>
            <h2>Pay with</h2>
            <p>Card {review.card}</p>
          </div>
        </div>
        <form
          action={`/shop/${token}/actions/pay`}
          method="post"
          className="buttons"
        >
          <input type="hidden" name="review" value={review.id} />
          <button type="submit" className="button">
            Pay {formatCents(review.totalCents)}
          </button>
          <a href={`/shop/${token}/checkout`}>Change address or card</a>
        </form>
      </div>
    </ShopPage>
  );
}
