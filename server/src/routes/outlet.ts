import { Router } from "express";
import { db, getOutlet, hasOrders, saveOutlet, Outlet } from "../db";
import { queueOutletSync } from "../services/syncService";

const r = Router();

// Quick-pick presets for the first-run screen. Address is left blank on purpose: the owner fills it in.
const PRESETS = [
  { code: "MNG", name: "Pizza Peddler - Mango", city: "Jamshedpur" },
  { code: "DHK", name: "Pizza Peddler - Dhatkidih", city: "Jamshedpur" }
];

function view() {
  const outlet = getOutlet();
  return {
    configured: !!outlet,
    outlet,
    code_locked: !!outlet && hasOrders(),
    presets: PRESETS
  };
}

r.get("/", (_req, res) => {
  res.json(view());
});

r.put("/", (req, res, next) => {
  try {
    const body = req.body || {};
    const next_: Outlet = {
      code: String(body.code || "").trim().toUpperCase(),
      name: String(body.name || "").trim(),
      address: String(body.address || "").trim(),
      phone: String(body.phone || "").replace(/[^\d+ -]/g, "").trim(),
      gstin: String(body.gstin || "").trim().toUpperCase()
    };

    const fail = (message: string) => {
      const err: any = new Error(message);
      err.status = 400;
      return err;
    };

    if (!/^[A-Z0-9]{2,6}$/.test(next_.code)) throw fail("Outlet code 2 se 6 letter/number ka hona chahiye (jaise MNG).");
    if (next_.name.length < 2) throw fail("Outlet ka naam likhna zaroori hai.");
    if (next_.gstin && !/^[0-9A-Z]{15}$/.test(next_.gstin)) throw fail("GSTIN 15 character ka hota hai. Ya to sahi daalein, ya khali chhod dein.");

    const current = getOutlet();
    if (current && current.code !== next_.code && hasOrders()) {
      const err: any = new Error("Bill ban chuke hain, isliye outlet code nahi badal sakte. Naam, address, phone badal sakte hain.");
      err.status = 409;
      throw err;
    }

    // First-time setup on a POS that already has bills (upgrade): stamp the old bills too.
    if (!current) {
      db.prepare(`
        UPDATE orders
        SET outlet_code=?, bill_no=? || '-' || order_number
        WHERE outlet_code IS NULL
      `).run(next_.code, next_.code);
    }

    saveOutlet(next_);
    queueOutletSync(next_);
    res.json(view());
  } catch (err) {
    next(err);
  }
});

export default r;
