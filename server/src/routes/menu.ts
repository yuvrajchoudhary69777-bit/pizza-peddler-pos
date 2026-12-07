import { Router } from "express";
import { db } from "../db";

const r = Router();

r.get("/", (_req, res) => {
  res.json(db.prepare(`
    SELECT * FROM menu_items
    ORDER BY
      CASE category
        WHEN 'Pizza' THEN 0
        WHEN 'Sides' THEN 1
        WHEN 'Beverages' THEN 2
        ELSE 3
      END,
      name,
      CASE size
        WHEN 'Regular' THEN 0
        WHEN 'Medium' THEN 1
        WHEN 'Large' THEN 2
        ELSE 3
      END
  `).all());
});

r.post("/:id/availability", (req, res) => {
  const available = req.body.is_available ? 1 : 0;

  db.prepare("UPDATE menu_items SET is_available=?, updated_at=datetime('now') WHERE id=?")
    .run(available, req.params.id);

  db.prepare(`
    INSERT INTO sync_queue(entity, entity_id, op, payload)
    VALUES (
      'menu_item',
      ?,
      'upsert',
      (SELECT json_object('id', id, 'cloud_id', cloud_id, 'is_available', ?) FROM menu_items WHERE id=?)
    )
  `).run(req.params.id, available, req.params.id);

  res.json({ ok: true });
});

export default r;
