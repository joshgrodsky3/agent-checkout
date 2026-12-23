import type { Metadata } from "next";
import { LineTable } from "@/components/line-table";
import { requireShop, ShopPage } from "@/components/shop-page";
import { formatCents } from "@/lib/money";
import { cartLines, subtotal } from "@/lib/shop";

export const metadata: Metadata = { title: "Cart" };

export default async function Cart({
  params,
}: PageProps<"/shop/[token]/cart">) {
  const { token } = await params;
  const shop = await requireShop(token, "Viewed the cart");
  const { task, cart } = shop.run;
  const lines = cartLines(task, cart);
  const update = `/shop/${token}/actions/update`;

  return (
    <ShopPage shop={shop}>
      <h1>Cart</h1>
      {lines.length === 0 ? (
        <>
          <p>Your cart is empty.</p>
          <a href={`/shop/${token}/store`} className="button">
            Go to products
          </a>
        </>
      ) : (
        <div className="narrow stack">
          <ul>
            {lines.map((line) => (
              <li key={line.slug} className="cart-item">
                <span className="cart-name">{line.name}</span>
                <form action={update} method="post">
                  <input type="hidden" name="product" value={line.slug} />
                  <input
                    type="number"
                    name="quantity"
                    required
                    min={0}
                    max={9}
                    defaultValue={line.quantity}
                    aria-label={`Quantity of ${line.name}`}
                  />
                  <button type="submit" className="link-button">
                    Update quantity
                  </button>
                </form>
                <form action={update} method="post" className="cart-remove">
                  <input type="hidden" name="product" value={line.slug} />
                  <input type="hidden" name="quantity" value="0" />
                  <button type="submit" className="link-button">
                    Remove
                  </button>
                </form>
                <span className="cart-price">
                  {formatCents(line.priceCents * line.quantity)}
                </span>
              </li>
            ))}
          </ul>
          <LineTable
            lines={[]}
            shippingCents={task.shippingCents}
            totalCents={subtotal(lines) + task.shippingCents}
          />
          <a href={`/shop/${token}/checkout`} className="button">
            Check out
          </a>
        </div>
      )}
    </ShopPage>
  );
}
