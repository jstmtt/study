import React, { useState, useEffect, useRef, useMemo, memo } from "react";
import AnimatedNumber from "./AnimatedNumber";

// --- UTILS ---
const fmt = (n) =>
  Number(n).toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

const formatDateFull = (dateStr) => {
  if (!dateStr) return "";
  const d = new Date(dateStr);
  // Using UTC prevents the day from shifting backwards depending on timezone
  return d.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC"
  });
};

export default memo(function HeaderStats({
  data = [],
  activePoint = null,
  metric,
  setMetric,
  privacyMode,
  setPrivacyMode,
  onRefresh,
  loading,
  view,
  scaleType,
  setScaleType,
  // The explicit overridden stats so that HeaderStats doesn't re-calculate the wrong thing
  activeHeaderBalance,
  activeHeaderPnl,
  activeHeaderPct,
  activeHeaderMulti,
  activeHeaderDate,
  isScrubbing,
}) {
  const RETIREMENT_TARGET = 2000000;

  // --- MATH ENGINE ---
  const stats = useMemo(() => {
    if (!data || data.length === 0) {
      return {
        start: 0,
        current: 0,
        pnl: 0,
        pct: 0,
        multi: 0,
        projectedDate: null,
        actualCurrent: 0,
        actualProgress: 0,
        isScrubbing: false,
        activeDate: null
      };
    }

    const first = data[0];
    const last = data[data.length - 1]; // The true present day

    const startValue = first.value || 0;
    const actualCurrentValue = last.value || 0;

    // --- TIME MACHINE LOGIC ---
    // Use the explicitly passed scrub stats if available, otherwise fall back to actual current data
    const scrubValue = activeHeaderBalance !== undefined ? activeHeaderBalance : actualCurrentValue;
    const activeDate = activeHeaderDate !== undefined ? activeHeaderDate : null;

    const pnl = activeHeaderPnl !== undefined ? activeHeaderPnl : (scrubValue - startValue);
    const pct = activeHeaderPct !== undefined ? activeHeaderPct : (startValue > 0 ? (pnl / startValue) * 100 : 0);
    const multi = activeHeaderMulti !== undefined ? activeHeaderMulti : (startValue > 0 ? scrubValue / startValue : 0);

    // --- PINNED LOGIC (Always based on actual current data) ---
    const actualProgress = Math.min(100, (actualCurrentValue / RETIREMENT_TARGET) * 100);

    let projectedDate = null;
    const daysTotal = (new Date(last.date) - new Date(first.date)) / (1000 * 60 * 60 * 24);

    if (daysTotal > 0 && actualCurrentValue > startValue) {
      const avgDailyGrowth = Math.pow(actualCurrentValue / startValue, 1 / daysTotal) - 1;

      if (actualCurrentValue < RETIREMENT_TARGET && avgDailyGrowth > 0) {
        const daysRemaining = Math.log(RETIREMENT_TARGET / actualCurrentValue) / Math.log(1 + avgDailyGrowth);
        const finish = new Date(last.date);
        finish.setDate(finish.getDate() + daysRemaining);
        projectedDate = finish.toLocaleDateString("en-US", {
          month: "short",
          day: "numeric",
          year: "numeric",
        });
      }
    }

    return {
      start: startValue,
      current: scrubValue,
      pnl,
      pct,
      multi,
      projectedDate,
      actualCurrent: actualCurrentValue,
      actualProgress,
      isScrubbing,
      activeDate
    };
  }, [
    data,
    activePoint,
    activeHeaderBalance,
    activeHeaderPnl,
    activeHeaderPct,
    activeHeaderMulti,
    activeHeaderDate,
    isScrubbing
  ]);

  // --- THEME LOGIC ---
  const isWinning = stats.pnl >= 0;
  const themeColors = isWinning
    ? { primary: "#0d9488", secondary: "#0ea5e9", glow: "rgba(13, 148, 136, 0.4)" }
    : { primary: "#ef4444", secondary: "#8b5cf6", glow: "rgba(239, 68, 68, 0.4)" };
  const semanticColors = { positive: "#0d9488", negative: "#ef4444" };

  return (
    <div style={{ marginBottom: 30 }}>
      {/* TOP HEADER ROW */}
      <div
        className="animate-in"
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "flex-end",
          marginBottom: 30,
        }}
      >
        <div>
          <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 4 }}>
            <span
              style={{
                fontSize: 10,
                fontWeight: 700,
                letterSpacing: "1px",
                textTransform: "uppercase",
                color: themeColors.primary,
                border: `1px solid ${themeColors.primary}`,
                padding: "2px 6px",
                borderRadius: 4,
              }}
            >
              LIVE
            </span>
            <span style={{ fontSize: 13, color: "#94a3b8", fontWeight: 500 }}>
              {stats.isScrubbing && stats.activeDate
                ? `Historical: ${formatDateFull(stats.activeDate)}`
                : "Retirement Tracker"}
            </span>
          </div>
          <h1
            className="mono-num"
            style={{
              fontSize: 48,
              fontWeight: 600,
              margin: 0,
              letterSpacing: "-1.5px",
              color: "#fff",
              lineHeight: 1,
            }}
          >
            {privacyMode ? (
              "****"
            ) : (
              <>
                <span style={{ fontSize: 28, verticalAlign: "top", marginRight: 4, opacity: 0.6 }}>
                  $
                </span>
                <AnimatedNumber value={stats.current} duration={stats.isScrubbing ? 150 : 1200} />
              </>
            )}
          </h1>

          {/* STATS TEXT ROW MOVED HERE */}
          <div style={{ display: "flex", gap: 20, alignItems: "flex-end", marginTop: 8 }}>
            <div style={{ textAlign: "left" }}>
              <div
                style={{
                  fontSize: 10,
                  color: "#64748b",
                  fontWeight: 600,
                  textTransform: "uppercase",
                  letterSpacing: "0.5px",
                  marginBottom: 2
                }}
              >
                Total P&L
              </div>
              <div
                className="mono-num"
                style={{
                  fontSize: 14,
                  fontWeight: 600,
                  color: isWinning ? semanticColors.positive : semanticColors.negative,
                }}
              >
                {stats.pnl >= 0 ? "+" : ""}
                {privacyMode ? "****" : <AnimatedNumber value={Math.abs(stats.pnl)} duration={stats.isScrubbing ? 150 : 1200} />}
                <span style={{ fontSize: 11, opacity: 0.8, marginLeft: 6 }}>
                  ({stats.pct >= 0 ? "+" : ""}
                  <AnimatedNumber value={Math.abs(stats.pct)} duration={stats.isScrubbing ? 150 : 1200} />
                  %)
                </span>
              </div>
            </div>

            <div style={{ width: 1, height: 24, background: "rgba(255,255,255,0.1)", margin: "0 4px" }} />

            <div style={{ textAlign: "left" }}>
              <div
                style={{
                  fontSize: 10,
                  color: "#64748b",
                  fontWeight: 600,
                  textTransform: "uppercase",
                  letterSpacing: "0.5px",
                  marginBottom: 2
                }}
              >
                Multiple
              </div>
              <div className="mono-num" style={{ fontSize: 14, fontWeight: 600, color: "#e2e8f0" }}>
                <AnimatedNumber value={stats.multi} duration={stats.isScrubbing ? 150 : 1200} />x
              </div>
            </div>
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: 12 }}>
          {/* CONTROLS */}
          <div className="glass-panel" style={{ display: "flex", padding: 4, borderRadius: 8, gap: 4 }}>
            <div style={{ display: "flex", borderRadius: 4, overflow: "hidden" }}>
              <button
                className={`toggle-btn ${metric === "value" ? "active" : ""}`}
                onClick={() => setMetric("value")}
              >
                Value
              </button>
              <button
                className={`toggle-btn ${metric === "profit" ? "active" : ""}`}
                onClick={() => setMetric("profit")}
              >
                Profit
              </button>
              <button
                className={`toggle-btn ${metric === "percent" ? "active" : ""}`}
                onClick={() => setMetric("percent")}
              >
                %
              </button>
              {(view === 'overall' || view === '100x') && (
                <>
                  <div style={{ width: 1, background: "rgba(255,255,255,0.1)", margin: "2px 0" }} />
                  <button
                    className={`toggle-btn ${scaleType === "log" ? "active" : ""}`}
                    onClick={() => setScaleType(scaleType === "linear" ? "log" : "linear")}
                    style={{ fontSize: 10 }}
                  >
                    LOG
                  </button>
                </>
              )}
            </div>
            <div style={{ width: 1, background: "rgba(255,255,255,0.1)", margin: "2px 0" }} />
            <button
              onClick={() => setPrivacyMode(!privacyMode)}
              style={{
                background: "transparent",
                border: "none",
                color: privacyMode ? themeColors.primary : "#64748b",
                cursor: "pointer",
                padding: "0 8px",
                fontSize: 14,
              }}
            >
              {privacyMode ? "👁️‍🗨️" : "👁️"}
            </button>
            {/* --- REFRESH BUTTON --- */}
            <button
              onClick={onRefresh}
              disabled={loading}
              style={{
                background: "transparent",
                border: "none",
                color: "#64748b",
                cursor: loading ? "not-allowed" : "pointer",
                padding: "0 8px",
                fontSize: 14,
                opacity: loading ? 0.5 : 1
              }}
            >
              {loading ? "↻" : "⟳"}
            </button>
          </div>
        </div>
      </div>

      {/* PROGRESS HUD */}
      {stats.start > 0 && stats.actualCurrent > 0 && (
        <div
          className="glass-panel animate-in"
          style={{
            padding: "16px 20px",
            borderRadius: 16,
            animationDelay: "0.1s",
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 8, fontSize: 12 }}>
            <span style={{ color: "#94a3b8" }}>
              Retirement Progress ({privacyMode ? "$****" : `$${fmt(RETIREMENT_TARGET)}`})
              <span style={{ marginLeft: 8, opacity: 0.5 }}>Start: ${fmt(stats.start)}</span>
            </span>
            <span className="mono-num" style={{ color: themeColors.secondary, fontWeight: 600 }}>
              {stats.actualProgress.toFixed(3)}%
            </span>
          </div>

          <div
            style={{
              height: 8,
              background: "rgba(255,255,255,0.05)",
              borderRadius: 4,
              borderRadius: 4,
              overflow: "visible",
              position: "relative",
            }}
          >
            {/* MILESTONE TICKS */}
            {[100000, 500000, 1000000].map((milestone) => {
              const pct = (milestone / RETIREMENT_TARGET) * 100;
              return (
                <div
                  key={milestone}
                  title={`$${fmt(milestone)} Milestone`}
                  style={{
                    position: "absolute",
                    left: `${pct}%`,
                    top: 0,
                    bottom: 0,
                    width: 2,
                    background: "rgba(255,255,255,0.15)",
                    zIndex: 10,
                  }}
                />
              );
            })}
            <div
              className="progress-bar-fill"
              style={{
                height: "100%",
                width: `${stats.actualProgress}%`,
                background: `linear-gradient(90deg, ${themeColors.primary}, ${themeColors.secondary})`,
                boxShadow: `0 0 10px ${themeColors.glow}`,
                borderRadius: 4,
              }}
            />
          </div>

          {stats.projectedDate && (
            <div
              style={{
                marginTop: 8,
                fontSize: 11,
                color: "#64748b",
                display: "flex",
                alignItems: "center",
                gap: 6,
              }}
            >
              <span
                style={{
                  display: "inline-block",
                  width: 6,
                  height: 6,
                  borderRadius: "50%",
                  background: themeColors.secondary,
                  animation: "pulse-soft 2s infinite",
                }}
              />
              Target hit by <span style={{ color: "#e2e8f0" }}>{stats.projectedDate}</span> based on current velocity.
            </div>
          )}
        </div>
      )}
    </div>
  );
});