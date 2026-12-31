import { createRoot } from "react-dom/client";
import { createElement } from "react";
import App from "./App.tsx";
import { checkAndReloadIfStale, CURRENT_VERSION } from "./lib/updateChecker.ts";
import { registerServiceWorker } from "./lib/registerSW.ts";
import { supabase } from "./integrations/supabase/client";
import { prefetchShippingEntry } from "./lib/shipping/prefetch";
import "./index.css";

if (location.pathname === "/auth" || location.pathname.startsWith("/shipping")) {
  prefetchShippingEntry();
  void supabase.auth.getSession().then(({ data }) => {
    if (data.session) prefetchShippingEntry(true);
  });
}

const rootEl = document.getElementById("root")!;
const root = createRoot(rootEl);

// Render first. A newer version.json must not leave the screen on the boot splash.
console.info(`[update] boot version: ${CURRENT_VERSION}`);
root.render(createElement(App));
registerServiceWorker();
void checkAndReloadIfStale("boot");
