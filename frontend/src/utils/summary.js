import { scoreLevel } from "./skyColors";
import { formatHour as hourText } from "./time";

// "12 AM" reads oddly in a sentence, so say "midnight"
const formatHour = (iso) => (hourText(iso) === "12 AM" ? "midnight" : hourText(iso));

// One plain-English sentence about a night (Stakeholder Review #2: casual users want
// "is it worth going?" without reading the chart). Example:
// "Great night: mostly clear from 9 PM to 2 AM, and the moon is only 12% lit."

const CLEAR = 30; // an hour counts as clear when less than 30% of the sky is blocked

// Same rule as the back end's scoring: thin high clouds block about half as much.
export function blockedPercent(hour) {
  if (hour.cloud_low == null && hour.cloud_mid == null && hour.cloud_high == null) return hour.cloud_total ?? 0;
  return Math.max(hour.cloud_low ?? 0, hour.cloud_mid ?? 0, 0.5 * (hour.cloud_high ?? 0));
}

function moonPhrase(percent) {
  if (percent == null) return "";
  if (percent <= 2) return ", and there's almost no moonlight";
  if (percent < 25) return `, and the moon is only ${percent}% lit`;
  if (percent >= 60) return `, but the moon is ${percent}% lit`;
  return `, and the moon is ${percent}% lit`;
}

// night: one item from /api/sites/{id}/nights. hours: the hourly forecast from /api/sites/{id}/forecast.
export function summarizeNight(night, hours) {
  if (!night?.dark_start || !night?.dark_end) return null;
  const start = new Date(night.dark_start).getTime();
  const end = new Date(night.dark_end).getTime();
  const dark = hours
    .filter((h) => {
      const t = new Date(h.forecast_hour).getTime();
      return t >= start - 30 * 60 * 1000 && t < end;
    })
    .sort((a, b) => new Date(a.forecast_hour) - new Date(b.forecast_hour));
  if (dark.length === 0) return null;

  // Find the longest run of clear hours in a row.
  let best = { from: -1, length: 0 };
  let runStart = -1;
  dark.forEach((hour, i) => {
    if (blockedPercent(hour) < CLEAR) {
      if (runStart === -1) runStart = i;
      if (i - runStart + 1 > best.length) best = { from: runStart, length: i - runStart + 1 };
    } else {
      runStart = -1;
    }
  });

  const label = scoreLevel(night.score).label;
  const moon = moonPhrase(night.moon_percent);
  if (best.length === dark.length) {
    return `${label} night: clear all night${moon}.`;
  }
  if (best.length >= 2) {
    const from = formatHour(dark[best.from].forecast_hour);
    const lastHour = new Date(dark[best.from + best.length - 1].forecast_hour).getTime() + 60 * 60 * 1000;
    const to = formatHour(new Date(lastHour).toISOString());
    return `${label} night: mostly clear from ${from} to ${to}${moon}.`;
  }
  const average = Math.round(dark.reduce((sum, h) => sum + blockedPercent(h), 0) / dark.length);
  if (best.length === 1) return `${label} night: only short clear breaks, about ${average}% cloud cover overall${moon}.`;
  return `${label} night: cloudy most of the night, about ${average}% cloud cover${moon}.`;
}
