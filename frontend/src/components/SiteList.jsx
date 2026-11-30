import { useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import { formatDrive } from "../utils/distance";
import { roadSeason } from "../utils/roads";
import { scoreLevel } from "../utils/skyColors";
import FavoriteButton from "./FavoriteButton";

// The ranked results. Clicking a row selects that site on the map; selecting a marker highlights its row.
// linkState: where the search started, passed to the detail page so "Share this night" can save it.
export default function SiteList({ sites, night, selectedId, onSelect, linkState }) {
  const rowRefs = useRef({});

  // When a site is picked on the map, scroll its row into view.
  useEffect(() => {
    const row = rowRefs.current[selectedId];
    if (row) row.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [selectedId]);

  if (sites.length === 0) {
    return <p className="empty">No sites found within that drive time. Try a longer drive.</p>;
  }

  return (
    <div className="table-scroll">
      <table className="site-table">
        <thead>
          <tr>
            <th>#</th>
            <th>Site</th>
            <th>Score</th>
            <th>Drive</th>
            <th>Sky</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          {sites.map((site) => {
            const level = site.score != null ? scoreLevel(site.score) : null;
            const selected = site.id === selectedId;
            return (
              <tr
                key={site.id}
                ref={(el) => (rowRefs.current[site.id] = el)}
                className={selected ? "selected" : undefined}
                onClick={() => onSelect(site.id)}
              >
                <td>{site.rank}</td>
                <td>
                  <div className="site-name-row">
                    <FavoriteButton site={site} />
                    {/* A real button so keyboard users can select rows too (its click reaches the row) */}
                    <button type="button" className="row-select" aria-pressed={selected}>
                      {site.name}
                    </button>
                  </div>
                  <div className="site-region">
                    {site.region}, {site.state} · {roadSeason(site)}
                  </div>
                  {!site.road_open && <div className="road-closed">Road usually closed now</div>}
                </td>
                <td>
                  {level ? (
                    <>
                      <span className="score-pill" style={{ background: level.background, color: level.color }}>
                        {site.score} {level.label}
                      </span>
                      {/* Show the drive penalty so the order makes sense (stakeholder feedback) */}
                      <div className="overall">
                        Overall {Math.round(site.rank_score)}
                        {site.score > Math.round(site.rank_score) && ` (−${site.score - Math.round(site.rank_score)} drive)`}
                      </div>
                    </>
                  ) : (
                    <span className="score-pill none">No score</span>
                  )}
                </td>
                <td>{formatDrive(site)}</td>
                <td>Bortle {site.bortle}</td>
                <td>
                  <Link to={`/sites/${site.id}?night=${night}`} state={linkState} onClick={(e) => e.stopPropagation()}>
                    Details
                  </Link>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <p className="table-note">
        Sky = Bortle scale: how dark the sky is, from 1 (darkest) to 9 (city). Sites with roads that are usually
        closed this time of year are listed last.
      </p>
    </div>
  );
}
