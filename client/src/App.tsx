import { useState } from "react";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { FeedbackProvider } from "./components/Feedback";
import Sidebar from "./components/Sidebar";
import StatusBar from "./components/StatusBar";
import { OutletProvider, useOutlet } from "./lib/outlet";
import OutletSetup from "./screens/OutletSetup";
import POSBilling from "./screens/POSBilling";
import Settings from "./screens/Settings";
import Orders from "./screens/Orders";
import RecipeBuilder from "./screens/RecipeBuilder";
import Inventory from "./screens/Inventory";
import Reports from "./screens/Reports";

function Shell() {
  const [open, setOpen] = useState(false);
  const { state, loading } = useOutlet();

  // Server just started / not reachable yet: show the normal frame so the red help strip can appear.
  if (!loading && state && !state.configured) return <OutletSetup />;

  return (
    <div className="flex h-screen bg-neutral-950 text-neutral-100">
      <Sidebar open={open} onClose={() => setOpen(false)} />
      <div className="flex min-w-0 flex-1 flex-col">
        <StatusBar onMenu={() => setOpen(true)} />
        <main className="min-h-0 flex-1 overflow-hidden">
          <Routes>
            <Route path="/" element={<POSBilling />} />
            <Route path="/orders" element={<Orders />} />
            <Route path="/recipes" element={<RecipeBuilder />} />
            <Route path="/inventory" element={<Inventory />} />
            <Route path="/reports" element={<Reports />} />
            <Route path="/settings" element={<Settings />} />
            <Route path="*" element={<POSBilling />} />
          </Routes>
        </main>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <FeedbackProvider>
        <OutletProvider>
          <Shell />
        </OutletProvider>
      </FeedbackProvider>
    </BrowserRouter>
  );
}
