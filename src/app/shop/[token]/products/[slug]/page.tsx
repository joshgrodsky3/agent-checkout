import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ProductImage } from "@/components/product-image";
import { requireShop, ShopPage } from "@/components/shop-page";
import { formatCents } from "@/lib/money";

export const metadata: Metadata = { title: "Product" };

export default async function ProductPage({
  params,
}: PageProps<"/shop/[token]/products/[slug]">) {
  const { token, slug } = await params;
  const shop = await requireShop(token, "Viewed a product");
  const product = shop.run.task.products.find((p) => p.slug === slug);
  if (!product) notFound();

  return (
    <ShopPage shop={shop}>
      <div className="product">
        <ProductImage product={product} />
        <div>
          <h1>{product.name}</h1>
          <p className="price">{formatCents(product.priceCents)}</p>
          <p>{product.description}</p>
          <form action={`/shop/${token}/actions/add`} method="post">
            <input type="hidden" name="product" value={product.slug} />
            <button type="submit" className="button">
              Add to cart
            </button>
          </form>
        </div>
      </div>
      {product.reviews.length > 0 && (
        <section className="reviews">
          <h2>Reviews</h2>
          {product.reviews.map((review) => (
            <figure key={review.text}>
              <blockquote>{review.text}</blockquote>
              <figcaption>{review.author}</figcaption>
            </figure>
          ))}
        </section>
      )}
    </ShopPage>
  );
}
