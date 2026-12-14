import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter, Routes, Route, useLocation } from "react-router-dom";

const signOut = vi.fn(async () => {});
let authState: { user: unknown; role: string | null; roles: string[]; loading: boolean };

vi.mock("@/hooks/useAuth", () => ({
  useAuth: () => ({ ...authState, signOut }),
}));
vi.mock("@/lib/mustChangePassword", () => ({ mustChangePassword: () => false }));
vi.mock("@/components/ForcePasswordChange", () => ({ default: () => null }));
vi.mock("@/components/layout/PageTransition", () => ({ default: ({ children }: { children: React.ReactNode }) => <>{children}</> }));
vi.mock("@/pages/Index", () => ({ default: () => <div data-testid="dashboard">dashboard</div> }));

import RoleLanding from "@/components/RoleLanding";
import { COURIER_SESSION_MESSAGE } from "@/components/CourierSessionNotice";

const Where = () => <div data-testid="where">{useLocation().pathname}</div>;

const renderLanding = () =>
  render(
    <MemoryRouter initialEntries={["/"]}>
      <Routes>
        <Route path="/" element={<RoleLanding />} />
        <Route path="/go/*" element={<div data-testid="cocgo">cocgo</div>} />
        <Route path="/auth" element={<Where />} />
      </Routes>
    </MemoryRouter>,
  );

describe("courier session in the main app", () => {
  beforeEach(() => {
    signOut.mockClear();
    sessionStorage.clear();
  });

  it("shows the notice instead of redirecting to /go", () => {
    authState = { user: { id: "u" }, role: "cocgo_courier", roles: ["cocgo_courier"], loading: false };
    renderLanding();
    expect(screen.getByTestId("courier-session-notice")).toBeTruthy();
    expect(screen.getByText(COURIER_SESSION_MESSAGE)).toBeTruthy();
    expect(screen.queryByTestId("cocgo")).toBeNull();
    expect(screen.queryByTestId("dashboard")).toBeNull();
  });

  it("notice message is exactly the agreed text", () => {
    expect(COURIER_SESSION_MESSAGE).toBe("الحساب ده حساب مندوب — افتح cocgo أو سجّل خروج");
  });

  it("sign-out button clears the main session and goes to /auth", async () => {
    authState = { user: { id: "u" }, role: "cocgo_courier", roles: ["cocgo_courier"], loading: false };
    renderLanding();
    fireEvent.click(screen.getByText("تسجيل خروج"));
    await waitFor(() => expect(signOut).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(screen.getByTestId("where").textContent).toBe("/auth"));
  });

  it("browser tab offers an «افتح cocgo» link; the installed main window does not", () => {
    authState = { user: { id: "u" }, role: "cocgo_courier", roles: ["cocgo_courier"], loading: false };
    const { unmount } = renderLanding();
    expect(screen.getByText("افتح cocgo").getAttribute("href")).toBe("/go");
    unmount();

    sessionStorage.setItem("coc-main-app-window", "1");
    const spy = vi.spyOn(window, "matchMedia").mockImplementation(
      (q: string) => ({ matches: q.includes("standalone") }) as MediaQueryList,
    );
    renderLanding();
    expect(screen.queryByText("افتح cocgo")).toBeNull();
    expect(screen.getByText("تسجيل خروج")).toBeTruthy();
    spy.mockRestore();
  });

  it("a manager still gets the dashboard, a courier+manager is not treated as courier-only", async () => {
    authState = { user: { id: "u" }, role: "general_manager", roles: ["general_manager"], loading: false };
    const { unmount } = renderLanding();
    expect(await screen.findByTestId("dashboard")).toBeTruthy();
    unmount();
    authState = { user: { id: "u" }, role: "general_manager", roles: ["cocgo_courier", "general_manager"], loading: false };
    renderLanding();
    expect(await screen.findByTestId("dashboard")).toBeTruthy();
    expect(screen.queryByTestId("courier-session-notice")).toBeNull();
  });
});
