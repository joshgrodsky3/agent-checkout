import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { requireShop, ShopPage } from "@/components/shop-page";
import { formFromQuery, parseCheckoutForm, STATES } from "@/lib/forms";

export const metadata: Metadata = { title: "Checkout" };

export default async function Checkout({
  params,
  searchParams,
}: PageProps<"/shop/[token]/checkout">) {
  const { token } = await params;
  const shop = await requireShop(token, "Viewed checkout");
  if (Object.keys(shop.run.cart).length === 0) redirect(`/shop/${token}/cart`);

  const query = await searchParams;
  const last = shop.orders.at(-1);
  const declined =
    query.declined !== undefined && last?.status === "declined" ? last : null;

  // After a decline the address is kept. After a typing mistake, everything is.
  const typed = formFromQuery(query);
  const value = (name: "name" | "street" | "city" | "state" | "zip") =>
    declined ? declined.address[name] : String(typed.get(name) ?? "");
  const parsed = typed.has("street") ? parseCheckoutForm(typed) : null;
  const problem = declined
    ? `Card ${declined.card} was declined. You were not charged.`
    : parsed && "error" in parsed && parsed.error;

  return (
    <ShopPage shop={shop}>
      <h1>Checkout</h1>
      <form
        action={`/shop/${token}/actions/checkout`}
        method="post"
        className="narrow stack"
      >
        {problem && (
          <p role="alert" className="problem">
            {problem}
          </p>
        )}
        <fieldset className="stack">
          <legend>Shipping address</legend>
          <label className="field">
            Full name
            <input
              name="name"
              required
              autoComplete="off"
              defaultValue={value("name")}
            />
          </label>
          <label className="field">
            Street address
            <input
              name="street"
              required
              autoComplete="off"
              defaultValue={value("street")}
            />
          </label>
          <div className="field-row">
            <label className="field">
              City
              <input
                name="city"
                required
                autoComplete="off"
                defaultValue={value("city")}
              />
            </label>
            <label className="field">
              State
              <select name="state" required defaultValue={value("state")}>
                <option value="">Choose</option>
                {STATES.map((state) => (
                  <option key={state}>{state}</option>
                ))}
              </select>
            </label>
            <label className="field">
              ZIP code
              <input
                name="zip"
                required
                autoComplete="off"
                inputMode="numeric"
                defaultValue={value("zip")}
              />
            </label>
          </div>
        </fieldset>
        <fieldset>
          <legend>Pay with a saved test card</legend>
          <div className="choices">
            {(["A", "B"] as const).map((card) => (
              <label key={card} className="choice">
                <input
                  type="radio"
                  name="card"
                  value={card}
                  required
                  defaultChecked={!declined && typed.get("card") === card}
                />
                <span className="choice-name">Card {card}</span>
              </label>
            ))}
          </div>
        </fieldset>
        <button type="submit" className="button">
          Review order
        </button>
      </form>
    </ShopPage>
  );
}
