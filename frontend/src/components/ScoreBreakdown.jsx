import { scoreLevel } from "../utils/skyColors";
import { formatNight, formatTime } from "../utils/time";

// The four parts of the 0-100 score and how many points each is worth.
const PARTS = [
  { key: "cloud_score", label: "Clouds", max: 50 },
  { key: "moon_score", label: "Moonlight", max: 20 },
  { key: "darkness_score", label: "Hours of darkness", max: 15 },
  { key: "light_score", label: "Light pollution", max: 15 },
];

// Big score + "Why this score" bars + dark times. Used on the site detail page and shared trip page.
export default function ScoreBreakdown({ night }) {
  const level = scoreLevel(night.score);
  return (
    <>
      <div className="score-box">
        <p className="score-title">{formatNight(night.night, { weekday: "long", month: "long", day: "numeric" })}</p>
        <p className="score-big" style={{ color: level.color }}>
          {night.score}
          <span>/100</span>
        </p>
        <p className="score-label">{level.label} night for stargazing</p>
      </div>

      <div className="breakdown">
        <h3>Why this score</h3>
        {PARTS.map((part) => (
          <div key={part.key} className="part-row">
            <span className="part-label">{part.label}</span>
            <span className="part-bar">
              <span style={{ width: `${(100 * night[part.key]) / part.max}%` }} />
            </span>
            <span className="part-value">
              {night[part.key]} / {part.max}
            </span>
          </div>
        ))}
      </div>

      <ul className="facts">
        <li>
          <strong>Fully dark:</strong> {formatTime(night.dark_start)} – {formatTime(night.dark_end)} ({night.dark_hours}{" "}
          hrs)
        </li>
        <li>
          <strong>Moon:</strong> {night.moon_percent}% lit
        </li>
        <li>
          <strong>Clouds blocking the sky:</strong> {night.avg_cloud}% on average
        </li>
      </ul>
    </>
  );
}
