// Road info shown in the results and on the detail page (stakeholder feedback: is it safe/easy to get there?).

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

// "Road usually open Jul–Sep" for seasonal roads, "Road open all year" otherwise
export function roadSeason(site) {
  if (site.open_from_month && site.open_to_month) {
    return `Road usually open ${MONTHS[site.open_from_month - 1]}–${MONTHS[site.open_to_month - 1]}`;
  }
  return "Road open all year";
}

// Same rule as the back end (rankings.road_open), used for a night picked on the detail page
export function isRoadOpen(site, night) {
  if (!site.open_from_month || !site.open_to_month || !night) return true;
  const month = Number(night.slice(5, 7));
  const { open_from_month: from, open_to_month: to } = site;
  return from <= to ? month >= from && month <= to : month >= from || month <= to;
}
