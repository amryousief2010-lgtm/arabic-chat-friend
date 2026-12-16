import { beforeEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { CollapsibleSection } from "./CollapsibleSection";

describe("CollapsibleSection", () => {
  beforeEach(() => { cleanup(); localStorage.clear(); });

  it("is collapsed by default, keeps the title visible, and toggles with the side arrow button", () => {
    render(<CollapsibleSection id="t1" title="استيراد سجل المكالمات (CDR)"><p>تفاصيل القسم</p></CollapsibleSection>);
    const btn = screen.getByRole("button", { name: "إظهار استيراد سجل المكالمات (CDR)" });
    expect(screen.getByText("استيراد سجل المكالمات (CDR)")).toBeVisible();
    expect(btn).toHaveAttribute("aria-expanded", "false");
    expect(screen.getByTestId("chevron-t1-closed")).toBeInTheDocument();
    expect(screen.getByText("تفاصيل القسم").closest("[data-state]")).toHaveAttribute("data-state", "closed");
    fireEvent.click(btn);
    expect(screen.getByRole("button", { name: "إخفاء استيراد سجل المكالمات (CDR)" })).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByText("تفاصيل القسم").closest("[data-state]")).toHaveAttribute("data-state", "open");
    expect(localStorage.getItem("coceg.hotline.section.t1")).toBe("open");
  });

  it("remembers the open state", () => {
    localStorage.setItem("coceg.hotline.section.t2", "open");
    render(<CollapsibleSection id="t2" title="رفع تسجيلات المكالمات"><p>محتوى</p></CollapsibleSection>);
    expect(screen.getByText("محتوى").closest("[data-state]")).toHaveAttribute("data-state", "open");
  });
});
