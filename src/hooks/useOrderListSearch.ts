import { useCallback, useEffect, useRef, useState } from "react";
import { ORDER_SEARCH_DEBOUNCE_MS } from "@/lib/orderListSearch";

/**
 * Orders-list search box.
 *
 * The field updates on each keystroke. The applied query follows after a
 * quiet pause (same idea as the customer search on Customers.tsx and
 * NewOrder.tsx). Enter and the search button flush immediately. An empty
 * query restores the default list.
 */
export function useOrderListSearch(
  onApply: (query: string) => void,
  delayMs = ORDER_SEARCH_DEBOUNCE_MS,
) {
  const [draft, setDraft] = useState("");
  const [applied, setApplied] = useState("");
  const appliedRef = useRef("");
  const onApplyRef = useRef(onApply);
  onApplyRef.current = onApply;
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const cancel = useCallback(() => {
    if (timerRef.current != null) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const commit = useCallback((raw: string) => {
    cancel();
    const query = raw.trim();
    appliedRef.current = query;
    setApplied(query);
    onApplyRef.current(query);
  }, [cancel]);

  useEffect(() => {
    const query = draft.trim();
    if (query === appliedRef.current) return;
    cancel();
    timerRef.current = setTimeout(() => {
      timerRef.current = null;
      commit(query);
    }, delayMs);
    return cancel;
  }, [draft, delayMs, cancel, commit]);

  const applyNow = useCallback(() => {
    commit(draft);
  }, [commit, draft]);

  /** Set the box and search immediately (e.g. /orders?q=ORD-... opened from another page). */
  const setAndApply = useCallback((raw: string) => {
    setDraft(raw);
    commit(raw);
  }, [commit]);

  const clear = useCallback(() => {
    setDraft("");
    commit("");
  }, [commit]);

  return { draft, setDraft, applied, applyNow, clear, setAndApply };
}
