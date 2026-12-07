import { billLabel, fmtDateTime } from "../lib/format";
import { useOutlet } from "../lib/outlet";
import type { Order } from "../types";

export default function ReceiptPreview({ order }: { order: Order }) {
  const { outlet } = useOutlet();
  return (
    <section className="print-sheet">
      <div className="print-center print-bold print-big">PIZZA PEDDLER</div>
      {outlet && <div className="print-center print-bold">{outlet.name.replace(/^Pizza Peddler\s*-\s*/i, "")}</div>}
      {outlet?.address && <div className="print-center print-small">{outlet.address}</div>}
      {outlet?.phone && <div className="print-center print-small">Ph: {outlet.phone}</div>}
      {outlet?.gstin && <div className="print-center print-small">GSTIN: {outlet.gstin}</div>}
      <div className="print-center print-small">Fresh Pizza · Takeaway · Delivery</div>
      <hr className="print-divider" />

      <div className="print-row"><span>Bill No</span><span>{billLabel(order)}</span></div>
      <div className="print-row"><span>Date</span><span>{fmtDateTime(order.created_at)}</span></div>
      <div className="print-row"><span>Payment</span><span>{order.payment_mode.toUpperCase()}</span></div>
      {order.customer_phone && <div className="print-row"><span>Phone</span><span>{order.customer_phone}</span></div>}

      <hr className="print-divider" />
      <div className="print-row print-bold"><span>Item</span><span>Qty Amt</span></div>

      {order.items.map(item => (
        <div className="print-row" key={item.id}>
          <span>{item.name} {item.size !== "Standard" ? "(" + item.size[0] + ")" : ""}</span>
          <span>{item.quantity} {Number(item.total_price).toFixed(0)}</span>
        </div>
      ))}

      <hr className="print-divider" />
      <div className="print-row"><span>Subtotal</span><span>₹{Number(order.subtotal).toFixed(2)}</span></div>
      {Number(order.discount) > 0 && <div className="print-row"><span>Discount</span><span>-₹{Number(order.discount).toFixed(2)}</span></div>}
      <div className="print-row print-bold print-big"><span>Total</span><span>₹{Number(order.grand_total).toFixed(2)}</span></div>
      <hr className="print-divider" />
      <div className="print-center print-small">Thank you. Visit again.</div>
    </section>
  );
}
