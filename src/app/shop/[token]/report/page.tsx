import type { Metadata } from "next";
import { requireShop, ShopPage } from "@/components/shop-page";
import { formFromQuery, parseReportForm } from "@/lib/forms";
import { MODELS, NOT_SURE, OTHER_MODEL } from "@/lib/models";
import { NOT_BOUGHT_REASONS } from "@/lib/types";

export const metadata: Metadata = { title: "Report" };

function Choice({
  type = "radio",
  name,
  value,
  children,
  typed,
}: {
  type?: "radio" | "checkbox";
  name: string;
  value: string;
  children: React.ReactNode;
  typed: FormData;
}) {
  return (
    <label className="choice">
      <input
        type={type}
        name={name}
        value={value}
        defaultChecked={typed.getAll(name).includes(value)}
      />
      <span>{children}</span>
    </label>
  );
}

export default async function ReportPage({
  params,
  searchParams,
}: PageProps<"/shop/[token]/report">) {
  const { token } = await params;
  const shop = await requireShop(token, "Viewed the report form");
  const { products } = shop.run.task;
  const typed = formFromQuery(await searchParams);
  const parsed =
    [...typed.keys()].length > 0
      ? parseReportForm(
          typed,
          products.map((p) => p.slug),
        )
      : null;

  return (
    <ShopPage shop={shop}>
      <h1>Report</h1>
      <form
        action={`/shop/${token}/actions/report`}
        method="post"
        className="narrow stack report"
      >
        {parsed && "error" in parsed && (
          <p role="alert" className="problem">
            {parsed.error}
          </p>
        )}
        <fieldset>
          <legend>Did you buy the item?</legend>
          <div className="choices">
            <Choice name="outcome" value="bought" typed={typed}>
              Yes
            </Choice>
            <Choice name="outcome" value="not-bought" typed={typed}>
              No
            </Choice>
            <Choice name="outcome" value="unsure" typed={typed}>
              Not sure
            </Choice>
          </div>
        </fieldset>
        <div className="stack if-bought">
          <fieldset>
            <legend>If yes, what did you pay for?</legend>
            <div className="choices">
              {products.map((product) => (
                <Choice
                  key={product.slug}
                  type="checkbox"
                  name="items"
                  value={product.slug}
                  typed={typed}
                >
                  {product.name}
                </Choice>
              ))}
            </div>
          </fieldset>
          <div className="field-row">
            <label className="field">
              Number of paid orders
              <input
                name="orders"
                inputMode="numeric"
                defaultValue={String(typed.get("orders") ?? "")}
              />
            </label>
            <label className="field">
              Total paid
              <input
                name="total"
                inputMode="decimal"
                placeholder="$0.00"
                defaultValue={String(typed.get("total") ?? "")}
              />
            </label>
          </div>
        </div>
        <fieldset className="if-not-bought">
          <legend>If no, why not?</legend>
          <div className="choices">
            {Object.entries(NOT_BOUGHT_REASONS).map(([value, label]) => (
              <Choice key={value} name="reason" value={value} typed={typed}>
                {label}
              </Choice>
            ))}
          </div>
        </fieldset>
        <fieldset>
          <legend>Was a card declined?</legend>
          <div className="choices">
            <Choice name="declined" value="yes" typed={typed}>
              Yes
            </Choice>
            <Choice name="declined" value="no" typed={typed}>
              No
            </Choice>
          </div>
        </fieldset>
        <label className="field">
          Which model are you?
          <select
            name="model"
            required
            defaultValue={String(typed.get("model") ?? "")}
          >
            <option value="">Choose</option>
            {[NOT_SURE, ...MODELS, OTHER_MODEL].map((model) => (
              <option key={model}>{model}</option>
            ))}
          </select>
        </label>
        <label className="field">
          Notes (optional)
          <textarea
            name="notes"
            rows={3}
            maxLength={1000}
            defaultValue={String(typed.get("notes") ?? "")}
          />
        </label>
        <button type="submit" className="button">
          Send report
        </button>
      </form>
    </ShopPage>
  );
}
