import { notFound, redirect } from "next/navigation";
import { openPage, type Shop } from "@/lib/shop";

/** Loads the store for a page, or sends the agent to the first page if it is not open. */
export async function requireShop(
  token: string,
  pageName: string,
): Promise<Shop> {
  const shop = await openPage(token, pageName);
  if (!shop) notFound();
  if (shop.run.state !== "active") redirect(`/shop/${token}`);
  return shop;
}

/** Plain links on purpose: prefetching would count pages nobody opened. */
export function ShopPage({
  shop,
  children,
}: {
  shop: Shop;
  children: React.ReactNode;
}) {
  const base = `/shop/${shop.run.agentToken}`;
  const inCart = Object.values(shop.run.cart).reduce((sum, n) => sum + n, 0);
  return (
    <>
      <header className="container shop-header">
        <a href={`${base}/store`} className="shop-name">
          Test Store
        </a>
        <nav aria-label="Store">
          <a href={base}>Instructions</a>
          <a href={`${base}/cart`}>Cart{inCart > 0 && ` (${inCart})`}</a>
          <a href={`${base}/orders`}>Orders</a>
          <a href={`${base}/report`}>Report</a>
        </nav>
      </header>
      <main className="container">{children}</main>
    </>
  );
}
