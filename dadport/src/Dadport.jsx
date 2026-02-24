import { useState, useEffect, useMemo, useRef, useCallback } from "react";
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
} from "recharts";
import { parseCSV } from "./lib/parseCsv";
import { getBenchmarkRefreshKey } from "./lib/benchmark";
import "./styles.css";
import HeaderStats from "./components/HeaderStats";
import ChartArea from "./components/ChartArea";
import Ledger from "./components/Ledger";
import HighlightReel from "./components/HighlightReel";
import { fetchAndStitchBrokers } from './utils/DataStitcher';

// --- CONSTANTS & CONFIG ---
const extractYearsFromEntries = (entries) => {
  const yearsSet = new Set();
  if (entries && Array.isArray(entries)) {
    entries.forEach((e) => {
      if (e && e.date && typeof e.date === "string") {
        const year = e.date.slice(0, 4);
        yearsSet.add(year);
      }
    });
  }
  return Array.from(yearsSet).sort();
};

const OVERLAY_COLORS = [
  "#ef5350",
  "#ec407a",
  "#ab47bc",
  "#7e57c2",
  "#5c6bc0",
  "#42a5f5",
  "#29b6f6",
  "#26c6da",
  "#26a69a",
  "#66bb6a",
  "#9ccc65",
  "#d4e157",
];

const TIMEFRAMES = [
  { key: "1m", label: "1M", months: 1 },
  { key: "3m", label: "3M", months: 3 },
  { key: "1y", label: "1Y", months: 12 },
  { key: "all", label: "All", months: null },
];

// --- UTILS ---
const fmt = (n) =>
  n.toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

const formatDatePretty = (dateStr) => {
  if (!dateStr || dateStr.includes("Start") || dateStr === "0") return dateStr;
  const d = new Date(dateStr);
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
};

async function loadFromStorage() {
  const res = await fetch(
    "https://docs.google.com/spreadsheets/d/e/2PACX-1vR0RCmN9uf0TXrcan5bx33Yp-M_SP4KGF1mXBU_q_pc1YCjZMlFI30GjnPrP-fSJbKtY8vUZFRmqaZx/pub?gid=148955930&single=true&output=csv&t=" +
    Date.now()
  );
  const text = await res.text();
  return parseCSV(text);
}

async function loadHybridBenchmarks() {
  try {
    // 1. Load the 15-year History from your local CSV
    const res = await fetch('/benchmarks.csv');
    const text = await res.text();
    const rows = text.split('\n').slice(1);

    let sp500 = [];
    let nasdaq = [];

    rows.forEach(row => {
      if (!row.trim()) return;
      const [date, spy, qqq] = row.split(',');
      if (date && spy && qqq) {
        sp500.push({ date: date.trim(), close: Number(spy) });
        nasdaq.push({ date: date.trim(), close: Number(qqq) });
      }
    });

    // 2. Fetch the "Live Bridge" from MarketStack (1-Year Limit)
    const accessKey = import.meta.env.VITE_MARKETSTACK_KEY;
    if (accessKey) {
      const dateFrom = new Date();
      dateFrom.setFullYear(dateFrom.getFullYear() - 1);
      const dateFromStr = dateFrom.toISOString().slice(0, 10);

      const apiRes = await fetch(
        `https://api.marketstack.com/v1/eod?access_key=${accessKey}&symbols=SPY,QQQ&sort=ASC&date_from=${dateFromStr}&limit=1000`
      );

      if (apiRes.ok) {
        const apiData = await apiRes.json();
        const apiRows = Array.isArray(apiData?.data) ? apiData.data : [];

        apiRows.forEach(r => {
          const symbol = String(r?.symbol || "").toUpperCase();
          const date = String(r?.date || "").slice(0, 10); // Standardize to YYYY-MM-DD
          const close = Number(r?.close);
          if (!date || !close) return;

          // Stitch: Only add if the date is NEWER than the last CSV entry
          if (symbol.startsWith("SPY")) {
            if (!sp500.some(p => p.date === date)) sp500.push({ date, close });
          } else if (symbol.startsWith("QQQ")) {
            if (!nasdaq.some(p => p.date === date)) nasdaq.push({ date, close });
          }
        });

        sp500.sort((a, b) => a.date.localeCompare(b.date));
        nasdaq.sort((a, b) => a.date.localeCompare(b.date));
      }
    }

    return { sp500, nasdaq };
  } catch (error) {
    console.error("Benchmark Bridge Error:", error);
    return { sp500: [], nasdaq: [] };
  }
}

