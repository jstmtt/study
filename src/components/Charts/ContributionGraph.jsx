import React from "react";
import { subDays, format } from "date-fns";

const ContributionGraph = ({ logs = [] }) => {
  const WEEKS = 15; // Set precisely to 15 to fit perfectly inside the half-width dashboard tile
  const DAYS = WEEKS * 7; // 105
  const today = new Date();

  const logMap = {};
  logs.forEach((log) => {
    const dateKey = log.session_date || log.date;
    if (!logMap[dateKey]) logMap[dateKey] = 0;
    logMap[dateKey] +=
      Number(log.duration_mins) || Number(log.durationMins) || 0;
  });

  // Create a strict 1D array representing 18 columns of 7 rows (Mon-Sun)
  const calendar = new Array(DAYS).fill({
    dateStr: "",
    duration: 0,
    intensityClass: "level-0",
  });

  // 0 = Monday, 6 = Sunday
  const todayRowIndex = today.getDay() === 0 ? 6 : today.getDay() - 1;
  const todayGridIndex = (WEEKS - 1) * 7 + todayRowIndex;

  for (let i = 0; i < DAYS; i++) {
    const targetIdx = todayGridIndex - i;
    if (targetIdx >= 0 && targetIdx < DAYS) {
      const d = subDays(today, i);
      const dateStr = format(d, "yyyy-MM-dd");
      const duration = logMap[dateStr] || 0;

      let intensityClass = "level-0";
      if (duration > 0 && duration <= 30) intensityClass = "level-1";
      else if (duration > 30 && duration <= 60) intensityClass = "level-2";
      else if (duration > 60 && duration <= 120) intensityClass = "level-3";
      else if (duration > 120) intensityClass = "level-4";

      calendar[targetIdx] = { dateStr, duration, intensityClass };
    }
  }

  return (
    <div className="contribution-container">
      <div className="contribution-wrapper">
        <div className="contribution-days-y">
          <span>Mon</span>
          <span>Tue</span>
          <span>Wed</span>
          <span>Thu</span>
          <span>Fri</span>
          <span>Sat</span>
          <span>Sun</span>
        </div>

        <div className="contribution-grid">
          {calendar.map((day, idx) => (
            <div
              key={idx}
              className={`contribution-cell ${day.intensityClass}`}
              title={day.dateStr ? `${day.dateStr}: ${day.duration} mins` : ""}
            ></div>
          ))}
        </div>
      </div>

      <div className="contribution-legend">
        <span>Less</span>
        <div className="contribution-cell legend-cell level-0"></div>
        <div className="contribution-cell legend-cell level-1"></div>
        <div className="contribution-cell legend-cell level-2"></div>
        <div className="contribution-cell legend-cell level-3"></div>
        <div className="contribution-cell legend-cell level-4"></div>
        <span>More</span>
      </div>

      <style>{`
        .contribution-container {
          display: flex;
          flex-direction: column;
          width: 100%;
          min-width: 0; /* Critical to prevent grid blowout */
        }
        .contribution-wrapper {
          display: flex;
          gap: 0.75rem; 
          width: 100%;
          overflow-x: auto;
          overflow-y: hidden;
          padding: 6px; /* give room for the hover scale */
          margin: -6px; /* offset padding */
          min-width: 0;
        }
        .contribution-days-y {
          display: grid;
          grid-template-rows: repeat(7, 30px);
          gap: 6px;
          font-size: 0.85rem;
          color: var(--text-muted);
          padding-right: 0.25rem;
          text-align: left; /* Reverted to left alignment */
        }
        .contribution-days-y span {
          display: flex;
          align-items: center;
          justify-content: flex-start; /* Reverted to left alignment */
        }
        .contribution-grid {
          display: grid;
          grid-template-rows: repeat(7, 30px);
          grid-template-columns: repeat(${WEEKS}, 30px);
          grid-auto-flow: column;
          gap: 6px;
          flex: 1;
        }
        .contribution-cell {
          width: 30px;
          height: 30px;
          border-radius: 6px;
      background-color: rgba(255, 255, 255, 0.04);
      transition: transform 0.1s ease;
        }
      .contribution-cell:not(.level-empty):not(.level-future):hover {
        transform: scale(1.3);
      cursor: pointer;
      box-shadow: 0 0 10px rgba(59, 130, 246, 0.4);
      z-index: 10;
      position: relative;
        }

      .legend-cell {
        width: 14px;
      height: 14px;
      border-radius: 4px;
        }
      .legend-cell:hover {
        transform: none !important;
      cursor: default !important;
      border: none !important;
        }

        .level-0 { background-color: rgba(255, 255, 255, 0.04); }
        .level-1 { background-color: rgba(88, 166, 255, 0.3); }
        .level-2 { background-color: rgba(88, 166, 255, 0.5); }
        .level-3 { background-color: rgba(88, 166, 255, 0.8); }
        .level-4 { background-color: rgba(88, 166, 255, 1); box-shadow: 0 0 10px rgba(88, 166, 255, 0.3); }

        .contribution-legend {
          align-self: flex-end; /* Align right */
          display: flex;
          align-items: center;
          gap: 6px;
          font-size: 0.75rem;
          color: var(--text-muted);
          background: var(--bg-panel);
          padding: 0.25rem 0.5rem;
          border-radius: 8px;
          margin-top: 0.5rem; /* Push down, sitting flush right */
        }
      `}</style>
    </div>
  );
};

export default ContributionGraph;
