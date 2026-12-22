import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";

function renderDialog(className?: string) {
  render(
    <Dialog open>
      <DialogContent className={className} data-testid="dc">
        <DialogHeader>
          <DialogTitle>إضافة منتج جديد</DialogTitle>
        </DialogHeader>
        <button type="button">حفظ</button>
      </DialogContent>
    </Dialog>,
  );
  return screen.getByTestId("dc");
}

const classes = (el: HTMLElement) => el.className.split(/\s+/).filter(Boolean);

describe("DialogContent default scrolling", () => {
  it("is capped to the viewport height and scrolls vertically by default", () => {
    const el = renderDialog();
    expect(classes(el)).toContain("max-h-[90dvh]");
    expect(classes(el)).toContain("overflow-y-auto");
  });

  it("keeps a small side margin on narrow screens", () => {
    const el = renderDialog();
    expect(classes(el)).toContain("w-[calc(100vw-1rem)]");
    expect(classes(el)).toContain("max-w-lg");
  });

  it("lets a custom max-w-* / sm:max-w-* keep working (e.g. Add Product dialog)", () => {
    const el = renderDialog("sm:max-w-md");
    expect(classes(el)).toContain("sm:max-w-md");
    expect(classes(el)).toContain("max-h-[90dvh]");
  });

  it("custom overflow-hidden overrides the default overflow-y-auto (tailwind-merge)", () => {
    const el = renderDialog("max-w-3xl max-h-[88vh] overflow-hidden flex flex-col");
    const c = classes(el);
    expect(c).toContain("overflow-hidden");
    expect(c).not.toContain("overflow-y-auto");
  });

  it("custom max-h-* overrides the default max-h-[90dvh] (tailwind-merge)", () => {
    const el = renderDialog("max-w-5xl max-h-[80vh] overflow-y-auto");
    const c = classes(el);
    expect(c).toContain("max-h-[80vh]");
    expect(c).not.toContain("max-h-[90dvh]");
  });

  it("custom overflow-auto overrides the default overflow-y-auto", () => {
    const el = renderDialog("max-w-2xl max-h-[90vh] overflow-auto");
    const c = classes(el);
    expect(c).toContain("overflow-auto");
    expect(c).not.toContain("overflow-y-auto");
  });

  it("renders the close (X) button, pinned through a zero-height anchor placed before the content", () => {
    const el = renderDialog();
    const close = screen.getByRole("button", { name: "Close" });
    const anchor = close.parentElement as HTMLElement;
    expect(anchor.classList.contains("dialog-close-anchor")).toBe(true);
    expect(el.firstElementChild).toBe(anchor);
    expect(classes(el)).toContain("[&>.dialog-close-anchor]:row-start-1");
    expect(classes(el)).toContain("[&>.dialog-close-anchor+*]:row-start-1");
  });
});

