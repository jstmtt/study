import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  differenceInDays,
  parseISO,
  subHours,
  isAfter,
  format,
} from "date-fns";
import { BookOpen, Target, Clock, AlertCircle, Users } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useStore } from "../context/StoreContext";
import ContributionGraph from "./Charts/ContributionGraph";
import StudyGoalChart from "./Charts/StudyGoalChart";
import ModuleCompareChart from "./Charts/ModuleCompareChart";
import ConfidenceProgressionChart from "./Charts/ConfidenceProgressionChart";
import GradeCalculatorTile from "./GradeCalculatorTile";
import ModuleDialog from "./ModuleDialog";

const Dashboard = () => {
  const navigate = useNavigate();
  const { user, profile, isAdmin } = useAuth();
  const { modules, events, studySessions, confidence, loading, timerSeconds } =
    useStore();
  const today = new Date();
  const [showModuleDialog, setShowModuleDialog] = useState(false);

  const upcomingTests = [...events]
    .map((test) => ({
      ...test,
      daysLeft: differenceInDays(parseISO(test.event_date), today),
    }))
    .filter((test) => test.daysLeft >= 0)
    .sort((a, b) => a.daysLeft - b.daysLeft);

  // Pre-calculate active modules
  const activeModules = modules.filter((m) => m.status === "active");

  // Calculate a module's overall confidence (0-100%)
  const calculateModuleConfidence = (module) => {
    if (!module.topics || module.topics.length === 0) return 0;

    let totalWeight = 0;
    let earnedWeight = 0;

    module.topics.forEach((topic) => {
      const weight = topic.weight || 10;
      totalWeight += weight;

      const confRecord = confidence.find((c) => c.topic_id === topic.id);
      if (confRecord && confRecord.level !== undefined) {
        const val = Number(confRecord.level);
        earnedWeight += (val / 100) * weight;
      }
    });

    if (totalWeight === 0) return 0;
    return Math.round((earnedWeight / totalWeight) * 100);
  };

  // Smart Prioritization Engine: Find highly weighted topics with LOW confidence
  const getSmartRecommendations = () => {
    if (activeModules.length === 0) return [];

    let recommendations = [];
    activeModules.forEach((mod) => {
      if (!mod.topics) return;
      mod.topics.forEach((topic) => {
        const confRecord = confidence.find((c) => c.topic_id === topic.id);
        const val =
          confRecord && confRecord.level !== undefined
            ? Number(confRecord.level)
            : null;
        // Target struggling (<40%) or untracked topics
        if (val === null || val < 40) {
          recommendations.push({
            module: mod,
            topic: topic,
            weight: topic.weight || 10,
            isRed: val !== null && val < 40,
          });
        }
      });
    });

    // Sort by weight descending
    return recommendations.sort((a, b) => b.weight - a.weight).slice(0, 3);
  };

  const recommendations = getSmartRecommendations();

  // Calculate "Live Library" - count unique users who logged a session in the last 2 hours
  const getLiveStudyingCount = () => {
    const twoHoursAgo = subHours(new Date(), 2);
    const recentSessions = studySessions.filter((session) => {
      // Fallback for mock data lacking accurate timestamps, or real data
      if (!session.created_at) return true; // Include if it lacks timestamp (mostly for dev)
      const sessionTime = parseISO(session.created_at);
      return isAfter(sessionTime, twoHoursAgo);
    });

    // Count unique users
    const uniqueUsers = new Set();
    recentSessions.forEach((s) => {
      if (s.user_id) uniqueUsers.add(s.user_id);
      else uniqueUsers.add("anonymous_" + Math.random()); // Fallback for mock/legacy
    });

    // If it's 0 (maybe user just started testing), fake a small number for the "alive" feeling,
    // OR just show the real number. Let's show real + 1 (themselves) if they are logged in to feel less lonely.
    let count = uniqueUsers.size;
    if (count === 0 && user) count = 1;
    else if (count === 0) count = 2; // Fake a couple users for guests to see the feature

    return count;
  };

  const liveStudiers = getLiveStudyingCount();

  // Map live timer to chart
  const liveMins = (timerSeconds || 0) / 60;
  const liveLogs = [...studySessions];
  if (liveMins > 0) {
    liveLogs.push({
      session_date: format(today, "yyyy-MM-dd"),
      duration_mins: liveMins,
    });
  }

  if (loading) {
    return (
      <div
        className="app-container"
        style={{
          display: "flex",
          justifyContent: "center",
          alignItems: "center",
          height: "80vh",
        }}
      >
        <div style={{ color: "var(--text-muted)" }}>
          Loading StudySync Database...
        </div>
      </div>
    );
  }

  return (
    <div className="app-container">
      {/* Header */}
      <header className="flex-between">
        <div>
          <div
            className="flex-row"
            style={{
              gap: "1rem",
              alignItems: "center",
              marginBottom: "0.5rem",
            }}
          >
            <h1
              className="text-gradient"
              style={{ fontSize: "2.5rem", margin: 0 }}
            >
              Welcome{" "}
              {user ? `back, ${profile?.username || ""}` : "to StudySync"}
            </h1>

            {/* Live Library Indicator */}
            <div
              className="glass-panel text-sm flex-row"
              style={{
                padding: "0.4rem 0.8rem",
                borderRadius: "20px",
                background: "rgba(16, 185, 129, 0.1)",
                border: "1px solid rgba(16, 185, 129, 0.3)",
                color: "var(--accent-success)",
                gap: "0.5rem",
              }}
            >
              <div
                style={{
                  width: "8px",
                  height: "8px",
                  borderRadius: "50%",
                  background: "var(--accent-success)",
                  boxShadow: "0 0 8px var(--accent-success)",
                  animation: "pulse 2s infinite",
                }}
              />
              <Users size={14} />
              <span>{liveStudiers} studying now</span>
            </div>
          </div>

          {user ? (
            <p className="text-xl" style={{ margin: 0 }}>
              Your Daily Goal:{" "}
              <span
                style={{ color: "var(--accent-warning)", fontWeight: "bold" }}
              >
                120 mins
              </span>
            </p>
          ) : (
            <p className="text-xl" style={{ color: "var(--text-muted)" }}>
              Login to view your progress and track goals
            </p>
          )}
        </div>
      </header>

      {/* Top Banner: Upcoming Tests Countdown */}
      <section
        className="glass-panel"
        style={{ borderLeft: "4px solid var(--accent-secondary)" }}
      >
        <h2 className="flex-row text-xl" style={{ marginBottom: "1.5rem" }}>
          <AlertCircle color="var(--accent-secondary)" /> Upcoming Tests
        </h2>
        <div className="grid-cols-3">
          {upcomingTests.length === 0 ? (
            <div className="glass-panel" style={{ color: "var(--text-muted)" }}>
              No upcoming tests scheduled.
            </div>
          ) : (
            upcomingTests.slice(0, 3).map((test) => {
              const module = modules.find((m) => m.id === test.module_id);
              return (
                <div
                  key={test.id}
                  className="inner-panel interactive"
                  onClick={() => module && navigate(`/module/${module.id}`)}
                >
                  <div
                    className="flex-between"
                    style={{ marginBottom: "1rem" }}
                  >
                    <span
                      className="text-sm"
                      style={{ color: module?.theme || "var(--text-muted)" }}
                    >
                      {module?.name || "Unknown Module"}
                    </span>
                    <span
                      className="text-2xl text-gradient"
                      style={{
                        backgroundImage:
                          test.daysLeft <= 7
                            ? "linear-gradient(135deg, #ff7b72, #ff4c42)"
                            : undefined,
                      }}
                    >
                      {test.daysLeft} d
                    </span>
                  </div>
                  <h3 className="text-xl">{test.title}</h3>
                  <p className="text-sm">Type: {test.type}</p>
                </div>
              );
            })
          )}
        </div>
      </section>

      {/* Smart Prioritization - Full Width or separate row */}
      {recommendations.length > 0 && (
        <section
          className="glass-panel"
          style={{ borderLeft: "4px solid var(--accent-danger)" }}
        >
          <h2 className="flex-row text-xl" style={{ marginBottom: "1.5rem" }}>
            <Target color="var(--accent-danger)" /> Smart Prioritization
          </h2>
          <div className="grid-cols-3">
            {recommendations.map((rec, idx) => (
              <div
                key={idx}
                className="inner-panel interactive flex-col"
                style={{
                  padding: "1rem",
                  background: "rgba(244, 63, 94, 0.1)",
                }}
                onClick={() => navigate(`/module/${rec.module.id}`)}
              >
                <div className="flex-col" style={{ gap: "0.25rem" }}>
                  <strong style={{ color: "var(--text-primary)" }}>
                    {rec.topic.name}
                  </strong>
                  <span className="text-xs text-muted">{rec.module.name}</span>
                </div>
                <div
                  className="flex-row"
                  style={{
                    gap: "1rem",
                    marginTop: "auto",
                    paddingTop: "0.5rem",
                  }}
                >
                  <span
                    className="text-sm"
                    style={{ color: "var(--accent-danger)" }}
                  >
                    Struggling
                  </span>
                  <span className="text-sm font-bold">{rec.weight}% Wgt</span>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Main Stats Grid - Always show, even if empty/logged out, to demonstrate features */}
      <div className="grid-cols-2">
        {/* Left: Study Consistency */}
        <section
          className="glass-panel"
          style={{ display: "flex", flexDirection: "column" }}
        >
          <h2 className="flex-row text-xl" style={{ marginBottom: "1.5rem" }}>
            <BookOpen color="var(--accent-success)" /> Study Consistency
          </h2>
          <div style={{ flex: 1, display: "flex", flexDirection: "column" }}>
            <ContributionGraph logs={studySessions} />
          </div>
        </section>

        {/* Right: Daily Goal Deficit / Surplus */}
        <section className="glass-panel text-center">
          <h2
            className="flex-row text-xl"
            style={{ marginBottom: "1.5rem", textAlign: "left" }}
          >
            <Clock color="var(--accent-warning)" /> Daily Target Tracker
          </h2>
          <StudyGoalChart logs={liveLogs} dailyGoalMins={120} />
        </section>
      </div>

      {/* Modules List & Comparison */}
      <div className="grid-cols-2" style={{ alignItems: "flex-start" }}>
        <div className="flex-col">
          <section className="glass-panel">
            <div className="flex-between" style={{ marginBottom: "1.5rem" }}>
              <h2 className="flex-row text-xl" style={{ margin: 0 }}>
                <BookOpen color="var(--accent-primary)" /> Global Modules
              </h2>
              {isAdmin && (
                <button
                  className="btn btn-primary"
                  style={{ padding: "0.4rem 0.8rem", fontSize: "0.9rem" }}
                  onClick={() => setShowModuleDialog(true)}
                >
                  + Add Module
                </button>
              )}
            </div>
            <div className="flex-col">
              {modules.length === 0 ? (
                <div style={{ color: "var(--text-muted)" }}>
                  No modules created yet.
                </div>
              ) : (
                modules
                  .filter((m) => m.status === "active")
                  .map((module) => {
                    const confScore = calculateModuleConfidence(module);
                    return (
                      <div
                        key={module.id}
                        className="inner-panel interactive flex-col"
                        style={{
                          padding: "1rem 1.5rem",
                          cursor: "pointer",
                          borderLeft: `4px solid ${module.theme || "var(--border-color)"}`,
                          gap: "0.75rem",
                        }}
                        onClick={() => navigate(`/module/${module.id}`)}
                      >
                        <div className="flex-between">
                          <div>
                            <h3
                              className="text-xl"
                              style={{ margin: 0, marginBottom: "0.25rem" }}
                            >
                              {module.name}
                            </h3>
                            <p
                              className="text-sm"
                              style={{ margin: 0, color: "var(--text-muted)" }}
                            >
                              {module.topics?.length || 0} topics
                            </p>
                          </div>
                          <button
                            className="btn btn-outline"
                            style={{
                              padding: "0.4rem 0.8rem",
                              fontSize: "0.8rem",
                            }}
                          >
                            Enter
                          </button>
                        </div>
                        {/* Embedded Confidence Bar */}
                        {module.topics?.length > 0 && (
                          <div className="flex-col" style={{ gap: "0.25rem" }}>
                            <div className="flex-between text-xs text-muted">
                              <span>Mastery</span>
                              <span>{confScore}%</span>
                            </div>
                            <div
                              style={{
                                height: "6px",
                                background: "rgba(255,255,255,0.1)",
                                borderRadius: "3px",
                                overflow: "hidden",
                              }}
                            >
                              <div
                                style={{
                                  height: "100%",
                                  width: `${confScore}%`,
                                  background:
                                    confScore >= 80
                                      ? "var(--accent-success)"
                                      : confScore >= 40
                                        ? "var(--accent-warning)"
                                        : "var(--accent-danger)",
                                  transition: "width 0.5s ease-out",
                                }}
                              />
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })
              )}
            </div>

            {modules.filter((m) => m.status === "past").length > 0 && (
              <>
                <h2
                  className="flex-row text-xl"
                  style={{
                    marginTop: "2.5rem",
                    marginBottom: "1.5rem",
                    color: "var(--text-muted)",
                  }}
                >
                  <BookOpen color="var(--text-muted)" /> Past Modules
                </h2>
                <div className="flex-col">
                  {modules
                    .filter((m) => m.status === "past")
                    .map((module) => (
                      <div
                        key={module.id}
                        className="inner-panel interactive flex-between"
                        style={{
                          padding: "1rem 1.5rem",
                          cursor: "pointer",
                          borderLeft: `4px solid ${module.theme || "transparent"}`,
                          opacity: 0.7,
                        }}
                        onClick={() => navigate(`/module/${module.id}`)}
                      >
                        <div>
                          <h3
                            className="text-xl"
                            style={{ margin: 0, marginBottom: "0.25rem" }}
                          >
                            {module.name}
                          </h3>
                        </div>
                        <button
                          className="btn btn-outline"
                          style={{ padding: "0.5rem" }}
                        >
                          Review
                        </button>
                      </div>
                    ))}
                </div>
              </>
            )}
          </section>

          <section className="glass-panel" style={{ marginTop: "1.5rem" }}>
            <h2 className="flex-row text-xl" style={{ marginBottom: "0.5rem" }}>
              Confidence Progression
            </h2>
            <p className="text-sm text-muted">
              Tracking your module mastery over the semester.
            </p>
            <ConfidenceProgressionChart />
          </section>
        </div>

        <div className="flex-col">
          <GradeCalculatorTile />
          <section className="glass-panel">
            <h2 className="flex-row text-xl" style={{ marginBottom: "1.5rem" }}>
              Total Study Hours by Module
            </h2>
            <ModuleCompareChart />
          </section>
        </div>
      </div>

      {showModuleDialog && (
        <ModuleDialog onClose={() => setShowModuleDialog(false)} />
      )}
    </div>
  );
};

export default Dashboard;
