import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { SAMPLE_SITES, renderPage } from "../test/helpers";
import SiteList from "./SiteList";

describe("SiteList (ranked results)", () => {
  it("shows each site's score, its Overall number with the drive penalty, and closed roads", () => {
    renderPage(<SiteList sites={SAMPLE_SITES} night="2026-12-05" selectedId={null} onSelect={() => {}} />);
    const rows = screen.getAllByRole("row").slice(1); // skip the header row
    expect(rows).toHaveLength(3);
    expect(within(rows[0]).getByText("85 Great")).toBeInTheDocument();
    expect(within(rows[0]).getByText(/Overall 80 \(−5 drive\)/)).toBeInTheDocument();
    expect(within(rows[1]).getByText("~24 min")).toBeInTheDocument(); // estimated drive time gets a "~"
    expect(within(rows[2]).getByText("Road usually closed now")).toBeInTheDocument();
  });

  it("selects a site when its row is clicked (so the map can highlight it)", async () => {
    const onSelect = vi.fn();
    renderPage(<SiteList sites={SAMPLE_SITES} night="2026-12-05" selectedId={null} onSelect={onSelect} />);
    await userEvent.click(screen.getByRole("button", { name: "Foggy Point" }));
    expect(onSelect).toHaveBeenCalledWith(2);
  });
});
