import { db, getMeta, getOutlet, Outlet, setMeta } from "../db";
import { supabase, isCloudConfigured } from "../lib/supabase";
import { logger } from "../lib/logger";
import { createOrder } from "./orderService";

const POLL_MS = Number(process.env.SYNC_INTERVAL_MS || 10000);
let timer: NodeJS.Timeout | null = null;
let running = false;
let lastOnline = false;
let lastCycleAt: string | null = null;

export function startSyncWorker(): void {
  if (!isCloudConfigured) return;
  if (timer) clearInterval(timer);
  timer = setInterval(() => void runCycle(false), POLL_MS);
  void runCycle(false);
}

export async function runCycle(manual = false): Promise<void> {
  if (!isCloudConfigured || running) return;
  running = true;

  try {
    await pullWebsiteOrders();
    enqueueDailySummary(manual);
    enqueueLowStock();
    await pushQueue();
    lastOnline = true;
    lastCycleAt = new Date().toISOString();
  } catch (err: any) {
    lastOnline = false;
    logger.error("Sync failed", err?.message || err);
  } finally {
    running = false;
  }
}

async function pullWebsiteOrders(): Promise<void> {
  if (!supabase) return;

  // Every outlet shares one cloud project, so each POS must only take the website orders meant for it.
  const outlet = getOutlet();
  if (!outlet) return;

  const { data, error } = await supabase
    .from("website_orders")
    .select("*, website_order_items(*)")
    .eq("counter_status", "ready_for_counter")
    .eq("outlet_code", outlet.code)
    .order("created_at", { ascending: true })
    .limit(20);

  if (error) throw error;
  if (!data?.length) return;

  const exists = db.prepare("SELECT 1 FROM orders WHERE cloud_id=?");

  // "auto" (default): a website order cuts stock straight away, nobody has to press Accept.
  // "accept": the order waits in the Online drawer until staff press Accept & Print KOT.
  const autoDeduct = (process.env.WEBSITE_ORDERS_MODE || "auto").trim().toLowerCase() !== "accept";
  const isKnownItem = db.prepare("SELECT 1 FROM menu_items WHERE id=?");

  for (const webOrder of data as any[]) {
    try {
      if (!exists.get(webOrder.id)) {
        const rawItems = (webOrder.website_order_items || []) as any[];

        // The website saves the order first and its items a moment later. If we look in between,
        // wait for the next cycle instead of marking an empty order as received (it would be lost).
        if (!rawItems.length) continue;

        // Items the POS does not know (for example a combo with no recipe yet) cannot cut stock.
        // Skip just those, keep the rest, and say so in the log instead of failing the whole order.
        const items = rawItems
          .map(item => ({ menu_item_id: item.local_menu_item_id, quantity: item.quantity }))
          .filter(item => {
            const known = !!isKnownItem.get(item.menu_item_id);
            if (!known) logger.error("Website item not in POS menu, stock NOT cut for: " + item.menu_item_id);
            return known;
          });

        if (items.length) {
          createOrder({
            source: "website",
            order_type: webOrder.order_type || "delivery",
            customer_name: webOrder.customer_name,
            customer_phone: webOrder.customer_phone,
            discount: Number(webOrder.discount || 0),
            tax: Number(webOrder.tax || 0),
            payment_mode: webOrder.payment_mode || "online_paid",
            cloud_id: webOrder.id,
            items,
            confirm: autoDeduct
          });
        }
      }

      await supabase
        .from("website_orders")
        .update({ counter_status: "received_at_counter" })
        .eq("id", webOrder.id);
    } catch (err: any) {
      logger.error("Could not import website order", err?.message || err);
    }
  }
}

