import { describe, expect, it } from "vitest";
import { summarizeNight } from "./summary";

// A night from 6 PM to midnight Pacific (02:00-08:00 UTC), with one forecast row per hour.
const NIGHT = { score: 82, moon_percent: 10, dark_start: "2026-12-05T02:00:00Z", dark_end: "2026-12-05T08:00:00Z" };
const hours = (lows) =>
  lows.map((low, i) => ({ forecast_hour: `2026-12-05T0${2 + i}:00:00Z`, cloud_low: low, cloud_mid: 0, cloud_high: 0 }));

describe("summarizeNight", () => {
  it("says clear all night when every dark hour is clear", () => {
    expect(summarizeNight(NIGHT, hours([5, 5, 5, 5, 5, 5]))).toBe("Great night: clear all night, and the moon is only 10% lit.");
  });

  it("gives the clearest stretch of hours", () => {
    const text = summarizeNight(NIGHT, hours([90, 80, 10, 5, 0, 95]));
    expect(text).toBe("Great night: mostly clear from 8 PM to 11 PM, and the moon is only 10% lit.");
  });

  it("says cloudy when no hour is clear", () => {
    const text = summarizeNight({ ...NIGHT, score: 30 }, hours([90, 90, 80, 80, 100, 100]));
    expect(text).toBe("Poor night: cloudy most of the night, about 90% cloud cover, and the moon is only 10% lit.");
  });

  it("warns about a bright moon, and counts thin high clouds as half", () => {
    const highOnly = hours([0, 0, 0, 0, 0, 0]).map((h) => ({ ...h, cloud_high: 50 })); // 50% high = 25% blocked
    expect(summarizeNight({ ...NIGHT, moon_percent: 85 }, highOnly)).toBe("Great night: clear all night, but the moon is 85% lit.");
  });
});
