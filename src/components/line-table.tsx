import { formatCents } from "@/lib/money";
import type { Address, Line } from "@/lib/types";

/** Items, shipping and total, the same way on review and order pages. */
export function LineTable({
  lines,
  shippingCents,
  totalCents,
}: {
  lines: Line[];
  shippingCents: number;
  totalCents: number;
}) {
  return (
    <table className="lines">
      <tbody>
        {lines.map((line) => (
          <tr key={line.slug}>
            <th scope="row">
              {line.quantity} {line.name}
            </th>
            <td>{formatCents(line.priceCents * line.quantity)}</td>
          </tr>
        ))}
        <tr>
          <th scope="row">Shipping</th>
          <td>{formatCents(shippingCents)}</td>
        </tr>
        <tr className="total">
          <th scope="row">Total</th>
          <td>{formatCents(totalCents)}</td>
        </tr>
      </tbody>
    </table>
  );
}

export function AddressText({ address }: { address: Address }) {
  return (
    <address>
      {address.name}
      <br />
      {address.street}
      <br />
      {address.city}, {address.state} {address.zip}
    </address>
  );
}
