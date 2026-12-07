import OutletForm from "../components/OutletForm";
import { useFeedback } from "../components/Feedback";
import { useOutlet } from "../lib/outlet";

export default function Settings() {
  const { state, outlet, save } = useOutlet();
  const { toast } = useFeedback();

  if (!outlet || !state) return null;

  return (
    <div className="pos-scrollbar h-full overflow-y-auto p-6">
      <div className="mx-auto max-w-2xl">
        <h1 className="text-2xl font-black">Outlet settings</h1>
        <p className="mt-1 text-sm text-neutral-500">Ye details har bill aur KOT par chhapti hain, aur head office ko jaati hain.</p>

        <div className="mt-5 rounded-2xl border border-neutral-800 bg-neutral-900 p-5">
          <OutletForm
            initial={outlet}
            codeLocked={state.code_locked}
            submitLabel="Save karo"
            onSubmit={async next => {
              await save(next);
              toast("Outlet details save ho gayi.");
            }}
          />
        </div>
      </div>
    </div>
  );
}
