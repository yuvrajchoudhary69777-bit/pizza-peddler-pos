export const SCHEMA_SQL = `
PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS menu_items (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  category TEXT NOT NULL CHECK (category IN ('Pizza','Sides','Beverages','Add-ons')),
  size TEXT NOT NULL CHECK (size IN ('Regular','Medium','Large','Standard')),
  price REAL NOT NULL,
  is_available INTEGER NOT NULL DEFAULT 1,
  cloud_id TEXT,
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS raw_materials (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  unit TEXT NOT NULL CHECK (unit IN ('grams','ml','pcs')),
  current_stock REAL NOT NULL DEFAULT 0,
  min_alert_level REAL NOT NULL DEFAULT 0,
  cost_per_unit REAL NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS recipes (
  id TEXT PRIMARY KEY,
  menu_item_id TEXT NOT NULL REFERENCES menu_items(id) ON DELETE CASCADE,
  raw_material_id TEXT NOT NULL REFERENCES raw_materials(id) ON DELETE RESTRICT,
  quantity_required REAL NOT NULL,
  UNIQUE(menu_item_id, raw_material_id)
);

CREATE TABLE IF NOT EXISTS orders (
  id TEXT PRIMARY KEY,
  order_number INTEGER NOT NULL,
  source TEXT NOT NULL CHECK (source IN ('walk_in','phone','website')),
  order_type TEXT NOT NULL CHECK (order_type IN ('dine_in','takeaway','delivery')),
  customer_name TEXT,
  customer_phone TEXT,
  subtotal REAL NOT NULL,
  discount REAL NOT NULL DEFAULT 0,
  tax REAL NOT NULL DEFAULT 0,
  grand_total REAL NOT NULL,
  payment_mode TEXT NOT NULL CHECK (payment_mode IN ('cash','upi','card','online_paid','split')),
  status TEXT NOT NULL CHECK (status IN ('pending','accepted','preparing','completed','cancelled')),
  cloud_id TEXT,
  synced_to_cloud INTEGER NOT NULL DEFAULT 0,
  stock_deducted INTEGER NOT NULL DEFAULT 0,
  outlet_code TEXT,
  bill_no TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS order_items (
  id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  menu_item_id TEXT NOT NULL REFERENCES menu_items(id),
  quantity INTEGER NOT NULL,
  unit_price REAL NOT NULL,
  total_price REAL NOT NULL
);

CREATE TABLE IF NOT EXISTS stock_logs (
  id TEXT PRIMARY KEY,
  raw_material_id TEXT NOT NULL REFERENCES raw_materials(id),
  change_type TEXT NOT NULL CHECK (change_type IN ('order_deduction','purchase_in','wastage','order_cancel_restore','manual_adjust')),
  quantity_change REAL NOT NULL,
  reference_id TEXT,
  note TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS sync_queue (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  entity TEXT NOT NULL,
  entity_id TEXT NOT NULL,
  op TEXT NOT NULL CHECK (op IN ('upsert','delete')),
  payload TEXT NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 0,
  last_error TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  processed_at TEXT
);

CREATE TABLE IF NOT EXISTS sync_meta (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS counters (
  name TEXT PRIMARY KEY,
  value INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status);
CREATE INDEX IF NOT EXISTS idx_orders_cloud ON orders(cloud_id);
CREATE INDEX IF NOT EXISTS idx_order_items_order ON order_items(order_id);
CREATE INDEX IF NOT EXISTS idx_recipes_item ON recipes(menu_item_id);
CREATE INDEX IF NOT EXISTS idx_logs_ref ON stock_logs(reference_id);
CREATE INDEX IF NOT EXISTS idx_sync_pending ON sync_queue(processed_at);

INSERT OR IGNORE INTO counters(name, value) VALUES ('order_number', 1000);
`;
