import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import VoiceAssistantFab from "@/components/aiAssistant/VoiceAssistantFab";
import VoiceAssistantPanel from "@/components/aiAssistant/VoiceAssistantPanel";

const auth = vi.hoisted(() => ({ user: { id: "gm-1" } as { id: string } | null, roles: ["general_manager"] as string[] }));

vi.mock("@/hooks/useAuth", () => ({ useAuth: () => auth }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { functions: { invoke: vi.fn() } } }));
vi.mock("@/hooks/useCompactFloating", () => ({ useCompactFloating: () => false }));

describe("VoiceAssistantFab", () => {
  beforeEach(() => {
    localStorage.clear();
    auth.user = { id: "gm-1" };
    auth.roles = ["general_manager"];
  });

  it("hides for roles outside GM / executive / sales manager", () => {
    auth.roles = ["financial_manager"];
    render(<MemoryRouter><VoiceAssistantFab /></MemoryRouter>);
    expect(screen.queryByTestId("voice-fab")).toBeNull();
    expect(screen.queryByTestId("voice-fab-tab")).toBeNull();
  });

  it("shows the floating mic for the sales manager, opens the panel, and can be hidden then shown again", () => {
    auth.roles = ["sales_manager"];
    render(<MemoryRouter><VoiceAssistantFab /></MemoryRouter>);
    expect(screen.getByTestId("voice-fab")).toBeInTheDocument();
    fireEvent.click(screen.getByTestId("voice-fab"));
    expect(screen.getByTestId("voice-fab-panel")).toBeInTheDocument();
    expect(screen.getByTestId("voice-fab-mic")).toBeInTheDocument();
    fireEvent.click(screen.getByTestId("voice-fab-hide"));
    expect(screen.queryByTestId("voice-fab-panel")).toBeNull();
    expect(screen.getByTestId("voice-fab-tab")).toBeInTheDocument();
    fireEvent.click(screen.getByTestId("voice-fab-tab"));
    expect(screen.getByTestId("voice-fab-panel")).toBeInTheDocument();
  });
});

describe("VoiceAssistantPanel", () => {
  it("keeps the page mic and title so /ai-operations-assistant is unchanged", () => {
    render(<MemoryRouter><VoiceAssistantPanel /></MemoryRouter>);
    expect(screen.getByTestId("voice-mic")).toBeInTheDocument();
    expect(screen.getByText("مساعد نعام الصوتي")).toBeInTheDocument();
    expect(screen.getByTestId("voice-turns")).toBeInTheDocument();
  });
});

