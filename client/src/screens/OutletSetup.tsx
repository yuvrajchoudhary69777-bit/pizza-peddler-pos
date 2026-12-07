import { Pizza } from "lucide-react";
import OutletForm from "../components/OutletForm";
import { useOutlet } from "../lib/outlet";

export default function OutletSetup() {
  const { state, save } = useOutlet();

  return (
    <div className="grid min-h-screen place-items-center overflow-y-auto bg-neutral-950 p-4 text-neutral-100">
      <div className="w-full max-w-xl rounded-3xl border border-neutral-800 bg-neutral-950 p-6 shadow-2xl">
        <div className="mb-5 flex items-center gap-3">
          <span className="grid h-12 w-12 place-items-center rounded-2xl bg-amber-500 text-black"><Pizza size={26} /></span>
          <div>
            <h1 className="text-2xl font-black">Ye POS kaun se outlet par hai?</h1>
            <p className="text-sm text-neutral-500">Bas ek baar. Bill par naam, address aur bill number isi se banenge.</p>
          </div>
        </div>

        <OutletForm
          initial={{ code: "", name: "", address: "", phone: "", gstin: "" }}
          presets={state?.presets}
          submitLabel="Outlet save karo aur shuru karo"
          onSubmit={save}
        />
      </div>
    </div>
  );
}
