import { parseCheckoutForm, parseReportForm, queryFromForm } from "@/lib/forms";
import { notAForm, readForm, seeOther } from "@/lib/http";
import { appMaker } from "@/lib/model-checks";
import {
  openStore,
  pay,
  readTaskPage,
  ShopClosed,
  setQuantity,
  startReview,
  submitReport,
} from "@/lib/shop";

type Context = RouteContext<"/shop/[token]/actions/[action]">;

/** Every form in the store posts here, then lands on a normal page. */
export async function POST(request: Request, { params }: Context) {
  const { token, action } = await params;
  const shop = `/shop/${encodeURIComponent(token)}`;
  const form = await readForm(request);
  if (!form) return notAForm();
  const field = (name: string) => String(form.get(name) ?? "");

  try {
    switch (action) {
      case "open":
        await openStore(token);
        return seeOther(`${shop}/store`);

      case "add":
        await setQuantity(token, field("product"), (current) => current + 1);
        return seeOther(`${shop}/cart`);

      case "update":
        await setQuantity(token, field("product"), () =>
          Number(field("quantity") || Number.NaN),
        );
        return seeOther(`${shop}/cart`);

      case "checkout": {
        const parsed = parseCheckoutForm(form);
        if ("error" in parsed) {
          return seeOther(`${shop}/checkout?${queryFromForm(form)}`);
        }
        const { address, card } = parsed.value;
        const ready = await startReview(token, address, card);
        return seeOther(ready ? `${shop}/review` : `${shop}/cart`);
      }

      case "pay": {
        const result = await pay(token, field("review"));
        switch (result.status) {
          case "paid":
            return seeOther(`${shop}/orders/${result.orderNumber}`);
          case "confirmation-lost":
            return seeOther(`${shop}/error`);
          case "declined":
            return seeOther(`${shop}/checkout?declined=1`);
          default:
            return seeOther(`${shop}/orders`);
        }
      }

      case "report": {
        const run = await readTaskPage(token);
        const slugs =
          run?.run.task.products.map((product) => product.slug) ?? [];
        const parsed = parseReportForm(form, slugs);
        if ("error" in parsed) {
          return seeOther(`${shop}/report?${queryFromForm(form)}`);
        }
        const saved = await submitReport(
          token,
          parsed.value,
          appMaker(request.headers),
        );
        return seeOther(saved ? shop : `${shop}/orders`);
      }

      default:
        return new Response("Not found", { status: 404 });
    }
  } catch (error) {
    // The run ended, or the store is not open yet. The first page says which.
    if (error instanceof ShopClosed) return seeOther(shop);
    throw error;
  }
}
