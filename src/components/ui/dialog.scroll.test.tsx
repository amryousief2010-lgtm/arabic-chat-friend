import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";

function renderDialog(className?: string) {
  render(
    <Dialog open>
      <DialogContent className={className} data-testid="dc">
        <DialogHeader>
          <DialogTitle>إضافة منتج جديد</DialogTitle>
        </DialogHeader>
        <button type="button">حفظ</button>
        <DialogFooter>
          <button type="button">إلغاء</button>
        </DialogFooter>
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
    expect(classes(el)).toContain("overscroll-contain");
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
});

describe("DialogContent close button layout (regression: PR #198 two-column grid bug)", () => {
  it("does not render a .dialog-close-anchor and does not pin any child to row-start-1", () => {
    const el = renderDialog();
    expect(el.querySelector(".dialog-close-anchor")).toBeNull();
    expect(document.querySelector(".dialog-close-anchor")).toBeNull();
    expect(el.innerHTML).not.toContain("dialog-close-anchor");
    expect(el.className).not.toContain("row-start-1");
    for (const child of Array.from(el.children)) {
      expect(child.className).not.toContain("row-start");
      expect(child.className).not.toContain("col-span-full");
    }
  });

  it("renders the close (X) as a direct absolutely positioned button, after the children and out of grid flow", () => {
    const el = renderDialog();
    const close = screen.getByRole("button", { name: "Close" });
    expect(close.parentElement).toBe(el);
    expect(el.lastElementChild).toBe(close);
    expect(close.tagName).toBe("BUTTON");
    expect(classes(close)).toContain("absolute");
    expect(classes(close)).toContain("right-4");
    expect(classes(close)).toContain("top-4");
    // Every direct child other than the close button is user content (header, body, footer).
    const content = Array.from(el.children).filter((c) => c !== close);
    expect(content).toHaveLength(3);
    expect(el.firstElementChild).not.toBe(close);
  });
});

describe("MandatoryMessagesGate", () => {
  it("hides the direct close button with [&>button]:hidden", () => {
    const src = readFileSync(resolve(__dirname, "../internal-messages/MandatoryMessagesGate.tsx"), "utf8");
    expect(src).toContain("[&>button]:hidden");
    expect(src).not.toContain("dialog-close-anchor");
  });
});
