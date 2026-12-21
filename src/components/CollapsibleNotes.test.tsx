import { describe, expect, it } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { CollapsibleNotes, notesNeedCollapse } from "./CollapsibleNotes";

const LINE = "[مرتجع - ١٤‏/١٢‏/٢٠٢٦ ١٢:٤٧:٢٢ م] مرتجع من زودكس (API: تم الارتجاع للراسل)";
const repeated = Array.from({ length: 33 }, () => LINE).join("\n");

describe("CollapsibleNotes", () => {
  it("short notes render as before, with no toggle", () => {
    render(<CollapsibleNotes text="العميل عايز التوصيل بعد العصر" testId="n" />);
    expect(screen.getByTestId("n")).toHaveTextContent("ملاحظات: العميل عايز التوصيل بعد العصر");
    expect(screen.queryByTestId("n-toggle")).toBeNull();
    expect(screen.getByTestId("n-text")).not.toHaveAttribute("data-collapsed");
  });
  it("33 repeated system lines start collapsed to 3 lines and expand / collapse on tap", () => {
    render(<CollapsibleNotes text={repeated} testId="n" />);
    const box = screen.getByTestId("n-text");
    expect(box).toHaveAttribute("data-collapsed", "1");
    expect(box.style.webkitLineClamp || box.style.getPropertyValue("-webkit-line-clamp")).toBe("3");
    fireEvent.click(screen.getByTestId("n-toggle"));
    expect(box).not.toHaveAttribute("data-collapsed");
    expect(screen.getByTestId("n-toggle")).toHaveTextContent("عرض أقل");
    fireEvent.click(screen.getByTestId("n-toggle"));
    expect(box).toHaveAttribute("data-collapsed", "1");
    expect(screen.getByTestId("n-toggle")).toHaveTextContent("عرض المزيد");
  });
  it("the toggle does not trigger the parent's click (cards are clickable)", () => {
    let clicks = 0;
    render(<div onClick={() => { clicks++; }}><CollapsibleNotes text={repeated} testId="n" /></div>);
    fireEvent.click(screen.getByTestId("n-toggle"));
    expect(clicks).toBe(0);
  });
  it("threshold: >3 lines or >140 chars", () => {
    expect(notesNeedCollapse("a\nb\nc")).toBe(false);
    expect(notesNeedCollapse("a\nb\nc\nd")).toBe(true);
    expect(notesNeedCollapse("x".repeat(140))).toBe(false);
    expect(notesNeedCollapse("x".repeat(141))).toBe(true);
    expect(notesNeedCollapse("  ")).toBe(false);
    expect(notesNeedCollapse(null)).toBe(false);
  });
  it("renders nothing for empty notes", () => { const { container } = render(<CollapsibleNotes text="" />); expect(container).toBeEmptyDOMElement(); });
});
