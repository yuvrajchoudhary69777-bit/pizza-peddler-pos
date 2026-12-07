import "dotenv/config";
import { db, DB_PATH } from "./db";
import { newId, slugId } from "./lib/ids";

const menu = [
  ["Margherita", "Pizza", "Regular", 149],
  ["Margherita", "Pizza", "Medium", 249],
  ["Margherita", "Pizza", "Large", 399],
  ["Farmhouse", "Pizza", "Regular", 199],
  ["Farmhouse", "Pizza", "Medium", 329],
  ["Farmhouse", "Pizza", "Large", 499],
  ["Peppy Paneer", "Pizza", "Medium", 349],
  ["Peppy Paneer", "Pizza", "Large", 529],
  ["Cheese Burst", "Pizza", "Medium", 379],
  ["Garlic Bread", "Sides", "Standard", 99],
  ["French Fries", "Sides", "Standard", 89],
  ["Choco Lava Cake", "Sides", "Standard", 79],
  ["Pepsi 500ml", "Beverages", "Standard", 50],
  ["Water 1L", "Beverages", "Standard", 30],
  ["Extra Cheese", "Add-ons", "Standard", 40],
  ["Extra Paneer", "Add-ons", "Standard", 50]
] as const;

const materials = [
  ["Pizza Dough", "grams", 20000, 2000, 0.08],
  ["Mozzarella Cheese", "grams", 8000, 1000, 0.55],
  ["Pizza Sauce", "grams", 5000, 500, 0.12],
  ["Capsicum", "grams", 3000, 400, 0.09],
  ["Onion", "grams", 4000, 500, 0.04],
  ["Tomato", "grams", 3000, 400, 0.05],
  ["Paneer", "grams", 2000, 300, 0.35],
  ["Sweet Corn", "grams", 1500, 250, 0.14],
  ["Oregano Sachet", "pcs", 500, 60, 1.2],
  ["Garlic Bread Base", "pcs", 120, 20, 18],
  ["Potato Fries Pack", "grams", 6000, 800, 0.11],
  ["Lava Cake Piece", "pcs", 60, 12, 28],
  ["Pepsi Bottle 500ml", "pcs", 80, 15, 32],
  ["Water Bottle 1L", "pcs", 90, 15, 14],
  ["Regular Box", "pcs", 200, 30, 6],
  ["Medium Box", "pcs", 200, 30, 9],
  ["Large Box", "pcs", 150, 25, 13],
  ["Side Box", "pcs", 250, 40, 4]
] as const;

const bom: Array<[string, string, Array<[string, number]>]> = [
  ["Margherita", "Regular", [["Pizza Dough",120],["Mozzarella Cheese",60],["Pizza Sauce",35],["Oregano Sachet",1],["Regular Box",1]]],
  ["Margherita", "Medium", [["Pizza Dough",180],["Mozzarella Cheese",90],["Pizza Sauce",50],["Oregano Sachet",1],["Medium Box",1]]],
  ["Margherita", "Large", [["Pizza Dough",260],["Mozzarella Cheese",130],["Pizza Sauce",70],["Oregano Sachet",2],["Large Box",1]]],
  ["Farmhouse", "Regular", [["Pizza Dough",120],["Mozzarella Cheese",60],["Pizza Sauce",35],["Capsicum",20],["Onion",20],["Tomato",20],["Regular Box",1]]],
  ["Farmhouse", "Medium", [["Pizza Dough",180],["Mozzarella Cheese",90],["Pizza Sauce",50],["Capsicum",30],["Onion",30],["Tomato",30],["Medium Box",1]]],
  ["Farmhouse", "Large", [["Pizza Dough",260],["Mozzarella Cheese",130],["Pizza Sauce",70],["Capsicum",45],["Onion",45],["Tomato",45],["Large Box",1]]],
  ["Peppy Paneer", "Medium", [["Pizza Dough",180],["Mozzarella Cheese",90],["Pizza Sauce",50],["Paneer",60],["Capsicum",30],["Medium Box",1]]],
  ["Peppy Paneer", "Large", [["Pizza Dough",260],["Mozzarella Cheese",130],["Pizza Sauce",70],["Paneer",90],["Capsicum",45],["Large Box",1]]],
  ["Cheese Burst", "Medium", [["Pizza Dough",200],["Mozzarella Cheese",150],["Pizza Sauce",50],["Sweet Corn",30],["Medium Box",1]]],
  ["Garlic Bread", "Standard", [["Garlic Bread Base",1],["Mozzarella Cheese",30],["Side Box",1]]],
  ["French Fries", "Standard", [["Potato Fries Pack",150],["Side Box",1]]],
  ["Choco Lava Cake", "Standard", [["Lava Cake Piece",1],["Side Box",1]]],
  ["Pepsi 500ml", "Standard", [["Pepsi Bottle 500ml",1]]],
  ["Water 1L", "Standard", [["Water Bottle 1L",1]]],
  ["Extra Cheese", "Standard", [["Mozzarella Cheese",40]]],
  ["Extra Paneer", "Standard", [["Paneer",50]]]
];

const menuId = (name: string, size: string) => slugId("mi", name, size);
const materialId = (name: string) => slugId("rm", name);

db.transaction(() => {
  const upsertMenu = db.prepare(`
    INSERT INTO menu_items(id, name, category, size, price)
    VALUES (?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      name=excluded.name,
      category=excluded.category,
      size=excluded.size,
      price=excluded.price,
      updated_at=datetime('now')
  `);

  for (const m of menu) {
    upsertMenu.run(menuId(m[0], m[2]), m[0], m[1], m[2], m[3]);
  }

  const insertMaterial = db.prepare(`
    INSERT OR IGNORE INTO raw_materials(id, name, unit, current_stock, min_alert_level, cost_per_unit)
    VALUES (?, ?, ?, ?, ?, ?)
  `);

  for (const m of materials) {
    insertMaterial.run(materialId(m[0]), m[0], m[1], m[2], m[3], m[4]);
  }

  const upsertRecipe = db.prepare(`
    INSERT INTO recipes(id, menu_item_id, raw_material_id, quantity_required)
    VALUES (?, ?, ?, ?)
    ON CONFLICT(menu_item_id, raw_material_id)
    DO UPDATE SET quantity_required=excluded.quantity_required
  `);

  for (const [name, size, lines] of bom) {
    for (const [material, qty] of lines) {
      upsertRecipe.run(newId("rcp"), menuId(name, size), materialId(material), qty);
    }
  }
})();

const counts = {
  menu_items: (db.prepare("SELECT COUNT(*) AS n FROM menu_items").get() as { n: number }).n,
  raw_materials: (db.prepare("SELECT COUNT(*) AS n FROM raw_materials").get() as { n: number }).n,
  recipes: (db.prepare("SELECT COUNT(*) AS n FROM recipes").get() as { n: number }).n
};

console.log("Seed complete:", DB_PATH);
console.log(counts);
db.close();
