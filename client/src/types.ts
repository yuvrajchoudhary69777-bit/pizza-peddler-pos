export type Category = "Pizza" | "Sides" | "Beverages" | "Add-ons";
export type MenuSize = "Regular" | "Medium" | "Large" | "Standard";
export type PaymentMode = "cash" | "upi" | "card" | "split" | "online_paid";
export type OrderType = "dine_in" | "takeaway" | "delivery";

export type MenuItem = {
  id: string;
  name: string;
  category: Category;
  size: MenuSize;
  price: number;
  is_available: number;
};

export type CartLine = {
  menu_item_id: string;
  name: string;
  size: MenuSize;
  unit_price: number;
  quantity: number;
};

export type OrderItem = {
  id: string;
  menu_item_id: string;
  name: string;
  size: MenuSize;
  category: Category;
  quantity: number;
  unit_price: number;
  total_price: number;
};

export type Outlet = {
  code: string;
  name: string;
  address: string;
  phone: string;
  gstin: string;
};

export type OutletPreset = { code: string; name: string; city: string };

export type OutletState = {
  configured: boolean;
  outlet: Outlet | null;
  code_locked: boolean;
  presets: OutletPreset[];
};

export type Order = {
  id: string;
  order_number: number;
  bill_no?: string | null;
  outlet_code?: string | null;
  source: "walk_in" | "phone" | "website";
  order_type: OrderType;
  customer_name?: string | null;
  customer_phone?: string | null;
  subtotal: number;
  discount: number;
  tax: number;
  grand_total: number;
  payment_mode: PaymentMode;
  status: "pending" | "accepted" | "preparing" | "completed" | "cancelled";
  created_at: string;
  items: OrderItem[];
};

export type RawMaterial = {
  id: string;
  name: string;
  unit: "grams" | "ml" | "pcs";
  current_stock: number;
  min_alert_level: number;
  cost_per_unit: number;
  low_stock: number;
};

export type StockLog = {
  id: string;
  raw_material_id: string;
  change_type: string;
  quantity_change: number;
  reference_id?: string | null;
  note?: string | null;
  created_at: string;
};

export type SyncStatus = {
  cloud_configured: boolean;
  online: boolean;
  pending: number;
  failed: number;
  last_cycle_at: string | null;
  interval_ms: number;
};
