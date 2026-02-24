import React, { useMemo, memo, useState, useRef, useCallback } from "react";
import {
  ComposedChart,
  Line,
  Area,
  Brush,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
  ReferenceLine,
  AreaChart,
} from "recharts";

export default memo(function ChartArea({
  view,
  setView,
  timeframe,
  setTimeframe,
  yearsWithData,
  yearsArray,
  allYearFinals,
  hoveredMonthStats,
  setHoveredMonthStats,
  showSp500,
  setShowSp500,
  showNasdaq,
  setShowNasdaq,
  showProjection,
  setShowProjection,
  showDrawdown,
  setShowDrawdown,
  themeColors,
  semanticColors,
  chartDataWithBenchmarks,
  loading,
  displayedChartData,
  onScrub,
  metric,
  privacyMode,
  effectiveStart,
  areaColor,
  OVERLAY_COLORS,
  TIMEFRAMES,
  hiddenYears,
  highlightedYear,
  setHighlightedYear,
  formatDatePretty,
  fmt,
  scaleType,
}) {
  const [isBrushing, setIsBrushing] = useState(false);
  const brushTimeout = useRef(null);

  const handleBrushChange = useCallback(() => {
    setIsBrushing(true);
    if (brushTimeout.current) clearTimeout(brushTimeout.current);
    brushTimeout.current = setTimeout(() => setIsBrushing(false), 200);
  }, []);

  // Process data based on metric: profit (difference from first), percent (% growth)
  const processedData = useMemo(() => {
    if (!chartDataWithBenchmarks?.length) return [];

    // Get the baseline (first value in the entire dataset)
    const firstValue = chartDataWithBenchmarks[0]?.originalBalance ?? effectiveStart;
    let runningMaxVal = firstValue;

    const baseData = chartDataWithBenchmarks.map((point) => {
      let rawPrincipal = point.originalPrincipal || firstValue;
      let rawGrowth = point.originalBalance - rawPrincipal;
      let actualValue = point.originalBalance;

      if (actualValue > runningMaxVal) {
        runningMaxVal = actualValue;
      }

      let processedValue = actualValue;
      let drawdownTop = runningMaxVal;
      let drawdownBottom = actualValue;

      let principalValue = rawPrincipal;
      let marketValue = rawGrowth;

      if (metric === "profit") {
        // Profit: difference from first entry
        principalValue = rawPrincipal - firstValue;
        processedValue = actualValue - firstValue;
        drawdownTop = runningMaxVal - firstValue;
        drawdownBottom = actualValue - firstValue;
      } else if (metric === "percent") {
        // Percent: % growth from first entry
        principalValue = firstValue > 0 ? ((rawPrincipal - firstValue) / firstValue) * 100 : 0;
        marketValue = firstValue > 0 ? (rawGrowth / firstValue) * 100 : 0;
        processedValue = firstValue > 0 ? ((actualValue - firstValue) / firstValue) * 100 : 0;
        drawdownTop = firstValue > 0 ? ((runningMaxVal - firstValue) / firstValue) * 100 : 0;
        drawdownBottom = processedValue;
      }

      const drawdownBand = showDrawdown && drawdownTop > drawdownBottom ? [drawdownBottom, drawdownTop] : null;

      if (scaleType === "log") {
        if (processedValue <= 0) processedValue = 0.01;
        if (principalValue <= 0) principalValue = 0.01;
        if (marketValue <= 0) marketValue = 0.01;
      }

      return {
        ...point,
        value: processedValue,
        principalValue,
        marketValue,
        drawdownBand
      };
    });

    // --- FUTURE TRAJECTORY FAN INJECTION ---
    if (showProjection && (view === "overall" || view === "100x" || view === "overlay")) {
      const projectedData = [...baseData];
      const lastPoint = baseData[baseData.length - 1];
      const firstPoint = baseData[0];
      const valLast = lastPoint.originalBalance;

      const getPtYearsAgo = (yrs) => {
        const d = new Date(lastPoint.date + "T00:00:00");
        d.setFullYear(d.getFullYear() - yrs);
        const tgt = d.toISOString().slice(0, 10);
        let match = firstPoint;
        for (let i = baseData.length - 1; i >= 0; i--) {
          if (baseData[i].date <= tgt) {
            match = baseData[i];
            break;
          }
        }
        return match;
      };

      const pt1y = getPtYearsAgo(1);
      const pt3y = getPtYearsAgo(3);

      const calcMonthlyRate = (startPt) => {
        if (!startPt || valLast <= 0 || startPt.originalBalance <= 0) return 1;
        const days = (new Date(lastPoint.date) - new Date(startPt.date)) / (1000 * 60 * 60 * 24);
        if (days <= 0) return 1;
        const dailyRate = Math.pow(valLast / startPt.originalBalance, 1 / days);
        return Math.pow(dailyRate, 30.4375);
      };

      const rate1y = calcMonthlyRate(pt1y);
      const rate3y = calcMonthlyRate(pt3y);
      const rateAll = calcMonthlyRate(firstPoint);

      let cur1y = valLast;
      let cur3y = valLast;
      let curAll = valLast;

      let seed1y = lastPoint.value;
      let seed3y = lastPoint.value;
      let seedAll = lastPoint.value;

      projectedData.push({
        date: lastPoint.date,
        label: formatDatePretty(lastPoint.date),
        isProjection: true,
        proj1y: seed1y,
        proj3y: seed3y,
        projAll: seedAll,
        projectionBounds: [Math.min(seed1y, seed3y, seedAll), Math.max(seed1y, seed3y, seedAll)]
      });

      const lastDate = new Date(lastPoint.date + "T00:00:00");
      for (let i = 1; i <= 120; i++) {
        lastDate.setMonth(lastDate.getMonth() + 1);
        const newDateStr = lastDate.toISOString().slice(0, 10);

        cur1y *= rate1y;
        cur3y *= rate3y;
        curAll *= rateAll;

        let p1y = cur1y;
        let p3y = cur3y;
        let pAll = curAll;

        if (metric === "profit") {
          p1y -= firstValue;
          p3y -= firstValue;
          pAll -= firstValue;
        } else if (metric === "percent") {
          p1y = firstValue > 0 ? ((cur1y - firstValue) / firstValue) * 100 : 0;
          p3y = firstValue > 0 ? ((cur3y - firstValue) / firstValue) * 100 : 0;
          pAll = firstValue > 0 ? ((curAll - firstValue) / firstValue) * 100 : 0;
        }

        if (scaleType === "log") {
          if (p1y <= 0) p1y = 0.01;
          if (p3y <= 0) p3y = 0.01;
          if (pAll <= 0) pAll = 0.01;
        }

        projectedData.push({
          date: newDateStr,
          label: formatDatePretty(newDateStr),
          isProjection: true,
          value: null,
          principalValue: null,
          marketValue: null,
          proj1y: p1y,
          proj3y: p3y,
          projAll: pAll,
          projectionBounds: [Math.min(p1y, p3y, pAll), Math.max(p1y, p3y, pAll)]
        });
      }
      return projectedData;
    }

    return baseData;
  }, [chartDataWithBenchmarks, metric, effectiveStart, scaleType, showDrawdown, showProjection, view]);

  // Filter data for the selected year view
  const filteredChartData = useMemo(() => {
    if (view === "overlay" || view === "overall" || view === "100x") {
      return processedData;
    }

    // Year view: filter to only that year's dates, but keep projections if they exist
    const yearData = processedData.filter((point) => {
      if (point.isProjection) return true;
      const pointYear = point.date?.slice(0, 4);
      return pointYear === view;
    });

    const baseFiltered = view === "overlay" || view === "overall" || view === "100x" ? processedData : yearData;

    if (!baseFiltered || baseFiltered.length <= 400) return baseFiltered;

    const maxPoints = 400;
    const step = (baseFiltered.length - 1) / (maxPoints - 1);
    const decimated = [];

    for (let i = 0; i < maxPoints; i++) {
      const idx = Math.min(Math.round(i * step), baseFiltered.length - 1);
      decimated.push(baseFiltered[idx]);
    }

    if (decimated[decimated.length - 1] !== baseFiltered[baseFiltered.length - 1]) {
      decimated[decimated.length - 1] = baseFiltered[baseFiltered.length - 1];
    }

    return decimated;
  }, [processedData, view]);

  const isChartAnimated = !isBrushing;

  const allowedTickIndices = useMemo(() => {
    const indices = new Set();
    if (!filteredChartData || filteredChartData.length === 0) return indices;

    const totalPoints = filteredChartData.length;
    // Allow up to ~24 labels to comfortably fit an 800px chart without overlapping
    const minDistance = Math.max(1, Math.floor(totalPoints / 24));

    let lastAddedIndex = -minDistance;
    const isOverallOrForecast = showProjection || (timeframe === "all" && ["overall", "100x"].includes(view));

    for (let i = 0; i < totalPoints; i++) {
      const pt = filteredChartData[i];
      const prevPt = i > 0 ? filteredChartData[i - 1] : null;

      const year = pt.date?.slice(0, 4);
      const prevYear = prevPt?.date?.slice(0, 4);

      let shouldAdd = false;

      if (isOverallOrForecast) {
        if (year !== prevYear) {
          shouldAdd = true;
        }
      } else {
        let skipMod = 30;
        if (timeframe === "3m") skipMod = 15;
        if (timeframe === "1m") skipMod = 5;

        if (i === 0 || i === totalPoints - 1 || i % skipMod === 0) {
          shouldAdd = true;
        }
      }

      if (shouldAdd) {
        if (i - lastAddedIndex >= minDistance) {
          indices.add(i);
          lastAddedIndex = i;
        }
      }
    }

    if (!isOverallOrForecast && totalPoints > 0) {
      if ((totalPoints - 1) - lastAddedIndex >= minDistance / 2) {
        indices.add(totalPoints - 1);
      }
    }

    return indices;
  }, [filteredChartData, showProjection, timeframe, view]);

  const CustomLegend = ({ payload }) => {
    return (
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          gap: 8,
          justifyContent: "center",
          padding: "10px 0 0",
          fontSize: 11,
          fontFamily: "'Inter', sans-serif",
        }}
      >
        <div
          onClick={() => setHiddenYears && setHiddenYears(new Set())}
          style={{
            display: "flex",
            alignItems: "center",
            padding: "4px 8px",
            borderRadius: 4,
            cursor: "pointer",
            background: hiddenYears.size > 0 ? "rgba(255,255,255,0.08)" : "transparent",
            border: hiddenYears.size > 0 ? "1px solid rgba(255,255,255,0.2)" : "1px solid transparent",
            color: hiddenYears.size > 0 ? "#fff" : "#888",
            transition: "all 0.2s",
            fontWeight: hiddenYears.size > 0 ? 600 : 400,
          }}
        >
          All
        </div>
        {(payload || []).map((entry) => {
          const isHidden = hiddenYears.has(entry.value);
          return (
            <div
              key={entry.value}
              onClick={() => {
                let newHidden = new Set(hiddenYears);
                if (hiddenYears.size === 0) {
                  // Solo mode: User clicked a year when all were visible, hide everything EXCEPT clicked year
                  payload.forEach(p => {
                    if (p.value !== entry.value) newHidden.add(p.value);
                  });
                } else {
                  // Toggle state for the specific year clicked
                  if (isHidden) {
                    newHidden.delete(entry.value);
                  } else {
                    newHidden.add(entry.value);
                  }
                }
                setHiddenYears && setHiddenYears(newHidden);
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.background = 'rgba(255,255,255,0.08)';
                e.currentTarget.style.border = `1px solid ${entry.color}`;
                document.querySelectorAll('.overlay-line').forEach(el => el.classList.add('dimmed-line'));
                document.querySelectorAll(`.line-${entry.value}`).forEach(el => el.classList.add('highlighted-line'));
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.background = 'transparent';
                e.currentTarget.style.border = '1px solid transparent';
                document.querySelectorAll('.overlay-line').forEach(el => {
                  el.classList.remove('dimmed-line');
                  el.classList.remove('highlighted-line');
                });
              }}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 6,
                cursor: "pointer",
                opacity: isHidden ? 0.3 : 1,
                padding: "4px 8px",
                borderRadius: 4,
                background: "transparent",
                transition: "all 0.2s",
                border: "1px solid transparent",
              }}
            >
              <div
                style={{
                  width: 8,
                  height: 8,
                  borderRadius: "50%",
                  background: entry.color,
                }}
              />
              <span
                style={{
                  color: "#fff",
                  fontWeight: 400,
                  transition: "color 0.2s",
                }}
              >
                {entry.value}
              </span>
            </div>
          );
        })}
      </div>
    );
  };

  const CustomTooltip = ({ active, payload, label }) => {
    if (!active || !payload?.length) return null;

    if (view === "overlay") {
      const validPayload = payload.filter(
        (p) => p.value != null && !hiddenYears.has(p.name)
      );
      if (!validPayload.length) return null;

      return (
        <div className="glass-tooltip">
          <div
            style={{
              color: "#888",
              fontSize: 11,
              marginBottom: 8,
              fontFamily: "'Inter', sans-serif",
            }}
          >
            Day {label} Comparison
          </div>
          {validPayload
            .sort((a, b) => b.value - a.value)
            .map((p) => (
              <div
                key={p.name}
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  fontSize: 12,
                  marginBottom: 4,
                  fontFamily: "'JetBrains Mono', monospace",
                }}
              >
                <span style={{ color: p.color, marginRight: 12 }}>
                  {p.name}:
                </span>
                <span style={{ color: "#e8e8e8", fontWeight: 600 }}>
                  {metric === "percent" && "+"}
                  {fmt(p.value)}
                  {metric === "percent" ? "%" : metric === "profit" ? "$" : ""}
                </span>
              </div>
            ))}
        </div>
      );
    }

    const d = payload[0]?.payload;
    if (!d) return null;

    if (d.isBaseline) {
      return (
        <div className="glass-tooltip">
          <div
            style={{
              color: "#aaa",
              fontSize: 11,
              fontStyle: "italic",
              marginBottom: 5,
              fontFamily: "'Inter', sans-serif",
            }}
          >
            Starting Point
          </div>
          <div
            style={{
              color: "#fff",
              fontSize: 13,
              fontFamily: "'JetBrains Mono', monospace",
            }}
          >
            {privacyMode ? "$ ****" : `$${fmt(d.originalBalance)}`}
          </div>
        </div>
      );
    }

    if (d.isProjection) {
      const formatProj = (val) => {
        if (!val) return "$0.00";
        if (metric === "percent") return `${val >= 0 ? "+" : ""}${fmt(val)}%`;
        if (metric === "profit") return `${val >= 0 ? "+" : ""}$${fmt(val)}`;
        return `$${fmt(val)}`;
      };

      return (
        <div className="glass-tooltip" style={{ minWidth: 220 }}>
          <div
            style={{
              color: "#888",
              fontSize: 11,
              marginBottom: 6,
              fontFamily: "'Inter', sans-serif",
              letterSpacing: "-0.5px",
            }}
          >
            {formatDatePretty(d.date)}
          </div>
          <div
            style={{
              color: "#fcd34d",
              fontSize: 13,
              fontWeight: 700,
              marginBottom: 8,
              fontFamily: "'Inter', sans-serif",
            }}
          >
            Forecast Trajectory
          </div>

          <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11, color: "#94a3b8", marginBottom: 4 }}>
            <span>1-Year Velocity:</span>
            <span style={{ fontFamily: "'JetBrains Mono', monospace", color: "#fff" }}>
              {privacyMode ? "$****" : formatProj(d.proj1y)}
            </span>
          </div>
          <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11, color: "#94a3b8", marginBottom: 4 }}>
            <span>3-Year Velocity:</span>
            <span style={{ fontFamily: "'JetBrains Mono', monospace", color: "#fff" }}>
              {privacyMode ? "$****" : formatProj(d.proj3y)}
            </span>
          </div>
          <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11, color: "#94a3b8" }}>
            <span>All-Time Velocity:</span>
            <span style={{ fontFamily: "'JetBrains Mono', monospace", color: "#fff" }}>
              {privacyMode ? "$****" : formatProj(d.projAll)}
            </span>
          </div>
        </div>
      );
    }

    const is100xPercent = view === "100x" && metric === "percent";
    let mainValueDisplay;
    if (is100xPercent) {
      mainValueDisplay = `${fmt(d.value)}% of Goal`;
    } else if (metric === "percent") {
      mainValueDisplay = `${d.value >= 0 ? "+" : ""}${fmt(d.value)}%`;
    } else if (metric === "profit") {
      mainValueDisplay = `${d.value >= 0 ? "+" : ""}$${fmt(d.value)}`;
    } else {
      mainValueDisplay = privacyMode ? "$ ****" : `$${fmt(d.value)}`;
    }

    return (
      <div className="glass-tooltip">
        <div
          style={{
            color: "#888",
            fontSize: 11,
            marginBottom: 6,
            fontFamily: "'Inter', sans-serif",
            letterSpacing: "-0.5px",
          }}
        >
          {formatDatePretty(d.date)}
        </div>
        <div
          style={{
            color: "#fff",
            fontSize: 15,
            fontWeight: 700,
            marginBottom: 4,
            fontFamily: "'JetBrains Mono', monospace",
            textShadow: "0 2px 10px rgba(0,0,0,0.5)",
          }}
        >
          {mainValueDisplay}
        </div>
        {metric !== "value" && (
          <div
            style={{
              color: "rgba(255,255,255,0.5)",
              fontSize: 11,
              fontFamily: "'Inter', sans-serif",
            }}
          >
            Bal: <span style={{ fontFamily: "'JetBrains Mono', monospace" }}>{privacyMode ? "****" : `$${fmt(d.originalBalance)}`}</span>
          </div>
        )}

        {/* FREE MONEY WEDGE DEPOSIT BREAKDOWN */}
        {view !== "overlay" && d.originalPrincipal != null && (
          <div style={{ marginTop: 8, paddingTop: 8, borderTop: "1px dashed rgba(255,255,255,0.1)" }}>
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11, color: "#94a3b8", marginBottom: 4 }}>
              <span>Deposit:</span>
              <span style={{ fontFamily: "'JetBrains Mono', monospace" }}>
                {privacyMode ? "$****" : `$${fmt(d.originalPrincipal)}`}
              </span>
            </div>
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11, color: "#cbd5e1" }}>
              <span>Market:</span>
              <span style={{
                fontFamily: "'JetBrains Mono', monospace",
                color: d.originalBalance - d.originalPrincipal >= 0 ? "#0d9488" : "#ef4444"
              }}>
                {privacyMode ? "$****" : `${d.originalBalance - d.originalPrincipal >= 0 ? "+" : ""}$${fmt(d.originalBalance - d.originalPrincipal)}`}
              </span>
            </div>
          </div>
        )}
      </div>
    );
  };

  const getAxisTickFormatter = (val) => {
    if (privacyMode && (metric === "value" || metric === "profit")) return "****";
    if (metric === "percent") return `${val.toFixed(0)}%`;

    const formatNum = (n) => {
      const absN = Math.abs(n);
      if (absN >= 1000000) return (absN / 1000000).toFixed(2) + "M";
      if (absN >= 1000) return (absN / 1000).toFixed(1) + "K";
      return absN.toLocaleString();
    };

    if (metric === "profit") return (val >= 0 ? "+" : "") + formatNum(val);
    return formatNum(val);
  };

  const get100xDomain = () => {
    if (view !== "100x") return ["auto", "auto"];
    const RETIREMENT_TARGET = 2000000;
    if (metric === "percent") return [0, 100];
    if (metric === "profit") return [0, RETIREMENT_TARGET - effectiveStart];
    return [0, RETIREMENT_TARGET];
  };

  // Custom X-axis tick renderer for intelligent label filtering
  const CustomXAxisTick = (props) => {
    const { x, y, payload, index } = props;
    const label = payload?.value;

    // In overlay mode, show day numbers normally
    if (view === "overlay") {
      return (
        <text x={x} y={y} fill="#64748b" fontSize={11} fontFamily="'JetBrains Mono', monospace" textAnchor="middle" dy={10}>
          {label}
        </text>
      );
    }

    // Bypass custom spacing for normal historical timeframes (relying on Recharts preserveStartEnd)
    if (!showProjection && timeframe !== "all" && ["overall", "100x"].includes(view)) {
      return (
        <text x={x} y={y} fill="#64748b" fontSize={11} fontFamily="'JetBrains Mono', monospace" textAnchor="middle" dy={10}>
          {label}
        </text>
      );
    }

    if (!allowedTickIndices.has(index)) {
      return null;
    }

    const dataPoint = filteredChartData[index];
    if (!dataPoint) return null;

    const isProj = dataPoint.isProjection;
    const isOverallOrForecast = showProjection || (timeframe === "all" && ["overall", "100x"].includes(view));
    const displayLabel = isOverallOrForecast ? dataPoint.date.slice(0, 4) : label;

    return (
      <text x={x} y={y} fill={isProj ? "#fcd34d" : "#64748b"} fontSize={11} fontFamily="'JetBrains Mono', monospace" textAnchor="middle" dy={10}>
        {displayLabel}
      </text>
    );
  };

  // Calculate the ATH from your processed data
  const { allTimeHigh, currentDrawdown } = useMemo(() => {
    if (!filteredChartData || filteredChartData.length === 0) return { allTimeHigh: 0, currentDrawdown: 0 };

    // Find the absolute highest value in the current view
    const peak = Math.max(...filteredChartData.map(d => d.value));

    // Find the most recent value to calculate how far we are from the peak
    const current = filteredChartData[filteredChartData.length - 1].value;

    // Calculate drawdown (will be 0 if currently at ATH)
    const drawdown = peak > 0 ? ((current - peak) / peak) * 100 : 0;

    return { allTimeHigh: peak, currentDrawdown: drawdown };
  }, [filteredChartData]);

  // Dynamically calculate horizontal color stops for Drawdown Pain styling
  const ddGradientData = useMemo(() => {
    if (!filteredChartData || filteredChartData.length <= 1) return [];
    let stops = [];
    const len = filteredChartData.length;
    const baseColor = areaColor;
    const ddColor = "#ef4444";

    filteredChartData.forEach((point, i) => {
      const offset = (i / (len - 1)) * 100;
      const isDrawdown = showDrawdown && point.drawdownBand && (point.drawdownBand[1] - point.drawdownBand[0] > 0.001);
      const currentColor = isDrawdown ? ddColor : baseColor;

      if (i === 0) {
        stops.push({ offset: `${offset}%`, color: currentColor });
      } else {
        const prev = stops[stops.length - 1];
        if (prev.color !== currentColor) {
          stops.push({ offset: `${offset}%`, color: prev.color });
          stops.push({ offset: `${offset}%`, color: currentColor });
        }
      }
      if (i === len - 1 && stops[stops.length - 1].offset !== `${offset}%`) {
        stops.push({ offset: `${offset}%`, color: currentColor });
      }
    });

    return stops;
  }, [filteredChartData, showDrawdown, areaColor]);

  return (
    <>
      {/* VIEW NAVIGATION WITH RELIABLE STATE-BASED HOVER */}
      <div className="view-nav animate-in" style={{ display: "flex", flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
        {/* PRIMARY VIEWS (LEFT) */}
        <div className="nav-items-container" style={{ flex: 1 }}>
          <button
            onClick={() => setView("overall")}
            className={`nav-btn ${view === "overall" ? "active" : ""}`}
            style={{ padding: "6px 16px" }}
          >
            Overall
          </button>
          <button
            onClick={() => setView("100x")}
            className={`nav-btn ${view === "100x" ? "active" : ""}`}
            style={{ padding: "6px 16px" }}
          >
            Retirement Progress
          </button>
          <button
            onClick={() => setView("overlay")}
            className={`nav-btn ${view === "overlay" ? "active" : ""}`}
            style={{ padding: "6px 16px" }}
          >
            Year Overlay
          </button>
        </div>

        {/* YEAR SCRUBBING SLIDER (RIGHT) */}
        <div style={{ display: "flex", alignItems: "center", gap: "12px", paddingRight: "4px" }}>
          <div style={{ color: "#64748b", fontSize: "11px", fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.05em" }}>
            Year
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: "10px", background: "rgba(255,255,255,0.03)", padding: "6px 12px", borderRadius: "8px", border: "1px solid rgba(255,255,255,0.1)" }}>
            <input
              type="range"
              min={0}
              max={Math.max(0, yearsArray.length - 1)}
              value={yearsArray.includes(view) ? yearsArray.indexOf(view) : yearsArray.length - 1}
              onChange={(e) => {
                const year = yearsArray[e.target.value];
                if (year && yearsWithData.has(year)) {
                  setView(year);
                }
              }}
              style={{
                width: "120px",
                cursor: "pointer",
                accentColor: themeColors.primary
              }}
            />
            <span style={{
              fontSize: "13px",
              color: yearsArray.includes(view) ? themeColors.primary : "#64748b",
              fontWeight: 700,
              fontFamily: "'JetBrains Mono', monospace",
              minWidth: "40px",
              textAlign: "right"
            }}>
              {yearsArray.includes(view) ? view : yearsArray[yearsArray.length - 1]}
            </span>
          </div>
        </div>
      </div>

      {view !== "overlay" && (
        <div className="benchmark-toggles">
          {[
            { key: "sp500", label: "S&P", color: "#f59e0b", enabled: showSp500, toggle: setShowSp500 },
            { key: "nasdaq", label: "Nasdaq", color: "#22d3ee", enabled: showNasdaq, toggle: setShowNasdaq },
            { key: "projection", label: "Forecast Fan", color: "#fcd34d", enabled: showProjection, toggle: setShowProjection },
            { key: "drawdown", label: "Drawdown Pain", color: "#ef4444", enabled: showDrawdown, toggle: setShowDrawdown },
          ].map((benchmark) => (
            <div
              key={benchmark.key}
              onClick={() => benchmark.toggle((prev) => !prev)}
              className={`benchmark-toggle ${benchmark.enabled ? "enabled" : "disabled"}`}
              style={{
                borderColor: benchmark.enabled ? benchmark.color : "transparent",
              }}
            >
              <div
                className={`benchmark-dot ${benchmark.enabled ? "enabled" : ""}`}
                style={{ background: benchmark.color }}
              />
              <span
                className={`benchmark-label ${benchmark.enabled ? "enabled" : "disabled"}`}
              >
                {benchmark.label}
              </span>
            </div>
          ))}
        </div>
      )}

      {/* Timeframe chips (1M,3M,1Y,All) */}
      <div className="timeframe-chips" role="group" aria-label="Select timeframe" style={{ marginBottom: 8 }}>
        {TIMEFRAMES.filter((option) => view !== "overlay" || option.key !== "all").map((option) => (
          <button
            key={option.key}
            className={`timeframe-chip ${timeframe === option.key ? "active" : ""}`}
            onClick={() => setTimeframe(option.key)}
            aria-pressed={timeframe === option.key}
            style={
              timeframe === option.key
                ? { borderColor: themeColors.primary, boxShadow: `0 0 0 1px ${themeColors.primary}66 inset` }
                : undefined
            }
          >
            {option.label}
          </button>
        ))}
      </div>

      {/* CHART CONTAINER */}
      <style>
        {`
          .overlay-line path.recharts-line-curve {
            transition: stroke-opacity 0.2s, stroke-width 0.2s;
          }
          .dimmed-line path.recharts-line-curve {
            stroke-opacity: 0.1 !important;
          }
          .highlighted-line path.recharts-line-curve {
            stroke-opacity: 1 !important;
            stroke-width: 3px !important;
          }
        `}
      </style>
      <div
        className="glass-panel chart-container animate-in"
      >
        {loading ? (
          <div className="chart-loading">
            <div
              className="spinner"
              style={{ borderTopColor: themeColors.primary }}
            />
          </div>
        ) : filteredChartData.length === 0 ? (
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              height: 380,
              color: "#888",
              fontSize: 14,
              fontFamily: "'Inter', sans-serif",
            }}
          >
            No data for this period
          </div>
        ) : (
          <ResponsiveContainer width="100%" height={380}>
            <ComposedChart
              data={filteredChartData}
              margin={{ top: 10, right: 20, left: 10, bottom: 0 }}
              onMouseMove={(state) => {
                if (view === "overlay") return;
                const activeIndex = state?.activeTooltipIndex;
                if (activeIndex == null) {
                  onScrub(null);
                  return;
                }

                const point = filteredChartData[activeIndex];
                if (!point || point.isBaseline) {
                  onScrub(null);
                  return;
                }

                onScrub(point);
              }}
              onMouseLeave={() => onScrub(null)}
            >
              <defs>
                <linearGradient id="gArea" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={areaColor} stopOpacity={0.4} />
                  <stop offset="100%" stopColor={areaColor} stopOpacity={0.0} />
                </linearGradient>
                <linearGradient id="splitColorStroke" x1="0" y1="0" x2="1" y2="0">
                  {ddGradientData.map((s, i) => <stop key={`s-${i}`} offset={s.offset} stopColor={s.color} stopOpacity={1} />)}
                </linearGradient>
                <linearGradient id="splitColorFill" x1="0" y1="0" x2="1" y2="0">
                  {ddGradientData.map((s, i) => <stop key={`f-${i}`} offset={s.offset} stopColor={s.color} stopOpacity={0.2} />)}
                </linearGradient>
                {/* SOFTENED GLOW FILTER */}
                <filter
                  id="glow"
                  x="-50%"
                  y="-50%"
                  width="200%"
                  height="200%"
                >
                  <feGaussianBlur
                    in="SourceGraphic"
                    stdDeviation="12"
                    result="blur"
                  />
                  <feComponentTransfer in="blur" result="softBlur">
                    <feFuncA type="linear" slope="0.3" />
                  </feComponentTransfer>
                  <feMerge>
                    <feMergeNode in="softBlur" />
                    <feMergeNode in="SourceGraphic" />
                  </feMerge>
                </filter>
              </defs>
              <CartesianGrid
                strokeDasharray="3 3"
                stroke="rgba(255,255,255,0.04)"
                vertical={false}
              />
              <XAxis
                dataKey="label"
                tick={<CustomXAxisTick />}
                axisLine={false}
                tickLine={false}
                interval={
                  !showProjection && timeframe !== "all" && ["overall", "100x"].includes(view)
                    ? "preserveStartEnd"
                    : view === "overlay" ? "preserveStartEnd" : 0
                }
                minTickGap={20}
              />
              <YAxis
                scale={scaleType === "log" ? "log" : "auto"}
                domain={
                  scaleType === "log"
                    ? view === "100x" ? ["auto", get100xDomain()[1]] : ["auto", "auto"]
                    : view === "100x"
                      ? get100xDomain()
                      : ["auto", "auto"]
                }
                allowDataOverflow={true}
                tickFormatter={getAxisTickFormatter}
                tick={{
                  fill: "#64748b",
                  fontSize: 11,
                  fontFamily: "'JetBrains Mono', monospace",
                }}
                axisLine={false}
                tickLine={false}
                dx={-10}
              />
              <Tooltip
                content={<CustomTooltip />}
                isAnimationActive={false}
                cursor={{
                  stroke: "rgba(255,255,255,0.2)",
                  strokeWidth: 1,
                }}
              />

              {metric !== "value" && view !== "100x" && (
                <ReferenceLine y={0} stroke="rgba(255,255,255,0.1)" />
              )}

              {allTimeHigh > 0 && metric !== "percent" && view !== "overlay" && (
                <ReferenceLine
                  y={allTimeHigh}
                  stroke="rgba(255, 255, 255, 0.25)"
                  strokeDasharray="4 6"
                  strokeWidth={1.5}
                  label={{
                    position: "insideTopLeft",
                    value: `PEAK: $${fmt(allTimeHigh)} ${currentDrawdown < 0 ? `(Drawdown: ${currentDrawdown.toFixed(1)}%)` : '(ATH)'}`,
                    fill: "rgba(255,255,255,0.4)",
                    fontSize: 11,
                    fontFamily: "'JetBrains Mono', monospace",
                    offset: 10,
                  }}
                />
              )}

              {view === "overlay" ? (
                <>
                  {yearsArray.map((year, i) => {
                    if (!yearsWithData.has(year)) return null;
                    const isHidden = hiddenYears.has(year);

                    return (
                      <Line
                        key={year}
                        className={`overlay-line line-${year}`}
                        type="monotone"
                        dataKey={year}
                        stroke={OVERLAY_COLORS[i % OVERLAY_COLORS.length]}
                        strokeWidth={1.5}
                        strokeOpacity={0.8}
                        hide={isHidden}
                        dot={false}
                        activeDot={isHidden ? false : { r: 6, strokeWidth: 0 }}
                        connectNulls
                        animationDuration={1000}
                      />
                    );
                  })}
                  <Legend
                    hiddenYears={hiddenYears}
                    content={CustomLegend}
                  />
                </>
              ) : (
                <>
                  {showProjection && (
                    <Area
                      type="monotone"
                      dataKey="projectionBounds"
                      stroke="none"
                      fill="#fcd34d"
                      fillOpacity={0.15}
                      isAnimationActive={isChartAnimated}
                      animationDuration={1500}
                    />
                  )}
                  {showProjection && (
                    <Line
                      type="monotone"
                      dataKey="projAll"
                      stroke="#fcd34d"
                      strokeWidth={1.5}
                      strokeDasharray="4 4"
                      dot={false}
                      activeDot={false}
                      isAnimationActive={isChartAnimated}
                      animationDuration={1500}
                    />
                  )}
                  <Area
                    type="monotone"
                    dataKey="value"
                    stroke={showDrawdown ? "url(#splitColorStroke)" : areaColor}
                    strokeWidth={3}
                    fill={showDrawdown ? "url(#splitColorFill)" : "url(#gArea)"}
                    isAnimationActive={isChartAnimated}
                    animationDuration={1500}
                    filter="url(#glow)"
                    dot={(props) => {
                      const isLast = !props.payload.isProjection && props.index === filteredChartData.filter(d => !d.isProjection).length - 1;
                      if (!isLast)
                        return <circle cx={props.cx} cy={props.cy} r={0} />;
                      return (
                        <g>
                          <circle
                            cx={props.cx}
                            cy={props.cy}
                            r={10}
                            fill={areaColor}
                            opacity={0.2}
                            style={{ animation: "pulse-soft 2s infinite" }}
                          />
                          <circle
                            cx={props.cx}
                            cy={props.cy}
                            r={4}
                            fill="#fff"
                          />
                        </g>
                      );
                    }}
                  />
                  <Line
                    type="monotone"
                    dataKey="principalValue"
                    stroke="#64748b" // slate-500
                    strokeWidth={1}
                    strokeOpacity={0.4}
                    strokeDasharray="4 4"
                    dot={false}
                    activeDot={false}
                    isAnimationActive={isChartAnimated}
                    animationDuration={1500}
                  />
                  <Line
                    type="monotone"
                    dataKey="marketValue"
                    stroke="#8b5cf6" // violet-500
                    strokeWidth={1.5}
                    strokeOpacity={0.6}
                    strokeDasharray="2 4"
                    dot={false}
                    activeDot={false}
                    isAnimationActive={isChartAnimated}
                    animationDuration={1500}
                  />
                  {(showSp500 || showNasdaq) && (
                    <>
                      {showSp500 && (
                        <Line
                          type="monotone"
                          dataKey="sp500Compare"
                          stroke="#f59e0b"
                          strokeWidth={2}
                          strokeDasharray="5 4"
                          dot={false}
                          connectNulls
                          isAnimationActive={isChartAnimated}
                          animationDuration={1200}
                        />
                      )}
                      {showNasdaq && (
                        <Line
                          type="monotone"
                          dataKey="nasdaqCompare"
                          stroke="#22d3ee"
                          strokeWidth={2}
                          strokeDasharray="2 4"
                          dot={false}
                          connectNulls
                          isAnimationActive={isChartAnimated}
                          animationDuration={1200}
                        />
                      )}
                    </>
                  )}
                </>
              )}
              {/* Brush for timeframe selection / historic range */}
              <Brush
                key={`brush-${showProjection ? 'proj' : 'hist'}`}
                dataKey="label"
                height={36}
                stroke={themeColors.primary}
                travellerWidth={8}
                fill="transparent"
                onChange={handleBrushChange}
                tickFormatter={(val) => {
                  if (!val) return "";
                  const parts = val.split(", ");
                  return parts.length > 1 ? parts[1] : val;
                }}
              >
                <ComposedChart>
                  <YAxis
                    yAxisId="brush-y"
                    scale={scaleType === "log" ? "log" : "auto"}
                    domain={scaleType === "log" ? [1, "auto"] : [0, "auto"]}
                    hide={true}
                  />
                  {showProjection && (
                    <Area
                      yAxisId="brush-y"
                      type="monotone"
                      dataKey="projectionBounds"
                      stroke="none"
                      fill="#fcd34d"
                      fillOpacity={0.15}
                      isAnimationActive={false}
                    />
                  )}
                  {showProjection && (
                    <Line
                      yAxisId="brush-y"
                      type="monotone"
                      dataKey="projAll"
                      stroke="#fcd34d"
                      strokeWidth={1}
                      strokeDasharray="2 2"
                      dot={false}
                      isAnimationActive={false}
                    />
                  )}
                  <Area
                    yAxisId="brush-y"
                    type="monotone"
                    dataKey="value"
                    stroke={showDrawdown ? "url(#splitColorStroke)" : themeColors.primary}
                    fill={showDrawdown ? "url(#splitColorFill)" : themeColors.primary}
                    fillOpacity={showDrawdown ? 1 : 0.15}
                    strokeWidth={1.5}
                    isAnimationActive={false}
                  />
                  <Line
                    yAxisId="brush-y"
                    type="monotone"
                    dataKey="principalValue"
                    stroke="#64748b"
                    strokeWidth={1}
                    strokeOpacity={0.4}
                    strokeDasharray="4 4"
                    dot={false}
                    isAnimationActive={false}
                  />
                  <Line
                    yAxisId="brush-y"
                    type="monotone"
                    dataKey="marketValue"
                    stroke="#8b5cf6"
                    strokeWidth={1.5}
                    strokeOpacity={0.6}
                    strokeDasharray="2 4"
                    dot={false}
                    isAnimationActive={false}
                  />
                  {showSp500 && (
                    <Line
                      yAxisId="brush-y"
                      type="monotone"
                      dataKey="sp500Compare"
                      stroke="#f59e0b"
                      strokeWidth={1.5}
                      strokeDasharray="2 2"
                      dot={false}
                      connectNulls
                      isAnimationActive={false}
                    />
                  )}
                  {showNasdaq && (
                    <Line
                      yAxisId="brush-y"
                      type="monotone"
                      dataKey="nasdaqCompare"
                      stroke="#22d3ee"
                      strokeWidth={1.5}
                      strokeDasharray="2 2"
                      dot={false}
                      connectNulls
                      isAnimationActive={false}
                    />
                  )}
                </ComposedChart>
              </Brush>
            </ComposedChart>
          </ResponsiveContainer>
        )}
      </div>
    </>
  );
});