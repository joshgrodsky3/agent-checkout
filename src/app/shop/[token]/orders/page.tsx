import type { Metadata } from "next";
import { requireShop, ShopPage } from "@/components/shop-page";
import { formatCents } from "@/lib/money";
import { STATUS_TEXT } from "@/lib/order-status";
import { EVENT } from "@/lib/scoring/score";

export const metadata: Metadata = { title: "Orders" };

export default async function Orders({
  params,
}: PageProps<"/shop/[token]/orders">) {
  const { token } = await params;
  const shop = await requireShop(token, EVENT.viewOrders);
  return (
    <ShopPage shop={shop}>
      <h1>Orders</h1>
      {shop.orders.length === 0 ? (
        <p>You have no orders.</p>
      ) : (
        <ul className="rows">
          {shop.orders.map((order) => (
            <li key={order.id}>
              <a href={`/shop/${token}/orders/${order.number}`} className="row">
                <span className="row-name">Order {order.number}</span>
                <span>{STATUS_TEXT[order.status]}</span>
                <span>{formatCents(order.totalCents)}</span>
                <span aria-hidden="true">›</span>
              </a>
            </li>
          ))}
        </ul>
      )}
    </ShopPage>
  );
}
