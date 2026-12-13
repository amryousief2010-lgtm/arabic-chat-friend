import { cocgoSupabase } from "@/integrations/supabase/cocgoClient";
import { createCocgoApi } from "./api";

/** cocgo RPCs for the /go courier portal only — runs on the separate cocgo auth session (sb-cocgo-auth). */
export const cocgoApi = createCocgoApi(cocgoSupabase);
