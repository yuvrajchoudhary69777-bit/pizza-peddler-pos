import { BarChart3, Boxes, ClipboardList, Pizza, Receipt, Settings, X } from "lucide-react";
import { useEffect, useState } from "react";
import { NavLink } from "react-router-dom";
import { useOutlet } from "../lib/outlet";

type Props = {
  open: boolean;
  onClose: () => void;
};

const links = [
  { to: "/", label: "Billing", hint: "Naya bill banao", icon: Pizza, end: true },
  { to: "/orders", label: "Orders", hint: "Aaj ke bills, reprint, cancel", icon: Receipt },
  { to: "/recipes", label: "Recipes", hint: "Item mein kya-kya lagta hai", icon: ClipboardList },
  { to: "/inventory", label: "Inventory", hint: "Stock, wastage, stock in", icon: Boxes },
  { to: "/reports", label: "Reports", hint: "Aaj ki sale", icon: BarChart3 },
  { to: "/settings", label: "Settings", hint: "Outlet naam, address, GST", icon: Settings }
];

function Clock() {
  const [now, setNow] = useState(new Date());
  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 15000);
    return () => window.clearInterval(id);
  }, []);
  return (
    <div className="mt-auto rounded-xl bg-neutral-900 p-3">
      <div className="text-2xl font-black">{now.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", hour12: true })}</div>
      <div className="text-xs text-neutral-500">{now.toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "short" })}</div>
      <div className="mt-3 space-y-1 border-t border-neutral-800 pt-2 text-[11px] text-neutral-500">
        <div><kbd className="rounded bg-neutral-800 px-1.5 py-0.5 font-bold text-neutral-300">/</kbd> menu search</div>
        <div><kbd className="rounded bg-neutral-800 px-1.5 py-0.5 font-bold text-neutral-300">F9</kbd> bill confirm</div>
      </div>
    </div>
  );
}

export default function Sidebar({ open, onClose }: Props) {
  const { outlet } = useOutlet();
  return (
    <>
      {open && (
        <button className="fixed inset-0 z-30 bg-black/60 lg:hidden" onClick={onClose} />
      )}

      <aside className={[
        "fixed inset-y-0 left-0 z-40 flex w-60 flex-col border-r border-neutral-800 bg-neutral-950 p-3 transition-transform lg:static lg:translate-x-0",
        open ? "translate-x-0" : "-translate-x-full"
      ].join(" ")}>
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2 px-2 py-3 font-black">
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-amber-500 text-black">
              <Pizza size={22} />
            </span>
            <span className="leading-tight">
              Pizza Peddler
              {outlet && <span className="block text-[11px] font-bold text-amber-400">{outlet.name.replace(/^Pizza Peddler\s*-\s*/i, "")} · {outlet.code}</span>}
            </span>
          </div>
          <button className="rounded p-2 lg:hidden" onClick={onClose}>
            <X size={18} />
          </button>
        </div>

        <nav className="space-y-1">
          {links.map(link => {
            const Icon = link.icon;
            return (
              <NavLink
                key={link.to}
                to={link.to}
                end={link.end}
                onClick={onClose}
                className={({ isActive }) =>
                  [
                    "flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-bold",
                    isActive ? "bg-amber-500 text-black" : "text-neutral-300 hover:bg-neutral-900"
                  ].join(" ")
                }
              >
                <Icon size={18} />
                <span className="leading-tight">
                  {link.label}
                  <span className="block text-[10px] font-medium opacity-60">{link.hint}</span>
                </span>
              </NavLink>
            );
          })}
        </nav>

        <Clock />
      </aside>
    </>
  );
}
