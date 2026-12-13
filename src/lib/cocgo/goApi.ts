import { cocgoSupabase } from "@/integrations/supabase/cocgoClient";
import { createCocgoApi } from "./api";
import { trackBusy } from "./pwaUpdate";

/** cocgo RPCs for the /go courier portal only — runs on the separate cocgo auth session (sb-cocgo-auth).
 *  Wrapped so the auto-updater knows when a request is in flight (never reload mid-request). */
export const cocgoApi = trackBusy(createCocgoApi(cocgoSupabase));