describe("VoiceAssistantFab resizing", () => {
  const originalWidth = window.innerWidth;
  const originalHeight = window.innerHeight;
  const setViewport = (width: number, height: number) => {
    Object.defineProperty(window, "innerWidth", { configurable: true, writable: true, value: width });
    Object.defineProperty(window, "innerHeight", { configurable: true, writable: true, value: height });
    fireEvent(window, new Event("resize"));
  };
  const mount = () => {
    const view = render(<MemoryRouter><VoiceAssistantFab /></MemoryRouter>);
    fireEvent.click(screen.getByTestId("voice-fab"));
    return view;
  };
  const panel = () => screen.getByTestId("voice-fab-panel");
  const root = () => screen.getByTestId("voice-fab-root");
  const enlarge = () => fireEvent.click(screen.getByRole("button", { name: "تكبير" }));
  const shrink = () => fireEvent.click(screen.getByRole("button", { name: "تصغير" }));
  const px = (value: string) => parseFloat(value);

  beforeEach(() => {
    localStorage.clear();
    auth.user = { id: "gm-1" };
    auth.roles = ["general_manager"];
    setViewport(1440, 900);
  });
  afterEach(() => {
    cleanup();
    setViewport(originalWidth, originalHeight);
    localStorage.clear();
    vi.restoreAllMocks();
  });

  it("starts at the original medium size and steps through four sizes within bounds", () => {
    mount();
    expect(root()).toHaveAttribute("dir", "rtl");
    expect(panel()).toHaveAttribute("data-size", "medium");
    expect(root()).toHaveClass("md:w-[377px]");
    expect(root().style.width).toBe("");

    shrink();
    expect(panel()).toHaveAttribute("data-size", "small");
    const smallWidth = px(root().style.width);
    const smallHeight = px(panel().style.height);
    expect(smallWidth).toBeLessThan(377);
    shrink();
    expect(panel()).toHaveAttribute("data-size", "small");
    expect(screen.getByRole("button", { name: "تصغير" })).toHaveAttribute("aria-disabled", "true");

    enlarge();
    expect(panel()).toHaveAttribute("data-size", "medium");
    expect(root()).toHaveClass("md:w-[377px]");
    expect(panel().style.height).toBe("");

    enlarge();
    expect(panel()).toHaveAttribute("data-size", "large");
    const largeWidth = px(root().style.width);
    const largeHeight = px(panel().style.height);
    expect(largeWidth).toBeGreaterThan(377);
    expect(largeHeight).toBeGreaterThan(smallHeight);

    enlarge();
    expect(panel()).toHaveAttribute("data-size", "fullscreen");
    expect(px(root().style.width)).toBeGreaterThan(largeWidth);
    expect(px(panel().style.height)).toBeGreaterThan(largeHeight);
    expect(px(root().style.width) + 24).toBe(1440);
    expect(px(panel().style.height) + 24).toBe(900);

    enlarge();
    expect(panel()).toHaveAttribute("data-size", "fullscreen");
    expect(screen.getByRole("button", { name: "تكبير" })).toHaveAttribute("aria-disabled", "true");

    shrink();
    expect(panel()).toHaveAttribute("data-size", "large");
  });

  it("persists the selected size across closing and remounting", () => {
    const first = mount();
    enlarge();
    expect(JSON.parse(localStorage.getItem("naam-voice-assistant-window-size")!)).toEqual({ kind: "preset", level: 2 });
    fireEvent.click(screen.getByTestId("voice-fab-close"));
    fireEvent.click(screen.getByTestId("voice-fab"));
    expect(panel()).toHaveAttribute("data-size", "large");

    first.unmount();
    mount();
    expect(panel()).toHaveAttribute("data-size", "large");
    expect(root().style.width).toBe("640px");
  });

  it("falls back to the original size for invalid stored data and works if storage is unavailable", () => {
    localStorage.setItem("naam-voice-assistant-window-size", "{invalid");
    const view = mount();
    expect(panel()).toHaveAttribute("data-size", "medium");
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => { throw new Error("unavailable"); });
    enlarge();
    expect(panel()).toHaveAttribute("data-size", "large");
    view.unmount();
  });

  it("resizes freely on desktop by dragging, clamps to limits, and persists", () => {
    const view = mount();
    vi.spyOn(panel(), "getBoundingClientRect").mockReturnValue({ width: 377, height: 400 } as DOMRect);
    const handle = screen.getByTestId("voice-fab-resize-handle");

    fireEvent.mouseDown(handle, { button: 0, clientX: 460, clientY: 470 });
    fireEvent.mouseMove(window, { clientX: 560, clientY: 370 });
    expect(panel()).toHaveAttribute("data-size", "custom");
    expect(root().style.width).toBe("477px");
    expect(panel().style.height).toBe("500px");

    fireEvent.mouseMove(window, { clientX: 5000, clientY: -5000 });
    expect(root().style.width).toBe(`${1440 - 85 - 12}px`);
    expect(panel().style.height).toBe(`${900 - 24 - 12}px`);

    fireEvent.mouseMove(window, { clientX: -5000, clientY: 5000 });
    expect(root().style.width).toBe("320px");
    expect(panel().style.height).toBe("240px");

    fireEvent.mouseMove(window, { clientX: 560, clientY: 370 });
    fireEvent.mouseUp(window);
    fireEvent.mouseMove(window, { clientX: 700, clientY: 200 });
    expect(root().style.width).toBe("477px");

    view.unmount();
    mount();
    expect(root().style.width).toBe("477px");
    expect(panel().style.height).toBe("500px");

    setViewport(800, 450);
    expect(px(root().style.width)).toBeLessThanOrEqual(800 - 85 - 12);
    expect(px(panel().style.height)).toBeLessThanOrEqual(450 - 24 - 12);
  });

  it("changes only height on mobile", () => {
    setViewport(390, 844);
    mount();
    expect(screen.queryByTestId("voice-fab-resize-handle")).toBeNull();
    const classes = root().className;

    enlarge();
    const large = px(panel().style.height);
    enlarge();
    const full = px(panel().style.height);
    expect(full).toBeGreaterThan(large);
    expect(full).toBeLessThanOrEqual(844);
    expect(root().style.width).toBe("");
    expect(root().className).toBe(classes);

    shrink();
    shrink();
    shrink();
    expect(panel()).toHaveAttribute("data-size", "small");
    expect(px(panel().style.height)).toBeLessThan(large);
    expect(root().style.width).toBe("");
    expect(root()).toHaveClass("inset-x-3");
  });

  it("supports Ctrl+ArrowUp and Ctrl+ArrowDown only inside the window", () => {
    mount();
    fireEvent.keyDown(panel(), { key: "ArrowUp", ctrlKey: true });
    expect(panel()).toHaveAttribute("data-size", "large");
    fireEvent.keyDown(screen.getByPlaceholderText("أو اكتب سؤالك…"), { key: "ArrowDown", ctrlKey: true });
    expect(panel()).toHaveAttribute("data-size", "medium");

    fireEvent.keyDown(panel(), { key: "ArrowUp" });
    expect(panel()).toHaveAttribute("data-size", "medium");
    fireEvent.keyDown(document.body, { key: "ArrowUp", ctrlKey: true });
    expect(panel()).toHaveAttribute("data-size", "medium");
  });
});
