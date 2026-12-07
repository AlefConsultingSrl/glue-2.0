import { createRoot } from "react-dom/client";
import App from "./App.tsx";
import { supabase } from "./integrations/supabase/client";
import { acceptStudioHandoff, readLaunchSession, studioOrigin } from "./lib/studio-handoff";
import "./index.css";
import "./i18n/config";

async function boot(): Promise<void> {
  const launched = readLaunchSession(window.location.hash);
  if (launched) {
    window.history.replaceState(null, "", window.location.pathname + window.location.search);
    await supabase.auth.setSession(launched);
  }
  acceptStudioHandoff({
    studioOrigin: studioOrigin(import.meta.env.VITE_ALTA_STUDIO_URL),
    opener: window.opener,
    listen: (listener) => {
      window.addEventListener("message", (event) => {
        listener({ origin: event.origin, source: event.source, data: event.data });
      });
    },
    setSession: (tokens) => {
      void supabase.auth.setSession(tokens);
    },
  });
  createRoot(document.getElementById("root")!).render(<App />);
}

void boot();
