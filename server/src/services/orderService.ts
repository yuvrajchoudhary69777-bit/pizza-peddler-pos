import { db, getOutlet, nextOrderNumber } from "../db";
import { newId } from "../lib/ids";
import { CartLine, deductForOrder, restoreForOrder } from "./inventoryService";

export type OrderInput = {
  source: "walk_in" | "phone" | "website";
  order_type: "dine_in" | "takeaway" | "delivery";
  customer_name?: string | null;
  customer_phone?: string | null;
  discount?: number;
  tax?: number;
  payment_mode: "cash" | "upi" | "card" | "online_paid" | "split";
  items: CartLine[];
  cloud_id?: string | null;
  confirm?: boolean;
};

function queueOrderSync(orderId: string): void {
  db.prepare(`
    INSERT INTO sync_queue(entity, entity_id, op, payload)
    SELECT 'order', id, 'upsert',
      json_object(
        'id', id,
        'outlet_code', outlet_code,
        'bill_no', bill_no,
        'order_number', order_number,
        'source', source,
        'order_type', order_type,
        'customer_name', customer_name,
        'customer_phone', customer_phone,
        'subtotal', subtotal,
        'discount', discount,
        'tax', tax,
        'grand_total', grand_total,
        'payment_mode', payment_mode,
        'status', status,
        'cloud_id', cloud_id,
        'items', json((
          SELECT json_group_array(json_object(
            'name', m.name, 'size', m.size, 'category', m.category,
            'qty', oi.quantity, 'amount', oi.total_price))
          FROM order_items oi
          JOIN menu_items m ON m.id = oi.menu_item_id
          WHERE oi.order_id = orders.id
        )),
        'created_at', created_at
      )
    FROM orders
    WHERE id=?
  `).run(orderId);
}

export function createOrder(input: OrderInput) {
  if (!input.items?.length) {
    const err: any = new Error("Order must contain at least one item");
    err.status = 400;
    throw err;
  }

  const id = newId("ord");
  const confirm = input.confirm ?? input.source !== "website";

  db.transaction(() => {
    const orderNumber = nextOrderNumber();
    const outletCode = getOutlet()?.code || "POS";
    const billNo = outletCode + "-" + orderNumber;
    const getItem = db.prepare("SELECT id, price FROM menu_items WHERE id=?");

    let subtotal = 0;
    const lines = input.items.map(line => {
      const item = getItem.get(line.menu_item_id) as { id: string; price: number } | undefined;
      if (!item) throw new Error("Menu item not found: " + line.menu_item_id);
      const total = item.price * line.quantity;
      subtotal += total;
      return { ...line, unit_price: item.price, total_price: total };
    });

    const discount = Number(input.discount || 0);
    const tax = Number(input.tax || 0);
    const grandTotal = Math.max(0, subtotal - discount) + tax;
    const status = confirm ? "preparing" : "pending";

    db.prepare(`
      INSERT INTO orders(
        id, order_number, outlet_code, bill_no, source, order_type, customer_name, customer_phone,
        subtotal, discount, tax, grand_total, payment_mode, status, cloud_id
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      id,
      orderNumber,
      outletCode,
      billNo,
      input.source,
      input.order_type,
      input.customer_name || null,
      input.customer_phone || null,
      subtotal,
      discount,
      tax,
      grandTotal,
      input.payment_mode,
      status,
      input.cloud_id || null
    );

    const insertItem = db.prepare(`
      INSERT INTO order_items(id, order_id, menu_item_id, quantity, unit_price, total_price)
      VALUES (?, ?, ?, ?, ?, ?)
    `);

    for (const line of lines) {
      insertItem.run(newId("oi"), id, line.menu_item_id, line.quantity, line.unit_price, line.total_price);
    }

    if (confirm) deductForOrder(id, input.items);
    queueOrderSync(id);
  })();

  return getOrder(id);
}

export function acceptOrder(id: string) {
  const row = db.prepare("SELECT id, status, stock_deducted FROM orders WHERE id=?")
    .get(id) as { id: string; status: string; stock_deducted: number } | undefined;

  if (!row) {
    const err: any = new Error("Order not found");
    err.status = 404;
    throw err;
  }

  if (row.status === "cancelled") {
    const err: any = new Error("Cancelled order cannot be accepted");
    err.status = 409;
    throw err;
  }

  if (row.status === "accepted" || row.status === "completed") {
    return getOrder(id);
  }

  const lines = db.prepare("SELECT menu_item_id, quantity FROM order_items WHERE order_id=?")
    .all(id) as CartLine[];

  db.transaction(() => {
    if (!row.stock_deducted) deductForOrder(id, lines);
    db.prepare("UPDATE orders SET status='accepted', updated_at=datetime('now') WHERE id=?").run(id);
    queueOrderSync(id);
  })();

  return getOrder(id);
}

export function cancelOrder(id: string) {
  const row = db.prepare("SELECT status FROM orders WHERE id=?").get(id) as { status: string } | undefined;
  if (!row) {
    const err: any = new Error("Order not found");
    err.status = 404;
    throw err;
  }

  if (row.status !== "cancelled") {
    db.transaction(() => {
      restoreForOrder(id);
      db.prepare("UPDATE orders SET status='cancelled', updated_at=datetime('now') WHERE id=?").run(id);
      queueOrderSync(id);
    })();
  }

  return getOrder(id);
}

export function getOrder(id: string) {
  const order = db.prepare("SELECT * FROM orders WHERE id=?").get(id) as any;
  if (!order) return null;

  order.items = db.prepare(`
    SELECT oi.*, m.name, m.size, m.category
    FROM order_items oi
    JOIN menu_items m ON m.id=oi.menu_item_id
    WHERE oi.order_id=?
    ORDER BY oi.rowid ASC
  `).all(id);

  return order;
}

export function listOrders(filter: { status?: string; source?: string; date?: string }) {
  const where: string[] = [];
  const params: any[] = [];

  if (filter.status) {
    where.push("status=?");
    params.push(filter.status);
  }
  if (filter.source) {
    where.push("source=?");
    params.push(filter.source);
  }
  if (filter.date) {
    where.push("date(created_at,'localtime')=?");
    params.push(filter.date);
  }

  const sql = `
    SELECT * FROM orders
    ${where.length ? "WHERE " + where.join(" AND ") : ""}
    ORDER BY created_at DESC
    LIMIT 200
  `;

  return db.prepare(sql).all(...params);
}

export function websiteQueue() {
  const orders = db.prepare(`
    SELECT * FROM orders
    WHERE source='website' AND status='pending'
    ORDER BY created_at ASC
    LIMIT 25
  `).all() as any[];

  const itemStmt = db.prepare(`
    SELECT oi.*, m.name, m.size, m.category
    FROM order_items oi
    JOIN menu_items m ON m.id=oi.menu_item_id
    WHERE oi.order_id=?
  `);

  return orders.map(order => ({
    ...order,
    items: itemStmt.all(order.id)
  }));
}
