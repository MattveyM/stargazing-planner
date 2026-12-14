import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { SAMPLE_SITES, fakeAuth, renderPage } from "../test/helpers";
import FavoriteButton from "./FavoriteButton";

const site = SAMPLE_SITES[0];

describe("FavoriteButton (saving a favorite)", () => {
  it("sends you to log in if you're not logged in", async () => {
    renderPage(<FavoriteButton site={site} />, { path: "/sites/1" });
    await userEvent.click(screen.getByRole("button", { name: "Save Clear Lake to favorites" }));
    expect(screen.getByTestId("path")).toHaveTextContent("/login");
  });

  it("saves the site when you're logged in, and shows a filled star once saved", async () => {
    const auth = fakeAuth({ user: { id: 1, email: "a@b.com", is_admin: false } });
    renderPage(<FavoriteButton site={site} />, { auth });
    await userEvent.click(screen.getByRole("button", { name: "Save Clear Lake to favorites" }));
    expect(auth.toggleFavorite).toHaveBeenCalledWith(1);

    // once the site is in the favorites list, the star is filled in
    renderPage(<FavoriteButton site={site} />, { auth: { ...auth, favoriteIds: new Set([1]) } });
    const saved = screen.getByRole("button", { name: "Remove Clear Lake from favorites" });
    expect(saved).toHaveAttribute("aria-pressed", "true");
    expect(saved).toHaveTextContent("★");
  });
});
