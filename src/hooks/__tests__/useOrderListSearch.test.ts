import { afterEach, describe, expect, it, vi } from "vitest";
import { act, renderHook } from "@testing-library/react";
import { useOrderListSearch } from "@/hooks/useOrderListSearch";
import { ORDER_SEARCH_DEBOUNCE_MS } from "@/lib/orderListSearch";

afterEach(() => {
  vi.useRealTimers();
});

describe("useOrderListSearch", () => {
  it("waits 350ms and then applies the trimmed query", () => {
    expect(ORDER_SEARCH_DEBOUNCE_MS).toBe(350);
    vi.useFakeTimers();
    const onApply = vi.fn();
    const { result } = renderHook(() => useOrderListSearch(onApply));

    act(() => {
      result.current.setDraft("  أحمد  ");
    });
    expect(onApply).not.toHaveBeenCalled();
    expect(result.current.applied).toBe("");

    act(() => {
      vi.advanceTimersByTime(349);
    });
    expect(onApply).not.toHaveBeenCalled();

    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(onApply).toHaveBeenCalledTimes(1);
    expect(onApply).toHaveBeenCalledWith("أحمد");
    expect(result.current.applied).toBe("أحمد");
  });

  it("does not search on mount while the box is empty", () => {
    vi.useFakeTimers();
    const onApply = vi.fn();
    renderHook(() => useOrderListSearch(onApply));
    act(() => {
      vi.advanceTimersByTime(ORDER_SEARCH_DEBOUNCE_MS);
    });
    expect(onApply).not.toHaveBeenCalled();
  });

  it("does not apply 1–2 character drafts after the debounce", () => {
    vi.useFakeTimers();
    const onApply = vi.fn();
    const { result } = renderHook(() => useOrderListSearch(onApply));

    act(() => {
      result.current.setDraft("ر");
    });
    act(() => {
      vi.advanceTimersByTime(ORDER_SEARCH_DEBOUNCE_MS);
    });
    expect(onApply).not.toHaveBeenCalled();
    expect(result.current.applied).toBe("");
    expect(result.current.draft).toBe("ر");

    act(() => {
      result.current.setDraft("أب");
    });
    act(() => {
      vi.advanceTimersByTime(ORDER_SEARCH_DEBOUNCE_MS);
    });
    expect(onApply).not.toHaveBeenCalled();
    expect(result.current.applied).toBe("");
  });

  it("does not apply 1–2 characters on Enter or the search button", () => {
    vi.useFakeTimers();
    const onApply = vi.fn();
    const { result } = renderHook(() => useOrderListSearch(onApply));

    act(() => {
      result.current.setDraft("أب");
    });
    act(() => {
      result.current.applyNow();
    });
    expect(onApply).not.toHaveBeenCalled();
    expect(result.current.applied).toBe("");
  });

  it("coalesces keystrokes into one search for the latest text", () => {
    vi.useFakeTimers();
    const onApply = vi.fn();
    const { result } = renderHook(() => useOrderListSearch(onApply));

    act(() => {
      result.current.setDraft("01");
    });
    act(() => {
      vi.advanceTimersByTime(200);
    });
    act(() => {
      result.current.setDraft("0101");
    });
    act(() => {
      vi.advanceTimersByTime(349);
    });
    expect(onApply).not.toHaveBeenCalled();
    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(onApply).toHaveBeenCalledTimes(1);
    expect(onApply).toHaveBeenCalledWith("0101");
  });

  it("runs immediately on Enter and does not fire the pending debounce again", () => {
    vi.useFakeTimers();
    const onApply = vi.fn();
    const { result } = renderHook(() => useOrderListSearch(onApply));

    act(() => {
      result.current.setDraft("  010  ");
    });
    act(() => {
      vi.advanceTimersByTime(100);
    });
    act(() => {
      result.current.applyNow();
    });
    expect(onApply).toHaveBeenCalledTimes(1);
    expect(onApply).toHaveBeenCalledWith("010");

    act(() => {
      vi.advanceTimersByTime(ORDER_SEARCH_DEBOUNCE_MS);
    });
    expect(onApply).toHaveBeenCalledTimes(1);
  });

  it("clears immediately back to an empty query and cancels the pending term", () => {
    vi.useFakeTimers();
    const onApply = vi.fn();
    const { result } = renderHook(() => useOrderListSearch(onApply));

    act(() => {
      result.current.setDraft("عميل");
    });
    act(() => {
      vi.advanceTimersByTime(100);
    });
    act(() => {
      result.current.clear();
    });
    expect(result.current.draft).toBe("");
    expect(result.current.applied).toBe("");
    expect(onApply).toHaveBeenCalledTimes(1);
    expect(onApply).toHaveBeenCalledWith("");

    act(() => {
      vi.advanceTimersByTime(ORDER_SEARCH_DEBOUNCE_MS);
    });
    expect(onApply).toHaveBeenCalledTimes(1);
  });

  it("returns to the default list after the box is emptied", () => {
    vi.useFakeTimers();
    const onApply = vi.fn();
    const { result } = renderHook(() => useOrderListSearch(onApply));

    act(() => {
      result.current.setDraft("عميل");
    });
    act(() => {
      vi.advanceTimersByTime(ORDER_SEARCH_DEBOUNCE_MS);
    });
    onApply.mockClear();

    act(() => {
      result.current.setDraft("");
    });
    act(() => {
      vi.advanceTimersByTime(349);
    });
    expect(onApply).not.toHaveBeenCalled();
    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(onApply).toHaveBeenCalledTimes(1);
    expect(onApply).toHaveBeenCalledWith("");
    expect(result.current.applied).toBe("");
  });

  it("does not search again when the draft is deleted back to the applied query before the pause", () => {
    vi.useFakeTimers();
    const onApply = vi.fn();
    const { result } = renderHook(() => useOrderListSearch(onApply));

    act(() => {
      result.current.setDraft("ا");
    });
    act(() => {
      vi.advanceTimersByTime(100);
      result.current.setDraft("");
    });
    act(() => {
      vi.advanceTimersByTime(ORDER_SEARCH_DEBOUNCE_MS);
    });
    expect(onApply).not.toHaveBeenCalled();
  });
});
