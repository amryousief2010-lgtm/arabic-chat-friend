import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

export type LookupOption = { id: string; name: string };

export type ShippingLookups = {
  areas: LookupOption[];
  governorates: LookupOption[];
  couriers: LookupOption[];
  branches: LookupOption[];
  senders: string[];
  services: { id: number; name: string }[];
};

const EMPTY: ShippingLookups = {
  areas: [], governorates: [], couriers: [], branches: [], senders: ["نعام العاصمة"], services: [],
};

let cached: ShippingLookups | null = null;
let pending: Promise<ShippingLookups> | null = null;

async function loadLookups(): Promise<ShippingLookups> {
  if (cached) return cached;
  if (pending) return pending;
  pending = (async () => {
    const [areas, govs, couriers, branches, senders, services] = await Promise.all([
      (supabase as any).from("shipping_areas").select("id, name").order("name").limit(800),
      (supabase as any).from("shipping_governorates").select("id, name").order("name"),
      (supabase as any).from("shipping_couriers").select("id, display_name").order("display_name"),
      (supabase as any).from("shipping_branches").select("id, name").order("name"),
      (supabase as any).from("shipping_shipments").select("sender_name").limit(200),
      (supabase as any).from("shipping_service_types").select("id, name").order("id"),
    ]);
    const senderSet = new Set<string>(["نعام العاصمة"]);
    for (const row of senders.data || []) if (row.sender_name) senderSet.add(row.sender_name);
    cached = {
      areas: (areas.data || []).map((r: any) => ({ id: r.id, name: r.name })),
      governorates: (govs.data || []).map((r: any) => ({ id: r.id, name: r.name })),
      couriers: (couriers.data || []).map((r: any) => ({ id: r.id, name: r.display_name })),
      branches: (branches.data || []).map((r: any) => ({ id: r.id, name: r.name })),
      senders: [...senderSet],
      services: (services.data || []).map((r: any) => ({ id: Number(r.id), name: r.name })),
    };
    return cached;
  })();
  try {
    return await pending;
  } finally {
    pending = null;
  }
}

export function prefetchShippingLookups() {
  return loadLookups();
}

export function useShippingLookups() {
  const [lookups, setLookups] = useState<ShippingLookups>(cached || EMPTY);
  useEffect(() => {
    void loadLookups().then(setLookups);
  }, []);
  return lookups;
}
