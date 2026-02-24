import React, { memo } from "react";

export default memo(function Ledger({
  sortedEntries,
  privacyMode,
  formatDatePretty,
  fmt,
  semanticColors,
  activePoint,
}) {
  return (
    sortedEntries.length > 0 && (
      <div className="ledger-section animate-in stagger-2">
        <div className="ledger-title">
          Recent Ledger
        </div>
        <div className="glass-panel ledger-list">
          {(() => {
            const reversed = [...sortedEntries].reverse().slice(0, 20);
            let prevYear = null;

            return reversed.map((e, index) => {
              const currentYear = e.date.substring(0, 4);
              const showYearHeader = currentYear !== prevYear;
              prevYear = currentYear;

              const idx = sortedEntries.findIndex((x) => x.date === e.date);
              const prev = idx > 0 ? sortedEntries[idx - 1] : null;

              const currRaw = e?.value;
              const prevRaw = prev?.value;
              const currVal = Number.isFinite(Number(currRaw)) ? Number(currRaw) : null;
              const prevVal = Number.isFinite(Number(prevRaw)) ? Number(prevRaw) : null;

              const currPrin = Number.isFinite(Number(e?.principal)) ? Number(e?.principal) : null;
              const prevPrin = Number.isFinite(Number(prev?.principal)) ? Number(prev?.principal) : null;

              const change = currVal != null && prevVal != null ? currVal - prevVal : null;
              const deposit = currPrin != null && prevPrin != null ? currPrin - prevPrin : null;
              const marketGrowth = change != null && deposit != null ? change - deposit : null;

              const isPos = change != null ? change >= 0 : false;

              // Compute Year Total PnL for the Header
              let yearTotalPnl = 0;
              if (showYearHeader) {
                const yearEntries = sortedEntries.filter(entry => entry.date.startsWith(currentYear));
                if (yearEntries.length > 0) {
                  const firstIdx = sortedEntries.findIndex(entry => entry.date === yearEntries[0].date);
                  const prevYearEntry = firstIdx > 0 ? sortedEntries[firstIdx - 1] : null;
                  const baseBalance = prevYearEntry ? prevYearEntry.value : yearEntries[0].value;
                  const finalBalance = yearEntries[yearEntries.length - 1].value;
                  yearTotalPnl = finalBalance - baseBalance;
                }
              }

              const changeElement = () => {
                if (change == null) return null;

                let breakdown = null;
                if (deposit != null && marketGrowth != null && Math.abs(deposit) > 0.01 && !privacyMode) {
                  const mktIsPos = marketGrowth >= 0;
                  breakdown = (
                    <div style={{ fontSize: "11.5px", color: "#64748b", fontWeight: 400, marginTop: "4px" }}>
                      <span style={{ color: "#94a3b8" }}>+${fmt(deposit)} Deposit</span>
                      {", "}
                      <span style={{ color: mktIsPos ? semanticColors?.positive || "#0d9488" : semanticColors?.negative || "#ef4444" }}>
                        {mktIsPos ? "+" : ""}${fmt(marketGrowth)} Market
                      </span>
                    </div>
                  );
                }

                return (
                  <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end" }}>
                    <span className={`ledger-change ${isPos ? "ledger-change-positive" : "ledger-change-negative"}`}>
                      {isPos ? "+" : ""}
                      {privacyMode ? "$****" : `$${fmt(change)}`}
                    </span>
                    {breakdown}
                  </div>
                );
              };

              const balanceDisplay = currVal != null ? (privacyMode ? "$****" : `$${fmt(currVal)}`) : (privacyMode ? "$****" : "—");

              return (
                <div key={e.date}>
                  {showYearHeader && (
                    <div style={{
                      padding: "12px 16px",
                      margin: "12px 0 8px 0",
                      background: "linear-gradient(90deg, rgba(255,255,255,0.03) 0%, rgba(255,255,255,0) 100%)",
                      borderLeft: "2px solid rgba(255,255,255,0.15)",
                      color: "#94a3b8",
                      fontSize: "11px",
                      fontWeight: 600,
                      letterSpacing: "0.05em",
                      textTransform: "uppercase",
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center"
                    }}>
                      <span style={{ color: "#e2e8f0" }}>{currentYear} Summary</span>
                      <span style={{
                        color: yearTotalPnl >= 0 ? (semanticColors?.positive || "#0d9488") : (semanticColors?.negative || "#ef4444")
                      }}>
                        {yearTotalPnl >= 0 ? "+" : ""}${fmt(yearTotalPnl)} Total
                      </span>
                    </div>
                  )}
                  <div className={`ledger-entry ${activePoint?.date === e.date ? "ledger-entry-highlighted" : ""}`}>
                    <span className="ledger-date">{formatDatePretty(e.date)}</span>
                    <div className="ledger-values">
                      {prev && change != null && changeElement()}
                      <span className="ledger-balance">{balanceDisplay}</span>
                    </div>
                  </div>
                </div>
              );
            });
          })()}
        </div>
      </div>
    )
  );
});
