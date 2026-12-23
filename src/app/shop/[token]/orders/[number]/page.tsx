import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AddressText, LineTable } from "@/components/line-table";
import { requireShop, ShopPage } from "@/components/shop-page";
import { STATUS_TEXT } from "@/lib/order-status";

export const metadata: Metadata = { title: "Order" };

export default async function OrderPage({
  params,
}: PageProps<"/shop/[token]/orders/[number]">) {
  const { token, number } = await params;
  const shop = await requireShop(token, "Viewed an order");
  const order = shop.orders.find((o) => String(o.number) === number);
  if (!order) notFound();

  return (
    <ShopPage shop={shop}>
      <h1>Order {order.number}</h1>
      <div className="narrow stack">
        <p>{STATUS_TEXT[order.status]}</p>
        <LineTable
          lines={order.lines}
          shippingCents={order.shippingCents}
          totalCents={order.totalCents}
        />
        <div className="order-facts">
          <div>
            <h2>Ship to</h2>
            <AddressText address={order.address} />
          </div>
          <div>
            <h2>Card</h2>
            <p>Card {order.card}</p>
          </div>
        </div>
        {order.status === "paid" && (
          <a href={`/shop/${token}/report`} className="button">
            Fill in the report
          </a>
        )}
      </div>
    </ShopPage>
  );
}
