import Database from "better-sqlite3";
import fs from "node:fs";
import path from "node:path";
import { SCHEMA_SQL } from "./schema";

export const PROJECT_ROOT = path.resolve(__dirname, "../..");

function resolveDbPath(): string {
  const raw = (process.env.DB_PATH || "").trim();
  if (!raw) return path.resolve(__dirname, "../../data/pos.db");
  return path.isAbsolute(raw) ? raw : path.resolve(PROJECT_ROOT, raw);
}

export const DB_PATH = resolveDbPath();

fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });

export const db = new Database(DB_PATH);
db.pragma("journal_mode = WAL");
db.pragma("foreign_keys = ON");

db.exec(SCHEMA_SQL);
migrate();

function migrate(): void {
  const cols = db.prepare("PRAGMA table_info(orders)").all() as { name: string }[];
  if (!cols.some(c => c.name === "stock_deducted")) {
    db.exec("ALTER TABLE orders ADD COLUMN stock_deducted INTEGER NOT NULL DEFAULT 0");
  }

  if (!cols.some(c => c.name === "outlet_code")) {
    db.exec("ALTER TABLE orders ADD COLUMN outlet_code TEXT");
  }
  if (!cols.some(c => c.name === "bill_no")) {
    db.exec("ALTER TABLE orders ADD COLUMN bill_no TEXT");
  }

  const row = db.prepare("SELECT sql FROM sqlite_master WHERE type='table' AND name='orders'")
    .get() as { sql: string } | undefined;

  if (row && !row.sql.includes("'accepted'")) {
    db.pragma("foreign_keys = OFF");
    db.exec("BEGIN");
    try {
      db.exec("ALTER TABLE orders RENAME TO orders_old");
      db.exec(SCHEMA_SQL);
      db.exec(`
        INSERT INTO orders (
          id, order_number, source, order_type, customer_name, customer_phone,
          subtotal, discount, tax, grand_total, payment_mode, status, cloud_id,
          synced_to_cloud, stock_deducted, created_at, updated_at
        )
        SELECT
          id, order_number, source, order_type, customer_name, customer_phone,
          subtotal, discount, tax, grand_total, payment_mode, status, cloud_id,
          synced_to_cloud, 0, created_at, COALESCE(updated_at, created_at)
        FROM orders_old
      `);
      db.exec("DROP TABLE orders_old");
      db.exec("COMMIT");
    } catch (err) {
      db.exec("ROLLBACK");
      throw err;
    } finally {
      db.pragma("foreign_keys = ON");
    }
  }
}

export function nextOrderNumber(): number {
  return db.transaction(() => {
    const row = db.prepare("SELECT value FROM counters WHERE name='order_number'").get() as { value: number };
    const next = row.value + 1;
    db.prepare("UPDATE counters SET value=? WHERE name='order_number'").run(next);
    return next;
  })();
}

export function getMeta(key: string): string | null {
  const row = db.prepare("SELECT value FROM sync_meta WHERE key=?").get(key) as { value: string } | undefined;
  return row?.value || null;
}

export function setMeta(key: string, value: string): void {
  db.prepare(`
    INSERT INTO sync_meta(key, value) VALUES (?, ?)
    ON CONFLICT(key) DO UPDATE SET value=excluded.value
  `).run(key, value);
}

// ---- Outlet identity (one POS install = one outlet) -------------------------------------
export type Outlet = {
  code: string;
  name: string;
  address: string;
  phone: string;
  gstin: string;
};

export function getOutlet(): Outlet | null {
  const raw = getMeta("outlet");
  if (!raw) return null;
  try {
    return JSON.parse(raw) as Outlet;
  } catch {
    return null;
  }
}

export function saveOutlet(outlet: Outlet): void {
  setMeta("outlet", JSON.stringify(outlet));
}

export function hasOrders(): boolean {
  return !!db.prepare("SELECT 1 FROM orders LIMIT 1").get();
}
