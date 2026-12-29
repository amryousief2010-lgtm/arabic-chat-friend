import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import HRSidebarGroupHub from "../HRSidebarGroupHub";

const authState = {
  role: "accountant" as string | null,
  roles: ["accountant"] as string[],
};

vi.mock("@/hooks/useAuth", () => ({
  useAuth: () => authState,
}));

vi.mock("@/components/layout/DashboardLayout", () => ({
  default: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));

describe("HRSidebarGroupHub", () => {
  it("shows only the tiles the accountant can already open", () => {
    authState.role = "accountant";
    authState.roles = ["accountant"];
    render(
      <MemoryRouter>
        <HRSidebarGroupHub groupId="staff-affairs" />
      </MemoryRouter>,
    );

    expect(screen.getByTestId("hr-group-tile-/hr/employees")).toBeInTheDocument();
    expect(screen.queryByTestId("hr-group-tile-/hr")).toBeNull();
    expect(screen.queryByTestId("hr-group-tile-/hr/work-locations")).toBeNull();
  });

  it("hides the users-and-permissions tile from the HR manager", () => {
    authState.role = "hr_manager";
    authState.roles = ["hr_manager"];
    render(
      <MemoryRouter>
        <HRSidebarGroupHub groupId="accounts-permissions" />
      </MemoryRouter>,
    );

    expect(screen.getByTestId("hr-group-tile-/modules/hr")).toBeInTheDocument();
    expect(screen.queryByTestId("hr-group-tile-/employees")).toBeNull();
  });
});