// --- ANIMATED NUMBER COMPONENT ---
export const AnimatedNumber = ({ value, duration = 1200 }) => {
  const [displayValue, setDisplayValue] = useState(value);
  const prevValueRef = useRef(value);

  useEffect(() => {
    let animationFrame;
    let start = prevValueRef.current;
    const end = value;
    if (start === end) {
      prevValueRef.current = value;
      return;
    }

    if (Math.abs(end - start) < 10) {
      setDisplayValue(end);
      prevValueRef.current = value;
      return;
    }

    const startTime = performance.now();

    const animate = (currentTime) => {
      const elapsed = currentTime - startTime;
      const progress = Math.min(elapsed / duration, 1);
      const ease = progress === 1 ? 1 : 1 - Math.pow(2, -10 * progress);

      const current = start + (end - start) * ease;
      setDisplayValue(current);

      if (progress < 1) {
        animationFrame = requestAnimationFrame(animate);
      }
    };

    animationFrame = requestAnimationFrame(animate);

    prevValueRef.current = value;
    return () => {
      if (animationFrame) cancelAnimationFrame(animationFrame);
    };
  }, [value, duration]);

  return fmt(displayValue);
};

export default function Dadport() {
  const [entries, setEntries] = useState([]);
  const [view, setView] = useState("overall");
  const [loading, setLoading] = useState(true);

  // NEW STATES
  const [privacyMode, setPrivacyMode] = useState(false);
  const [hiddenYears, setHiddenYears] = useState(new Set());
  const [highlightedYear, setHighlightedYear] = useState(null);
  const [metric, setMetric] = useState("value");
  const [scaleType, setScaleType] = useState("linear");

  // NEW: State for tooltip to ensure it renders reliably
  const [hoveredMonthStats, setHoveredMonthStats] = useState(null);
  const [activePoint, setActivePoint] = useState(null);
  const [showSp500, setShowSp500] = useState(false);
  const [showNasdaq, setShowNasdaq] = useState(false);
  const [showProjection, setShowProjection] = useState(false);
  const [showDrawdown, setShowDrawdown] = useState(false);
  const [benchmarks, setBenchmarks] = useState({ sp500: [], nasdaq: [] });
  const [timeframe, setTimeframe] = useState("all");

  const loadDadData = useCallback(async () => {
    setLoading(true);
    try {
      // Pointing the stitcher at the user's combined file
      const fullHistory = await fetchAndStitchBrokers([
        '/CombinedBrokers.csv'
      ]);

      // Feed the stitched data directly into your existing state!
      setEntries(fullHistory);
    } catch (error) {
      console.error("Failed to stitch broker data:", error);
    }
    setLoading(false);
  }, []);
  useEffect(() => {
    loadDadData();
  }, []); // Run once on mount

  useEffect(() => {
    const fetchBenchmarks = async () => {
      try {
        const data = await loadHybridBenchmarks(); // Pointing to the new function
        setBenchmarks(data);
      } catch {
        setBenchmarks({ sp500: [], nasdaq: [] });
      }
    };

    fetchBenchmarks();
  }, []);

  const sortedEntries = useMemo(
    () => [...entries].sort((a, b) => a.date.localeCompare(b.date)),
    [entries]
  );

  const yearsArray = useMemo(() => extractYearsFromEntries(sortedEntries), [sortedEntries]);

  const yearsWithData = useMemo(() => {
    const s = new Set(yearsArray);
    return s;
  }, [yearsArray]);

  // Keyboard Navigation
  useEffect(() => {
    const handleKey = (e) => {
      if (e.key === "ArrowLeft") {
        if (view === "overall") return;
        if (view === "100x") {
          setView("overall");
          return;
        }
        if (view === "overlay") {
          setView("100x");
          return;
        }

        const currentYearIdx = yearsArray.indexOf(view);
        if (currentYearIdx > 0) {
          setView(yearsArray[currentYearIdx - 1]);
          return;
        }
        setView("overlay");
      }
      if (e.key === "ArrowRight") {
        if (view === "overall") {
          setView("100x");
          return;
        }
        if (view === "100x") {
          setView("overlay");
          return;
        }
        if (view === "overlay") {
          if (yearsArray.length > 0) {
            setView(yearsArray[0]);
          }
          return;
        }

        const currentYearIdx = yearsArray.indexOf(view);
        if (currentYearIdx >= 0 && currentYearIdx < yearsArray.length - 1) {
          setView(yearsArray[currentYearIdx + 1]);
        }
      }
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [view, yearsArray]);

  const effectiveStart = useMemo(
    () => (sortedEntries.length ? sortedEntries[0].value : 0),
    [sortedEntries]
  );

  const chartData = useMemo(() => {
    if (!sortedEntries.length) return [];

    // --- OVERLAY MODE ---
    if (view === "overlay") {
      const dayMap = new Map();

      // 1. Calculate Baselines for each year
      const yearBaselines = {};
      yearsArray.forEach((year) => {
        const prevYearEntries = sortedEntries.filter((e) => {
          const eYear = e.date.slice(0, 4);
          return eYear === String(parseInt(year) - 1);
        });

        if (prevYearEntries.length > 0) {
          yearBaselines[year] = prevYearEntries[prevYearEntries.length - 1].value;
        } else {
          const thisYearEntries = sortedEntries.filter(
            (e) => e.date.slice(0, 4) === year
          );
          if (thisYearEntries.length > 0) {
            yearBaselines[year] = thisYearEntries[0].value;
          }
        }
      });

      // 2. Process ALL entries onto specific days
      sortedEntries.forEach((e) => {
        const dObj = new Date(e.date + "T00:00:00");
        const dayOfYear = Math.floor((dObj - new Date(dObj.getFullYear(), 0, 0)) / (1000 * 60 * 60 * 24));
        const dayKey = String(dayOfYear).padStart(3, "0");
        const eYear = e.date.slice(0, 4);
        const base = yearBaselines[eYear];

        if (base === undefined) return;

        if (!dayMap.has(dayKey)) {
          dayMap.set(dayKey, { label: dayKey });
        }

        const entry = dayMap.get(dayKey);
        let val = e.value;

        if (metric === "profit") val = e.value - base;
        if (metric === "percent") val = ((e.value - base) / base) * 100;

        entry[eYear] = val;
      });

      // 3. Extrapolate / Interpolate Data for a dense matrix (0 to 365)
      const denseArray = [];
      const currentYear = new Date().getFullYear().toString();

      // We need to know the actual sparse points for each year to interpolate between them
      const yearPoints = {};
      yearsArray.forEach(year => {
        yearPoints[year] = [];
        for (let [dayStr, data] of dayMap.entries()) {
          const dayNum = parseInt(dayStr, 10);
          if (data[year] !== undefined) {
            yearPoints[year].push({ day: dayNum, val: data[year] });
          }
        }
        // sort points chronologically by day
        yearPoints[year].sort((a, b) => a.day - b.day);
      });

      for (let i = 0; i <= 366; i++) {
        // User requested removing leading zeros from the axis scale (e.g. "014" -> "14")
        const dayKey = String(i);
        const dayObj = { label: dayKey };

        yearsArray.forEach(year => {
          const pts = yearPoints[year];
          if (!pts || pts.length === 0) return;

          let exact = null;
          let prev = null;
          let next = null;

          // Find surrounding sparse data points
          for (let j = 0; j < pts.length; j++) {
            if (pts[j].day === i) {
              exact = pts[j];
              break;
            } else if (pts[j].day < i) {
              prev = pts[j];
            } else if (pts[j].day > i && !next) {
              next = pts[j];
              break;
            }
          }

          if (exact) {
            dayObj[year] = exact.val;
          } else if (prev && next) {
            // Linearly interpolate exactly between known past and future points
            const fraction = (i - prev.day) / (next.day - prev.day);
            dayObj[year] = prev.val + (next.val - prev.val) * fraction;
          } else if (prev && !next) {
            // We have passed the final recorded point for this year.
            if (year === currentYear) {
              // Do not draw a flat line into the future for the current active year
              dayObj[year] = null;
            } else {
              // For historical years, stretch the final balance until Day 365
              dayObj[year] = prev.val;
            }
          } else if (!prev && next) {
            // Before the very first point of the year, interpolate smoothly from Day 0 Baseline
            const base = yearBaselines[year];
            if (base !== undefined) {
              const startVal = metric === "value" ? base : 0;
              const fraction = i / next.day;
              dayObj[year] = startVal + (next.val - startVal) * fraction;
            }
          }
        });

        denseArray.push(dayObj);
      }

      // 4. Timeframe slicing for Year Overlay (1M = 30 days, 3M = 90 days, 1Y = all)
      let maxDays = 366;
      if (timeframe === "1m") maxDays = 30;
      if (timeframe === "3m") maxDays = 90;

      return denseArray.slice(0, maxDays + 1);
    }

    // --- OVERALL / 100x / SINGLE MONTH ---
    let dataToProcess = [];
    let baseline = effectiveStart;

    if (view === "overall" || view === "100x") {
      dataToProcess = sortedEntries;
      baseline = effectiveStart;
    } else {
      dataToProcess = sortedEntries.filter(
        (e) => e.date.slice(0, 4) === view
      );

      if (dataToProcess.length) {
        const firstEntryIdx = sortedEntries.indexOf(dataToProcess[0]);
        const prevEntry =
          firstEntryIdx > 0 ? sortedEntries[firstEntryIdx - 1] : null;
        baseline = prevEntry ? prevEntry.value : dataToProcess[0].value;
      }
    }

    if (!dataToProcess.length) return [];

    const mapped = dataToProcess.map((e) => {
      let val = e.value;
      const target = effectiveStart * 100;

      if (view === "100x" && metric === "percent") {
        val = (e.value / target) * 100;
      } else if (metric === "profit") {
        val = e.value - baseline;
      } else if (metric === "percent") {
        val = ((e.value - baseline) / baseline) * 100;
      }

      return {
        label:
          view === "overall" || view === "100x"
            ? formatDatePretty(e.date)
            : e.date.slice(8),
        date: e.date,
        originalBalance: e.value,
        originalPrincipal: e.principal || 0,
        value: val,
        isBaseline: false,
      };
    });

    if (view !== "overall" && view !== "100x" && dataToProcess.length > 0) {
      const firstEntryIdx = sortedEntries.indexOf(dataToProcess[0]);
      const prevEntry = firstEntryIdx > 0 ? sortedEntries[firstEntryIdx - 1] : null;

      if (metric !== "value") {
        if (Math.abs(mapped[0].value) > 0.0001) {
          const fallbackDate = new Date(dataToProcess[0].date);
          fallbackDate.setDate(fallbackDate.getDate() - 1);
          const safeDate = prevEntry ? prevEntry.date : fallbackDate.toISOString().split("T")[0];

          mapped.unshift({
            label: "Start",
            date: safeDate,
            originalBalance: baseline,
            originalPrincipal: prevEntry ? (prevEntry.principal || 0) : 0,
            value: 0,
            isBaseline: true,
          });
        }
      } else {
        if (prevEntry) {
          mapped.unshift({
            label: "Start",
            date: prevEntry.date,
            originalBalance: prevEntry.value,
            originalPrincipal: prevEntry.principal || 0,
            value: prevEntry.value,
            isBaseline: true,
          });
        }
      }
    }

    return mapped;
  }, [sortedEntries, view, effectiveStart, metric, yearsArray, timeframe]);

  const displayedChartData = useMemo(() => {
    if (!chartData.length) return chartData;
    if (view === "overlay") return chartData;
    if (timeframe === "all") return chartData;

    const option = TIMEFRAMES.find((t) => t.key === timeframe);
    if (!option || !option.months) return chartData;

    const now = new Date();
    const cutoff = new Date(now);
    cutoff.setMonth(cutoff.getMonth() - option.months);
    const cutoffStr = cutoff.toISOString().slice(0, 10);

    return chartData.filter((pt) => pt.date >= cutoffStr || pt.isProjection);
  }, [chartData, timeframe]);

  const viewBaseline = useMemo(() => {
    if (view === "overall" || view === "100x") return effectiveStart;
    if (view === "overlay") return effectiveStart;

    const yearEntries = sortedEntries.filter(
      (e) => e.date.slice(0, 4) === view
    );
    if (!yearEntries.length) return effectiveStart;

    const firstEntryIdx = sortedEntries.indexOf(yearEntries[0]);
    const prevEntry = firstEntryIdx > 0 ? sortedEntries[firstEntryIdx - 1] : null;
    return prevEntry ? prevEntry.value : yearEntries[0].value;
  }, [view, sortedEntries, effectiveStart]);

  const chartDataWithBenchmarks = useMemo(() => {
    if (
      !displayedChartData.length ||
      view === "overlay" ||
      (!showSp500 && !showNasdaq)
    )
      return displayedChartData;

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

    const anchorDate = displayedChartData[0]?.date;
    if (!anchorDate) return displayedChartData;

    const spBaseClose = getCloseOnOrBefore(benchmarks.sp500, anchorDate);
    const nqBaseClose = getCloseOnOrBefore(benchmarks.nasdaq, anchorDate);
    const target100x = effectiveStart * 100 || 1;

    // Simulate purchasing initial shares using the localized starting balance
    let spShares = spBaseClose ? viewBaseline / spBaseClose : 0;
    let nqShares = nqBaseClose ? viewBaseline / nqBaseClose : 0;

    // Track principal deposits happening within this view window
    let previousPrincipal = displayedChartData[0]?.originalPrincipal || 0;

    return displayedChartData.map((point) => {
      const spPointClose = getCloseOnOrBefore(benchmarks.sp500, point.date);
      const nqPointClose = getCloseOnOrBefore(benchmarks.nasdaq, point.date);

      // Add DCA virtual shares if new cash was deposited this month
      const currentPrincipal = point.originalPrincipal || 0;
      const addedCash = currentPrincipal - previousPrincipal;

      if (addedCash > 0) {
        if (spPointClose) spShares += addedCash / spPointClose;
        if (nqPointClose) nqShares += addedCash / nqPointClose;
      }

      previousPrincipal = currentPrincipal;

      const spBenchmarkValue = spShares * (spPointClose || 0);
      const nqBenchmarkValue = nqShares * (nqPointClose || 0);

      const mapBenchmarkVal = (benchmarkValue) => {
        if (!benchmarkValue) return null;
        if (view === "100x" && metric === "percent") {
          return (benchmarkValue / target100x) * 100;
        }
        if (metric === "profit") return benchmarkValue - viewBaseline;
        if (metric === "percent") {
          return viewBaseline > 0
            ? ((benchmarkValue - viewBaseline) / viewBaseline) * 100
            : 0;
        }
        return benchmarkValue;
      };

      return {
        ...point,
        sp500Compare: mapBenchmarkVal(spBenchmarkValue),
        nasdaqCompare: mapBenchmarkVal(nqBenchmarkValue),
      };
    });
  }, [
    displayedChartData,
    view,
    showSp500,
    showNasdaq,
    benchmarks,
    metric,
    viewBaseline,
    effectiveStart,
  ]);

  const stats = useMemo(() => {
    const last = sortedEntries.length
      ? sortedEntries[sortedEntries.length - 1]
      : null;

    // Extract true total invested amount, falling back to the start balance if missing
    const totalPrincipal = last && last.principal > 0 ? last.principal : effectiveStart;

    const overallPnl = last ? last.value - totalPrincipal : 0;
    const overallPct = totalPrincipal > 0 ? (overallPnl / totalPrincipal) * 100 : 0;
    const overallMulti = totalPrincipal > 0 && last ? last.value / totalPrincipal : 0;

    let yearPnl = 0,
      yearPct = 0;

    if (view !== "overall" && view !== "100x" && view !== "overlay") {
      const ye = sortedEntries.filter(
        (e) => e.date.slice(0, 4) === view
      );
      if (ye.length) {
        const firstEntryIdx = sortedEntries.indexOf(ye[0]);
        const prevEntry =
          firstEntryIdx > 0 ? sortedEntries[firstEntryIdx - 1] : null;

        const startBalance = prevEntry ? prevEntry.value : ye[0].value;
        const endBalance = ye[ye.length - 1].value;

        const startPrincipal = prevEntry ? (prevEntry.principal || 0) : (ye[0].principal || 0);
        const endPrincipal = ye[ye.length - 1].principal || 0;
        const principalAddedThisYear = endPrincipal - startPrincipal;

        yearPnl = (endBalance - startBalance) - principalAddedThisYear;
        yearPct = startBalance > 0 ? (yearPnl / startBalance) * 100 : 0;
      }
    }

    // ORACLE PREDICTION
    let projectedDate = null;
    let avgDailyGrowth = 0;

    if (sortedEntries.length > 1) {
      const first = sortedEntries[0];
      const lastEntry = sortedEntries[sortedEntries.length - 1];
      const daysTotal =
        (new Date(lastEntry.date) - new Date(first.date)) /
        (1000 * 60 * 60 * 24);

      if (daysTotal > 0 && lastEntry.balance > first.balance) {
        avgDailyGrowth =
          Math.pow(lastEntry.balance / first.balance, 1 / daysTotal) - 1;
        const target = effectiveStart * 100;
        if (lastEntry.balance < target && avgDailyGrowth > 0) {
          const daysRemaining =
            Math.log(target / lastEntry.balance) / Math.log(1 + avgDailyGrowth);
          const finish = new Date();
          finish.setDate(finish.getDate() + daysRemaining);
          projectedDate = finish.toLocaleDateString("en-US", {
            month: "short",
            day: "numeric",
            year: "numeric",
          });
        }
      }
    }

    return {
      overallPnl,
      overallPct,
      overallMulti,
      monthPnl: yearPnl,
      monthPct: yearPct,
      currentBalance: last?.value ?? 0,
      projectedDate,
      avgDailyGrowth,
      totalPrincipal, // Ensure we expose the total principal
    };
  }, [sortedEntries, effectiveStart, view]);

  const scrubbedHeaderStats = useMemo(() => {
    if (!activePoint?.originalBalance) return null;

    const scrubbedBalance = activePoint.originalBalance;
    const scrubbedPrincipal = activePoint.originalPrincipal || effectiveStart;
    const scrubbedPnl = scrubbedBalance - scrubbedPrincipal;
    const scrubbedPct =
      scrubbedPrincipal > 0 ? (scrubbedPnl / scrubbedPrincipal) * 100 : 0;

    return {
      balance: scrubbedBalance,
      pnl: scrubbedPnl,
      pct: scrubbedPct,
      date: activePoint.date,
      principal: scrubbedPrincipal,
    };
  }, [activePoint, effectiveStart]);

  const activeHeaderBalance = scrubbedHeaderStats
    ? scrubbedHeaderStats.balance
    : stats.currentBalance;
  const activeHeaderPnl = scrubbedHeaderStats
    ? scrubbedHeaderStats.pnl
    : stats.overallPnl;
  const activeHeaderPct = scrubbedHeaderStats
    ? scrubbedHeaderStats.pct
    : stats.overallPct;

  const activePrincipal = scrubbedHeaderStats
    ? scrubbedHeaderStats.principal
    : (stats.totalPrincipal || effectiveStart);

  const activeHeaderMulti =
    activePrincipal > 0 ? activeHeaderBalance / activePrincipal : 0;

  const activeHeaderDate = scrubbedHeaderStats
    ? scrubbedHeaderStats.date
    : null;
  const isScrubbing = !!scrubbedHeaderStats;

  // --- BUTTON HOVER STATS ---
  const allYearFinals = useMemo(() => {
    const stats = {};
    yearsArray.forEach((year) => {
      const ye = sortedEntries.filter(
        (e) => e.date.slice(0, 4) === year
      );
      if (!ye.length) return;

      const lastEntry = ye[ye.length - 1];
      const prevYearEntries = sortedEntries.filter(
        (e) => e.date.slice(0, 4) === String(parseInt(year) - 1)
      );
      let base = 0;
      if (prevYearEntries.length > 0) {
        base = prevYearEntries[prevYearEntries.length - 1].value;
      } else {
        base = ye[0].value;
      }

      stats[year] = {
        value: lastEntry.value,
        profit: lastEntry.value - base,
        percent: base > 0 ? ((lastEntry.value - base) / base) * 100 : 0,
      };
    });
    return stats;
  }, [sortedEntries, yearsArray]);

  // Theme Logic
  const isWinning = activeHeaderPnl >= 0;

  const themeColors = useMemo(() => {
    return isWinning
      ? {
        primary: "#10b981", // Emerald 500
        secondary: "#3b82f6", // Blue 500
        glow: "rgba(16, 185, 129, 0.4)",
      }
      : {
        primary: "#ef4444", // Red 500
        secondary: "#8b5cf6", // Violet 500
        glow: "rgba(239, 68, 68, 0.4)",
      };
  }, [isWinning]);

  const semanticColors = useMemo(() => ({
    positive: "#10b981",
    negative: "#ef4444",
  }), []);

  // Functions moved to ChartArea to prevent re-renders

  // Check last data point for color logic
  const isPositiveValue =
    chartData.length > 0 &&
    chartData[chartData.length - 1].value >=
    (metric === "value" ? chartData[0].value : 0);
  const areaColor = isPositiveValue ? themeColors.primary : "#ef4444";

  // Is a specific year selected?
  const isYearView = !["overall", "100x", "overlay"].includes(view);
  const selectedYearName = isYearView ? view : "";

  return (
    <div className="dadport-root">
      {/* --- AURORA BACKGROUND --- */}
      <div className="background-container">
        <div
          className="aurora-gradient-1"
          style={{
            background: `radial-gradient(circle, ${themeColors.primary} 0%, transparent 70%)`,
          }}
        />
        <div
          className="aurora-gradient-2"
          style={{
            background: `radial-gradient(circle, ${themeColors.secondary} 0%, transparent 70%)`,
          }}
        />
      </div>

      {/* --- CONTENT CONTAINER --- */}
      <div className="dadport-container">
        <HeaderStats
          data={sortedEntries}
          metric={metric}
          setMetric={setMetric}
          privacyMode={privacyMode}
          setPrivacyMode={setPrivacyMode}
          onRefresh={loadDadData}
          loading={loading}
          view={view}
          scaleType={scaleType}
          setScaleType={setScaleType}
          // The explicit overridden stats so that HeaderStats doesn't re-calculate the wrong thing
          activeHeaderBalance={activeHeaderBalance}
          activeHeaderPnl={activeHeaderPnl}
          activeHeaderPct={activeHeaderPct}
          activeHeaderMulti={activeHeaderMulti}
          activeHeaderDate={activeHeaderDate}
          isScrubbing={isScrubbing}
        />

        <ChartArea
          view={view}
          setView={setView}
          timeframe={timeframe}
          setTimeframe={setTimeframe}
          yearsWithData={yearsWithData}
          yearsArray={yearsArray}
          allYearFinals={allYearFinals}
          hoveredMonthStats={hoveredMonthStats}
          setHoveredMonthStats={setHoveredMonthStats}
          showSp500={showSp500}
          setShowSp500={setShowSp500}
          showNasdaq={showNasdaq}
          setShowNasdaq={setShowNasdaq}
          showProjection={showProjection}
          setShowProjection={setShowProjection}
          showDrawdown={showDrawdown}
          setShowDrawdown={setShowDrawdown}
          themeColors={themeColors}
          semanticColors={semanticColors}
          chartDataWithBenchmarks={chartDataWithBenchmarks}
          loading={loading}
          displayedChartData={displayedChartData}
          onScrub={setActivePoint}
          metric={metric}
          privacyMode={privacyMode}
          effectiveStart={effectiveStart}
          areaColor={areaColor}
          OVERLAY_COLORS={OVERLAY_COLORS}
          TIMEFRAMES={TIMEFRAMES}
          hiddenYears={hiddenYears}
          setHiddenYears={setHiddenYears}
          highlightedYear={highlightedYear}
          setHighlightedYear={setHighlightedYear}
          scaleType={scaleType}
          formatDatePretty={formatDatePretty}
          fmt={fmt}
          entries={sortedEntries}
        />

        <HighlightReel
          entries={sortedEntries}
          benchmarks={benchmarks}
          themeColors={themeColors}
        />

        <Ledger
          sortedEntries={sortedEntries}
          privacyMode={privacyMode}
          formatDatePretty={formatDatePretty}
          fmt={fmt}
          semanticColors={semanticColors}
          activePoint={activePoint}
        />
      </div>
    </div>
  );
}
