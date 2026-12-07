import { Search } from "lucide-react";
import type { Category, MenuItem, MenuSize } from "../types";

type Props = {
  items: MenuItem[];
  categories: Category[];
  category: Category;
  size: MenuSize;
  search: string;
  onCategoryChange: (value: Category) => void;
  onSizeChange: (value: MenuSize) => void;
  onSearchChange: (value: string) => void;
  onAdd: (item: MenuItem) => void;
  cartQty?: Record<string, number>;
};

export default function MenuGrid(props: Props) {
  const sizes: MenuSize[] = ["Regular", "Medium", "Large"];

  return (
    <section className="flex min-h-0 flex-1 flex-col">
      <div className="space-y-3 border-b border-neutral-800 p-4">
        <label className="relative block">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-500" />
          <input
            value={props.search}
            onChange={e => props.onSearchChange(e.target.value)}
            onKeyDown={e => { if (e.key === "Escape") { props.onSearchChange(""); e.currentTarget.blur(); } }}
            id="menu-search"
            placeholder="Search menu (press / )"
            className="h-11 w-full rounded-xl border border-neutral-800 bg-neutral-900 pl-9 pr-3 outline-none focus:border-amber-500"
          />
        </label>

        <div className="flex flex-wrap gap-2">
          {props.categories.map(c => (
            <button
              key={c}
              onClick={() => props.onCategoryChange(c)}
              className={[
                "rounded-full px-5 py-2.5 text-sm font-bold",
                props.category === c ? "bg-amber-500 text-black" : "bg-neutral-900 text-neutral-300"
              ].join(" ")}
            >
              {c}
            </button>
          ))}
        </div>

        {props.category === "Pizza" && (
          <div className="flex gap-2">
            {sizes.map(s => (
              <button
                key={s}
                onClick={() => props.onSizeChange(s)}
                className={[
                  "rounded-lg px-3 py-1.5 text-xs font-bold",
                  props.size === s ? "bg-white text-black" : "bg-neutral-900 text-neutral-400"
                ].join(" ")}
              >
                {s}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="pos-scrollbar min-h-0 flex-1 overflow-y-auto p-4">
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4">
          {props.items.length === 0 && (
            <div className="col-span-full rounded-xl border border-dashed border-neutral-800 p-8 text-center text-sm text-neutral-500">
              Koi item nahi mila. Search ya category badal kar dekhein.
            </div>
          )}
          {props.items.map(item => (
            <button
              key={item.id}
              disabled={!item.is_available}
              onClick={() => props.onAdd(item)}
              className={[
                "relative min-h-32 rounded-2xl border p-4 text-left active:scale-[0.98]",
                props.cartQty?.[item.id] ? "border-amber-500 bg-amber-500/10" : "",
                item.is_available ? "border-neutral-800 bg-neutral-900 hover:border-amber-500" : "cursor-not-allowed border-neutral-900 bg-neutral-900/50 opacity-50"
              ].join(" ")}
            >
              {props.cartQty?.[item.id] ? (
                <span className="absolute right-3 top-3 grid h-7 min-w-7 place-items-center rounded-full bg-amber-500 px-1.5 text-sm font-black text-black">
                  {props.cartQty[item.id]}
                </span>
              ) : null}
              <div className="text-xs uppercase text-neutral-500">{item.size}</div>
              <div className="mt-1 font-black">{item.name}</div>
              <div className="mt-3 text-lg font-black text-amber-400">₹{item.price}</div>
              {!item.is_available && <div className="mt-1 text-xs text-red-400">Out of stock</div>}
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}
