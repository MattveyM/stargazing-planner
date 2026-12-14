import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import * as api from "../api";
import { SAMPLE_SITES, renderPage } from "../test/helpers";
import SearchPage from "./SearchPage";

// Pretend back end, and a simple stand-in for the Leaflet map (real maps don't run in a test browser).
vi.mock("../api", () => ({
  fetchSites: vi.fn(),
  geocodePlace: vi.fn(),
  fetchRankings: vi.fn(),
  fetchRankingCalendar: vi.fn(),
}));
vi.mock("./MapView", () => ({ default: ({ sites }) => <div data-testid="map">{sites.length} markers</div> }));

const NIGHTS = ["2026-12-05", "2026-12-06", "2026-12-07", "2026-12-08", "2026-12-09", "2026-12-10", "2026-12-11"];

describe("SearchPage (searching)", () => {
  it("finds, ranks, and lets you re-sort sites for a typed city", async () => {
    api.fetchSites.mockResolvedValue(SAMPLE_SITES);
    api.geocodePlace.mockResolvedValue({ label: "Bothell, Washington", latitude: 47.76, longitude: -122.21 });
    api.fetchRankings.mockResolvedValue({ night: NIGHTS[0], max_drive_minutes: 120, drive_source: "openrouteservice", results: SAMPLE_SITES });
    api.fetchRankingCalendar.mockResolvedValue(
      NIGHTS.map((night, i) => ({ night, sites_in_range: 3, best_site_id: 1, best_site_name: "Clear Lake", best_score: 60 + i })),
    );

    renderPage(<SearchPage />);
    await userEvent.type(screen.getByLabelText("Starting location"), "Bothell");
    await userEvent.click(screen.getByRole("button", { name: "Find stargazing spots" }));

    expect(await screen.findByText(/3 sites within 2 hr of Bothell/)).toBeInTheDocument();
    expect(api.fetchRankings).toHaveBeenCalledWith({ latitude: 47.76, longitude: -122.21, maxDrive: 120, night: null });
    expect(screen.getAllByRole("button", { pressed: false }).filter((b) => b.className.includes("calendar-day"))).toHaveLength(6);
    expect(screen.getByTestId("map")).toHaveTextContent("3 markers");

    const names = () => screen.getAllByRole("row").slice(1).map((row) => row.querySelector(".row-select").textContent);
    expect(names()).toEqual(["Clear Lake", "Foggy Point", "Snowy Pass"]); // server order: best overall
    await userEvent.selectOptions(screen.getByLabelText("Sort by"), "drive");
    expect(names()).toEqual(["Foggy Point", "Clear Lake", "Snowy Pass"]); // shortest drive first
  });

  it("shows a helpful message when the city can't be found", async () => {
    api.fetchSites.mockResolvedValue(SAMPLE_SITES);
    api.geocodePlace.mockResolvedValue(null);
    renderPage(<SearchPage />);
    await userEvent.type(screen.getByLabelText("Starting location"), "Nowhereville");
    await userEvent.click(screen.getByRole("button", { name: "Find stargazing spots" }));
    expect(await screen.findByRole("alert")).toHaveTextContent('Couldn\'t find "Nowhereville"');
  });
});
