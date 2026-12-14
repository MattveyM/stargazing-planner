import { describe, expect, it } from "vitest";
import { isRoadOpen, roadSeason } from "./roads";

describe("seasonal roads", () => {
  const sunrise = { open_from_month: 7, open_to_month: 9 };

  it("knows which months a seasonal road is usually open", () => {
    expect(isRoadOpen(sunrise, "2026-08-15")).toBe(true);
    expect(isRoadOpen(sunrise, "2026-11-28")).toBe(false);
    expect(isRoadOpen({ open_from_month: 11, open_to_month: 3 }, "2027-01-10")).toBe(true); // wraps past New Year
    expect(isRoadOpen({ open_from_month: null, open_to_month: null }, "2026-11-28")).toBe(true);
  });

  it("describes the road season in plain words", () => {
    expect(roadSeason(sunrise)).toBe("Road usually open Jul–Sep");
    expect(roadSeason({})).toBe("Road open all year");
  });
});
