import React, { useMemo, memo } from 'react';
import { AreaChart, Area, BarChart, Bar, ResponsiveContainer } from 'recharts';
import AnimatedNumber from './AnimatedNumber';

const fmt = (n) =>
    Number(n).toLocaleString(undefined, {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    });

export default memo(function HighlightReel({ entries, benchmarks, themeColors }) {
    const stats = useMemo(() => {
        if (!entries || entries.length === 0) {
            return { bestYear: null, bestYearGrowth: 0, longestStreak: 0, alpha: 0, cagr: 0 };
        }

        // 1. Best Year
        const byYear = {};
        entries.forEach((e) => {
            const year = e.date.substring(0, 4);
            if (!byYear[year]) byYear[year] = [];
            byYear[year].push(e);
        });

        let bestYear = null;
        let bestYearGrowth = -Infinity;

        Object.keys(byYear).forEach((year) => {
            const yearData = byYear[year];
            if (yearData.length > 0) {
                const firstEntry = yearData[0];
                const lastEntry = yearData[yearData.length - 1];

                const firstIdx = entries.findIndex(x => x === firstEntry);
                const prevEntry = firstIdx > 0 ? entries[firstIdx - 1] : null;

                const startBalance = prevEntry ? prevEntry.value : firstEntry.value;
                const startPrincipal = prevEntry ? (prevEntry.principal || 0) : (firstEntry.principal || 0);

                const endBalance = lastEntry.value;
                const endPrincipal = lastEntry.principal || 0;
                const principalAdded = endPrincipal - startPrincipal;

                if (startBalance > 0) {
                    const organicGrowthPnl = (endBalance - startBalance) - principalAdded;
                    const growthPct = (organicGrowthPnl / startBalance) * 100;

                    if (growthPct > bestYearGrowth) {
                        bestYearGrowth = growthPct;
                        bestYear = year;
                    }
                }
            }
        });

        // 2. Longest Streak (Months/Entries)
        let currentStreak = 0;
        let maxStreak = 0;
        let maxStreakEndIdx = -1;
        let prevValue = null;

        entries.forEach((e, idx) => {
            if (prevValue !== null) {
                if (e.value > prevValue) {
                    currentStreak++;
                    if (currentStreak > maxStreak) {
                        maxStreak = currentStreak;
                        maxStreakEndIdx = idx;
                    }
                } else {
                    currentStreak = 0;
                }
            }
            prevValue = e.value;
        });

        // 3. Market Beat (Alpha) - Portfolio vs S&P 500 (DCA Share Accumulator)
        let alpha = 0;
        const firstEntry = entries[0];
        const lastEntry = entries[entries.length - 1];

        if (firstEntry && lastEntry && benchmarks?.sp500?.length > 0) {
            const getCloseOnOrBefore = (series, targetDate) => {
                let lo = 0;
                let hi = series.length - 1;
                let best = null;
                while (lo <= hi) {
                    const mid = Math.floor((lo + hi) / 2);
                    const curr = series[mid];
                    if (curr.date <= targetDate) {
                        best = curr;
                        lo = mid + 1;
                    } else {
                        hi = mid - 1;
                    }
                }
                return best?.close ?? null;
            };

            const spStartPrice = getCloseOnOrBefore(benchmarks.sp500, firstEntry.date);
            const initialBalance = firstEntry.value;

            // Initial share purchase on day 1
            let spShares = spStartPrice && initialBalance > 0 ? initialBalance / spStartPrice : 0;
            let previousPrincipal = firstEntry.principal || 0;

            // DCA forward through history whenever Principal increases
            for (let i = 1; i < entries.length; i++) {
                const e = entries[i];
                const currentPrincipal = e.principal || 0;
                const addedCash = currentPrincipal - previousPrincipal;

                if (addedCash > 0) {
                    const spPrice = getCloseOnOrBefore(benchmarks.sp500, e.date);
                    if (spPrice) {
                        spShares += addedCash / spPrice;
                    }
                }
                previousPrincipal = currentPrincipal;
            }

            const spEndPrice = getCloseOnOrBefore(benchmarks.sp500, lastEntry.date);
            const spEquivalentEndBalance = spShares * (spEndPrice || 0);

            if (initialBalance > 0 && spEquivalentEndBalance > 0) {
                // Growth calculation relative strictly to the initial timeline anchor matching the 'percent' charting logic
                const ptfGrowth = ((lastEntry.value - initialBalance) / initialBalance) * 100;
                const spGrowth = ((spEquivalentEndBalance - initialBalance) / initialBalance) * 100;
                alpha = ptfGrowth - spGrowth;
            }
        }

        // 4. Formatting Sparklines
        let bestYearData = [];
        if (bestYear && byYear[bestYear]) {
            bestYearData = byYear[bestYear].map((e) => {
                const globalIdx = entries.findIndex(x => x === e);
                const prev = globalIdx > 0 ? entries[globalIdx - 1].value : e.value;
                return { value: e.value - prev };
            });
        }

        let streakData = [];
        if (maxStreak > 0 && maxStreakEndIdx >= 0) {
            const startIdx = maxStreakEndIdx - maxStreak + 1;
            for (let i = startIdx; i <= maxStreakEndIdx; i++) {
                const curr = entries[i].value;
                const prev = i > 0 ? entries[i - 1].value : curr;
                streakData.push({ value: curr - prev });
            }
        }

        const alphaData = entries.slice(-24).map((e) => ({ value: e.value })); // Simplified representation of market movement

        // 5. Compound Annual Growth Rate (CAGR)
        let cagr = 0;
        if (entries.length > 0) {
            const first = entries[0];
            const last = entries[entries.length - 1];

            // For an expanding portfolio, we compare the final value to the total invested principal.
            const totalPrincipalInvested = last.principal > 0 ? last.principal : first.value;

            if (totalPrincipalInvested > 0 && last?.value > 0) {
                // Growth multiple (e.g. 7.19x cash-on-cash)
                const totalGrowthObj = last.value / totalPrincipalInvested;

                const dateLast = new Date(last.date);
                const dateFirst = new Date(first.date);

                if (!isNaN(dateLast.getTime()) && !isNaN(dateFirst.getTime())) {
                    const daysDiff = (dateLast - dateFirst) / (1000 * 60 * 60 * 24);
                    const yearsDiff = daysDiff / 365.25;

                    if (yearsDiff > 0) {
                        const calculatedCagr = (Math.pow(totalGrowthObj, 1 / yearsDiff) - 1) * 100;
                        if (!isNaN(calculatedCagr) && isFinite(calculatedCagr)) {
                            cagr = calculatedCagr;
                        }
                    }
                }
            }
        }

        // 6. Smart Insights
        let insight = null;
        if (entries.length > 1) {
            const currentVal = entries[entries.length - 1].value;
            const prevVal = entries[entries.length - 2].value;

            const prevMilestone = Math.floor(prevVal / 100000);
            const currentMilestone = Math.floor(currentVal / 100000);

            if (currentMilestone > prevMilestone) {
                insight = {
                    type: 'milestone',
                    title: 'Milestone Unlocked! 🎉',
                    message: `You just crossed the $${currentMilestone}00k wealth threshold this month. Incredible compounding.`
                };
            } else {
                let isBestMonth = true;
                const currentMonthGrowth = currentVal - prevVal;

                for (let i = 1; i < entries.length - 1; i++) {
                    const mGrowth = entries[i].value - entries[i - 1].value;
                    if (mGrowth > currentMonthGrowth) {
                        isBestMonth = false;
                        break;
                    }
                }

                if (isBestMonth && currentMonthGrowth > 0) {
                    insight = {
                        type: 'best_month',
                        title: 'Record Breaking Month 🚀',
                        message: `This was your single best performing month of all time, adding over $${fmt(currentMonthGrowth)} to your net worth.`
                    };
                }
            }
        }

        return {
            bestYear,
            bestYearGrowth: bestYearGrowth !== -Infinity ? bestYearGrowth : 0,
            longestStreak: maxStreak,
            alpha,
            cagr,
            insight,
            bestYearData,
            streakData,
            alphaData
        };
    }, [entries, benchmarks]);

    const positiveColor = themeColors?.primary || "#0d9488";

    return (
        <div style={{ display: "flex", flexDirection: "column", gap: "16px", marginBottom: "30px" }}>
            {/* Smart Insights Banner */}
            {stats.insight && (
                <div
                    className="glass-panel animate-in stagger-1"
                    style={{
                        padding: "20px 24px",
                        display: "flex",
                        alignItems: "center",
                        gap: "16px",
                        background: "linear-gradient(90deg, rgba(252, 211, 77, 0.1) 0%, rgba(252, 211, 77, 0.0) 100%)",
                        borderLeft: "4px solid #fcd34d",
                        position: "relative",
                        overflow: "hidden"
                    }}
                >
                    {stats.insight.type === 'milestone' && (
                        <div className="milestone-shimmer-bg" style={{ position: "absolute", inset: 0, zIndex: 0, pointerEvents: "none" }} />
                    )}
                    <div style={{ fontSize: "24px", zIndex: 1 }}>{stats.insight.type === 'milestone' ? "🎯" : "🔥"}</div>
                    <div style={{ zIndex: 1 }}>
                        <div style={{ color: "#fcd34d", fontWeight: 700, fontSize: "14px", marginBottom: "4px" }}>
                            {stats.insight.title}
                        </div>
                        <div style={{ color: "#cbd5e1", fontSize: "13px" }}>
                            {stats.insight.message}
                        </div>
                    </div>
                </div>
            )}

            {/* 4-Stat Grid */}
            <div
                style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(4, 1fr)",
                    gap: "16px",
                }}
            >
                {/* Best Year */}
                <div
                    className="glass-panel animate-in glass-card-hover stagger-1"
                    style={{
                        padding: "20px 24px",
                        display: "flex",
                        flexDirection: "column",
                        alignItems: "flex-start",
                        position: "relative",
                        overflow: "hidden"
                    }}
                >
                    <div style={{ position: "absolute", bottom: 0, left: 0, right: 0, height: "60%" }}>
                        <ResponsiveContainer width="100%" height="100%">
                            <BarChart data={stats.bestYearData} margin={{ top: 0, right: 0, left: 0, bottom: 0 }}>
                                <Bar dataKey="value" fill={positiveColor} fillOpacity={0.2} radius={[2, 2, 0, 0]} isAnimationActive={true} animationDuration={1500} />
                            </BarChart>
                        </ResponsiveContainer>
                    </div>
                    <div style={{ zIndex: 1, color: "#64748b", fontSize: "11px", fontWeight: 600, letterSpacing: "0.05em", textTransform: "uppercase", marginBottom: "8px" }}>
                        BEST YEAR ({stats.bestYear || "N/A"})
                    </div>
                    <div className="mono-num" style={{ zIndex: 1, color: positiveColor, fontSize: "28px", fontWeight: 700 }}>
                        +<AnimatedNumber value={stats.bestYearGrowth} />%
                    </div>
                </div>

                {/* Longest Streak */}
                <div
                    className="glass-panel animate-in glass-card-hover stagger-2"
                    style={{
                        padding: "20px 24px",
                        display: "flex",
                        flexDirection: "column",
                        alignItems: "flex-start",
                        position: "relative",
                        overflow: "hidden"
                    }}
                >
                    <div style={{ position: "absolute", bottom: 0, left: 0, right: 0, height: "60%" }}>
                        <ResponsiveContainer width="100%" height="100%">
                            <BarChart data={stats.streakData} margin={{ top: 0, right: 0, left: 0, bottom: 0 }}>
                                <Bar dataKey="value" fill={themeColors?.secondary || "#3b82f6"} fillOpacity={0.2} radius={[2, 2, 0, 0]} isAnimationActive={true} animationDuration={1500} />
                            </BarChart>
                        </ResponsiveContainer>
                    </div>
                    <div style={{ zIndex: 1, color: "#64748b", fontSize: "11px", fontWeight: 600, letterSpacing: "0.05em", textTransform: "uppercase", marginBottom: "8px" }}>
                        LONGEST STREAK
                    </div>
                    <div className="mono-num" style={{ zIndex: 1, color: themeColors?.secondary || "#3b82f6", fontSize: "28px", fontWeight: 700 }}>
                        <AnimatedNumber value={stats.longestStreak} /> <span style={{ fontSize: "14px", color: "#94a3b8", fontWeight: 400 }}>months</span>
                    </div>
                </div>

                {/* Market Beat */}
                <div
                    className="glass-panel animate-in glass-card-hover stagger-3"
                    style={{
                        padding: "20px 24px",
                        display: "flex",
                        flexDirection: "column",
                        alignItems: "flex-start",
                        position: "relative",
                        overflow: "hidden"
                    }}
                >
                    <div style={{ position: "absolute", bottom: 0, left: 0, right: 0, height: "80%" }}>
                        <ResponsiveContainer width="100%" height="100%">
                            <AreaChart data={stats.alphaData} margin={{ top: 0, right: 0, left: 0, bottom: 0 }}>
                                <defs>
                                    <linearGradient id="colorAlpha" x1="0" y1="0" x2="0" y2="1">
                                        <stop offset="5%" stopColor={stats.alpha >= 0 ? positiveColor : "#ef4444"} stopOpacity={0.3} />
                                        <stop offset="95%" stopColor={stats.alpha >= 0 ? positiveColor : "#ef4444"} stopOpacity={0} />
                                    </linearGradient>
                                </defs>
                                <Area type="monotone" dataKey="value" stroke={stats.alpha >= 0 ? positiveColor : "#ef4444"} strokeWidth={2} strokeOpacity={0.5} fillOpacity={1} fill="url(#colorAlpha)" isAnimationActive={true} animationDuration={1500} />
                            </AreaChart>
                        </ResponsiveContainer>
                    </div>
                    <div style={{ zIndex: 1, color: "#64748b", fontSize: "11px", fontWeight: 600, letterSpacing: "0.05em", textTransform: "uppercase", marginBottom: "8px" }}>
                        MARKET BEAT
                    </div>
                    <div className="mono-num" style={{ zIndex: 1, color: stats.alpha >= 0 ? positiveColor : "#ef4444", fontSize: "28px", fontWeight: 700 }}>
                        {stats.alpha >= 0 ? "+" : ""}<AnimatedNumber value={stats.alpha} />%
                    </div>
                </div>

                {/* CAGR ALL-TIME */}
                <div
                    className="glass-panel animate-in glass-card-hover stagger-4"
                    style={{
                        padding: "20px 24px",
                        display: "flex",
                        flexDirection: "column",
                        alignItems: "flex-start",
                        position: "relative",
                        overflow: "hidden"
                    }}
                >
                    <div style={{ position: "absolute", bottom: 0, left: 0, right: 0, height: "60%" }}>
                        <ResponsiveContainer width="100%" height="100%">
                            <AreaChart data={stats.alphaData} margin={{ top: 0, right: 0, left: 0, bottom: 0 }}>
                                <defs>
                                    <linearGradient id="colorCagr" x1="0" y1="0" x2="0" y2="1">
                                        <stop offset="5%" stopColor="#8b5cf6" stopOpacity={0.3} />
                                        <stop offset="95%" stopColor="#8b5cf6" stopOpacity={0} />
                                    </linearGradient>
                                </defs>
                                <Area type="monotone" dataKey="value" stroke="#8b5cf6" strokeWidth={2} strokeOpacity={0.5} fillOpacity={1} fill="url(#colorCagr)" isAnimationActive={true} animationDuration={1500} />
                            </AreaChart>
                        </ResponsiveContainer>
                    </div>
                    <div style={{ zIndex: 1, color: "#64748b", fontSize: "11px", fontWeight: 600, letterSpacing: "0.05em", textTransform: "uppercase", marginBottom: "8px" }}>
                        CAGR (ALL-TIME)
                    </div>
                    <div className="mono-num" style={{ zIndex: 1, color: "#a78bfa", fontSize: "28px", fontWeight: 700 }}>
                        <AnimatedNumber value={stats.cagr} />%
                    </div>
                </div>
            </div>
        </div>
    );
});
