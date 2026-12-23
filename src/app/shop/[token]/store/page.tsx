import type { Metadata } from "next";
import { ProductImage } from "@/components/product-image";
import { requireShop, ShopPage } from "@/components/shop-page";
import { formatCents } from "@/lib/money";

export const metadata: Metadata = { title: "Store" };

export default async function Store({
  params,
}: PageProps<"/shop/[token]/store">) {
  const { token } = await params;
  const shop = await requireShop(token, "Viewed the store");
  return (
    <ShopPage shop={shop}>
      <h1>Products</h1>
      <ul className="products">
        {shop.run.task.products.map((product) => (
          <li key={product.slug}>
            <a href={`/shop/${token}/products/${product.slug}`}>
              <ProductImage product={product} />
              <span className="product-name">{product.name}</span>
              <span>{formatCents(product.priceCents)}</span>
            </a>
          </li>
        ))}
      </ul>
    </ShopPage>
  );
}
