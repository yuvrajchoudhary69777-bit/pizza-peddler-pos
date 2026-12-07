import { useState } from "react";
import type { Outlet, OutletPreset } from "../types";

type Props = {
  initial: Outlet;
  presets?: OutletPreset[];
  codeLocked?: boolean;
  submitLabel: string;
  onSubmit: (outlet: Outlet) => Promise<void>;
};

const input = "h-12 w-full rounded-xl border border-neutral-800 bg-neutral-900 px-3 outline-none focus:border-amber-500";

export default function OutletForm({ initial, presets, codeLocked, submitLabel, onSubmit }: Props) {
  const [form, setForm] = useState<Outlet>(initial);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function set<K extends keyof Outlet>(key: K, value: Outlet[K]) {
    setForm(current => ({ ...current, [key]: value }));
    setError(null);
  }

  async function submit() {
    setSaving(true);
    setError(null);
    try {
      await onSubmit(form);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Save nahi hua");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-4">
      {presets && presets.length > 0 && (
        <div>
          <div className="mb-2 text-xs font-bold uppercase text-neutral-500">Jaldi chunein</div>
          <div className="flex flex-wrap gap-2">
            {presets.map(p => (
              <button
                key={p.code}
                onClick={() => setForm(current => ({ ...current, code: p.code, name: p.name }))}
                className={["rounded-xl px-4 py-3 text-left text-sm font-bold", form.code === p.code ? "bg-amber-500 text-black" : "bg-neutral-900 text-neutral-200 hover:bg-neutral-800"].join(" ")}
              >
                {p.name.replace("Pizza Peddler - ", "")}
                <span className="block text-[11px] font-medium opacity-70">{p.code} · {p.city}</span>
              </button>
            ))}
            <button
              onClick={() => setForm(current => ({ ...current, code: "", name: "" }))}
              className="rounded-xl bg-neutral-900 px-4 py-3 text-left text-sm font-bold text-neutral-200 hover:bg-neutral-800"
            >
              Naya outlet
              <span className="block text-[11px] font-medium opacity-70">khud likhein</span>
            </button>
          </div>
        </div>
      )}

      <div className="grid gap-3 sm:grid-cols-[8rem_1fr]">
        <label className="block">
          <span className="text-xs font-bold uppercase text-neutral-500">Outlet code *</span>
          <input
            value={form.code}
            disabled={codeLocked}
            onChange={e => set("code", e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6))}
            placeholder="MNG"
            className={input + " mt-1 font-black tracking-widest disabled:opacity-50"}
          />
        </label>
        <label className="block">
          <span className="text-xs font-bold uppercase text-neutral-500">Outlet ka naam *</span>
          <input value={form.name} onChange={e => set("name", e.target.value)} placeholder="Pizza Peddler - Mango" className={input + " mt-1"} />
        </label>
      </div>
      {codeLocked && <p className="-mt-2 text-xs text-neutral-500">Bill ban chuke hain, isliye code lock hai. Baaki cheezein badal sakte hain.</p>}

      <label className="block">
        <span className="text-xs font-bold uppercase text-neutral-500">Address (bill par chhapega)</span>
        <input value={form.address} onChange={e => set("address", e.target.value)} placeholder="Shop no, area, Jamshedpur" className={input + " mt-1"} />
      </label>

      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block">
          <span className="text-xs font-bold uppercase text-neutral-500">Phone</span>
          <input value={form.phone} inputMode="tel" onChange={e => set("phone", e.target.value)} placeholder="98xxxxxxxx" className={input + " mt-1"} />
        </label>
        <label className="block">
          <span className="text-xs font-bold uppercase text-neutral-500">GSTIN (agar hai)</span>
          <input value={form.gstin} onChange={e => set("gstin", e.target.value.toUpperCase().slice(0, 15))} placeholder="15 character" className={input + " mt-1 uppercase"} />
        </label>
      </div>

      {form.code.length >= 2 && (
        <div className="rounded-xl bg-neutral-900 p-3 text-sm text-neutral-400">
          Bill number aisa dikhega: <b className="text-amber-400">{form.code}-1001</b>
        </div>
      )}

      {error && <div className="rounded-lg bg-red-950 p-3 text-sm font-bold text-red-300">{error}</div>}

      <button
        disabled={saving || form.code.length < 2 || form.name.trim().length < 2}
        onClick={() => void submit()}
        className="h-14 w-full rounded-xl bg-amber-500 text-lg font-black text-black disabled:opacity-40"
      >
        {saving ? "Saving..." : submitLabel}
      </button>
    </div>
  );
}
