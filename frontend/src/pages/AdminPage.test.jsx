import { screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { fakeAuth, renderPage } from "../test/helpers";
import AdminPage from "./AdminPage";

vi.mock("../api", () => ({
  fetchSites: vi.fn().mockResolvedValue([{ id: 1, name: "Clear Lake", region: "Cascades", state: "WA", bortle: 2, road_access: "Year-round" }]),
  createSite: vi.fn(),
  updateSite: vi.fn(),
  deleteSite: vi.fn(),
}));

describe("AdminPage", () => {
  it("tells normal users it's admins only (the server blocks them too)", () => {
    renderPage(<AdminPage />, { auth: fakeAuth({ user: { id: 1, email: "a@b.com", is_admin: false } }) });
    expect(screen.getByRole("alert")).toHaveTextContent("Admins only");
  });

  it("lists the sites for an admin", async () => {
    renderPage(<AdminPage />, { auth: fakeAuth({ user: { id: 1, email: "a@b.com", is_admin: true } }) });
    expect(await screen.findByText("Clear Lake")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "+ Add a site" })).toBeInTheDocument();
  });
});
