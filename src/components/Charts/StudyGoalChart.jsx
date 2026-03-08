import React from "react";
import {
  ComposedChart,
  Line,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  ReferenceLine,
  Cell,
  LabelList,
} from "recharts";
import { subDays, format } from "date-fns";

const StudyGoalChart = ({ logs, dailyGoalMins = 120, animate = true }) => {
  // Show last 7 days for detail
  const days = 7;
  const today = new Date();

  const logMap = {};
  logs.forEach((log) => {
    const dateKey = log.session_date || log.date; // Handle both live and existing data variations
    if (!logMap[dateKey]) logMap[dateKey] = 0;
    logMap[dateKey] +=
      Number(log.duration_mins) || Number(log.durationMins) || 0;
  });

  const data = [];
  for (let i = days - 1; i >= 0; i--) {
    const d = subDays(today, i);
    const dateStr = format(d, "yyyy-MM-dd");
    const dayName = format(d, "EEE"); // Mon, Tue, etc

    const studyMins = logMap[dateStr] || 0;

    data.push({
      dateStr,
      dayName,
      "Study Time (mins)": studyMins,
      Goal: dailyGoalMins,
      metGoal: studyMins >= dailyGoalMins,
    });
  }

  // Custom Formatter for tooltips
  const CustomTooltip = ({ active, payload, label }) => {
    if (active && payload && payload.length) {
      return (
        <div className="glass-panel" style={{ padding: "10px" }}>
          <p style={{ margin: 0, fontWeight: "bold" }}>{label}</p>
          {payload.map((entry, index) => {
            if (entry.name === "Goal") return null; // Hide the goal line from the hover tooltip completely
            return (
              <p
                key={index}
                style={{
                  margin: "4px 0 0",
                  color: entry.payload.metGoal ? "#10b981" : "#f43f5e",
                }}
              >
                {entry.name}: {Math.round(entry.value)} mins
              </p>
            );
          })}
        </div>
      );
    }
    return null;
  };

  const todayDateStr = format(today, "yyyy-MM-dd");
  const todayMins = logMap[todayDateStr] || 0;
  const timeLeft = Math.max(0, dailyGoalMins - todayMins);

  return (
    <div style={{ width: "100%", display: "flex", flexDirection: "column" }}>
      <div
        style={{
          display: "flex",
          justifyContent: "flex-end",
          marginBottom: "10px",
        }}
      >
        <div
          style={{
            padding: "0.5rem 1rem",
            borderRadius: "20px",
            background:
              timeLeft === 0
                ? "rgba(16, 185, 129, 0.1)"
                : "rgba(244, 63, 94, 0.1)",
            border: `1px solid ${timeLeft === 0 ? "#10b981" : "#f43f5e"}`,
            color: timeLeft === 0 ? "#10b981" : "#f43f5e",
            fontWeight: "bold",
            fontSize: "0.875rem",
          }}
        >
          {timeLeft === 0
            ? "🎉 Goal Reached Today!"
            : `⏳ ${!animate && timeLeft % 1 !== 0 ? timeLeft.toFixed(2) : Math.round(timeLeft)} mins left today`}
        </div>
      </div>

      <div style={{ width: "100%", height: 260 }}>
        <ResponsiveContainer>
          <ComposedChart
            data={data}
            margin={{
              top: 20,
              right: 20,
              bottom: 20,
              left: -20,
            }}
          >
            <CartesianGrid
              strokeDasharray="3 3"
              stroke="rgba(255,255,255,0.05)"
              vertical={false}
            />
            <XAxis
              dataKey="dayName"
              stroke="var(--text-muted)"
              tick={{ fill: "var(--text-muted)" }}
              axisLine={false}
              tickLine={false}
              dy={10}
            />
            <YAxis
              stroke="var(--text-muted)"
              tick={{ fill: "var(--text-muted)" }}
              axisLine={false}
              tickLine={false}
              domain={[0, 150]}
            />
            <Tooltip content={<CustomTooltip />} />

            <Bar
              dataKey="Study Time (mins)"
              barSize={20}
              radius={[4, 4, 0, 0]}
              isAnimationActive={animate}
            >
              {data.map((entry, index) => (
                <Cell
                  key={`cell-${index}`}
                  fill={entry.metGoal ? "#10b981" : "#f43f5e"}
                />
              ))}
              <LabelList
                dataKey="Study Time (mins)"
                position="top"
                formatter={(value) =>
                  value > 0
                    ? !animate && value % 1 !== 0
                      ? value.toFixed(2)
                      : Math.round(value)
                    : ""
                }
                fill="var(--text-muted)"
                fontSize={12}
                dy={-5}
              />
            </Bar>

            <ReferenceLine
              y={dailyGoalMins}
              stroke="#f43f5e"
              strokeDasharray="5 5"
              strokeWidth={2}
              label={{
                value: `${dailyGoalMins}m Goal`,
                position: "right",
                fill: "#f43f5e",
                fontSize: 10,
                fontWeight: "bold",
              }}
            />
          </ComposedChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
};

export default StudyGoalChart;