async function pushQueue(): Promise<void> {
  if (!supabase) return;

  const rows = db.prepare(`
    SELECT * FROM sync_queue
    WHERE processed_at IS NULL AND attempts < 10
    ORDER BY id ASC
    LIMIT 50
  `).all() as any[];

  for (const row of rows) {
    try {
      const payload = JSON.parse(row.payload);

      if (row.entity === "order") {
        const { error } = await supabase.from("orders_mirror").upsert(payload, { onConflict: "id" });
        if (error) throw error;
        db.prepare("UPDATE orders SET synced_to_cloud=1 WHERE id=?").run(row.entity_id);
      }

      if (row.entity === "menu_item") {
        const targetId = payload.cloud_id || payload.id;
        const { error } = await supabase
          .from("menu_items")
          .update({ is_available: Boolean(payload.is_available) })
          .eq("id", targetId);
        if (error) throw error;
      }

      if (row.entity === "stock_summary") {
        const { error } = await supabase
          .from("stock_summary_daily")
          .upsert(payload, { onConflict: "outlet_code,day" });
        if (error) throw error;
      }

      if (row.entity === "low_stock") {
        const del = await supabase.from("outlet_low_stock").delete().eq("outlet_code", payload.outlet_code);
        if (del.error) throw del.error;
        if (payload.rows.length) {
          const ins = await supabase.from("outlet_low_stock").insert(payload.rows);
          if (ins.error) throw ins.error;
        }
      }

      if (row.entity === "outlet") {
        const { error } = await supabase.from("outlets").upsert(payload, { onConflict: "code" });
        if (error) throw error;
      }

      db.prepare("UPDATE sync_queue SET processed_at=datetime('now'), last_error=NULL WHERE id=?").run(row.id);
    } catch (err: any) {
      db.prepare("UPDATE sync_queue SET attempts=attempts+1, last_error=? WHERE id=?")
        .run(String(err?.message || err).slice(0, 500), row.id);
    }
  }
}

export function queueOutletSync(outlet: Outlet): void {
  db.transaction(() => {
    db.prepare("DELETE FROM sync_queue WHERE entity='outlet' AND processed_at IS NULL").run();
    db.prepare("INSERT INTO sync_queue(entity, entity_id, op, payload) VALUES ('outlet', ?, 'upsert', ?)")
      .run(outlet.code, JSON.stringify(outlet));
  })();
}

// Tells head office which raw materials are at or below their alert level at this outlet.
export function enqueueLowStock(): void {
  const outlet = getOutlet();
  if (!outlet) return;

  const rows = db.prepare(`
    SELECT name, unit, current_stock, min_alert_level
    FROM raw_materials
    WHERE current_stock <= min_alert_level
    ORDER BY current_stock ASC
  `).all() as any[];

  const payload = {
    outlet_code: outlet.code,
    rows: rows.map(r => ({
      outlet_code: outlet.code,
      material: r.name,
      unit: r.unit,
      current_stock: Math.round(r.current_stock * 100) / 100,
      min_alert_level: r.min_alert_level
    }))
  };
  const json = JSON.stringify(payload);
  if (getMeta("low_stock_snapshot") === json) return;

  db.transaction(() => {
    db.prepare("DELETE FROM sync_queue WHERE entity='low_stock' AND processed_at IS NULL").run();
    db.prepare("INSERT INTO sync_queue(entity, entity_id, op, payload) VALUES ('low_stock', ?, 'upsert', ?)")
      .run(outlet.code, json);
    setMeta("low_stock_snapshot", json);
  })();
}

export function enqueueDailySummary(force = false): boolean {
  if (!getOutlet()) return false; // do not push anonymous numbers to a shared cloud
  const row = db.prepare(`
    SELECT date('now','localtime') AS day,
           IFNULL(SUM(grand_total),0) AS revenue,
           IFNULL(SUM(CASE WHEN payment_mode='cash' THEN grand_total END),0) AS cash,
           IFNULL(SUM(CASE WHEN payment_mode='upi' THEN grand_total END),0) AS upi,
           COUNT(*) AS orders_count
    FROM orders
    WHERE status!='cancelled'
      AND date(created_at,'localtime')=date('now','localtime')
  `).get() as any;

  row.outlet_code = getOutlet()!.code;
  const json = JSON.stringify(row);
  if (!force && getMeta("daily_summary") === json) return false;

  db.transaction(() => {
    db.prepare(`
      DELETE FROM sync_queue
      WHERE entity='stock_summary' AND entity_id=? AND processed_at IS NULL
    `).run(row.day);

    db.prepare(`
      INSERT INTO sync_queue(entity, entity_id, op, payload)
      VALUES ('stock_summary', ?, 'upsert', ?)
    `).run(row.day, json);

    setMeta("daily_summary", json);
  })();

  return true;
}

export function syncStatus() {
  const pending = db.prepare("SELECT COUNT(*) AS n FROM sync_queue WHERE processed_at IS NULL AND attempts < 10")
    .get() as { n: number };

  const failed = db.prepare("SELECT COUNT(*) AS n FROM sync_queue WHERE processed_at IS NULL AND attempts >= 10")
    .get() as { n: number };

  return {
    cloud_configured: isCloudConfigured,
    online: isCloudConfigured && lastOnline,
    pending: pending.n,
    failed: failed.n,
    last_cycle_at: lastCycleAt,
    interval_ms: POLL_MS
  };
}
