import React, { useState, useMemo } from 'react';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { startOfWeek, differenceInCalendarWeeks, parseISO } from 'date-fns';
import { useStore } from '../../context/StoreContext';
import CustomSelect from '../common/CustomSelect';

const ConfidenceProgressionChart = () => {
    const { modules, confidenceHistory } = useStore();

    // Default to the first active module
    const activeModules = modules.filter(m => m.status === 'active');
    const [selectedModuleId, setSelectedModuleId] = useState(activeModules[0]?.id || '');

    const selectedModule = modules.find(m => m.id === selectedModuleId);

    // Provide some preset colors for up to 10 topics
    const colors = ['#58a6ff', '#10b981', '#fbbf24', '#f43f5e', '#a855f7', '#0ea5e9', '#f97316', '#14b8a6', '#f472b6', '#8b5cf6'];

    const { chartData, topicMeta } = useMemo(() => {
        if (!selectedModule || !selectedModule.topics) return { chartData: [], topicMeta: [] };

        const meta = [];
        const safeNames = {};

        // 1. Setup metadata and track all topic IDs for this module
        selectedModule.topics.forEach((topic, idx) => {
            const safeName = topic.name.length > 20 ? topic.name.substring(0, 20) + '...' : topic.name;
            safeNames[topic.id] = safeName;
            meta.push({
                id: topic.id,
                dataKey: safeName,
                fullName: topic.name,
                color: colors[idx % colors.length]
            });
        });

        // Filter history to only include topics from this module
        const moduleHistory = confidenceHistory.filter(h => safeNames[h.topic_id]);

        if (moduleHistory.length === 0) {
            // No history yet, just show Week 1 at 0%
            const emptyStart = { week: 'Week 1' };
            meta.forEach(t => emptyStart[t.dataKey] = 0);
            return { chartData: [emptyStart], topicMeta: meta };
        }

        // 2. Determine Semester Start Date (start of the week of the very first log)
        const earliestDate = parseISO(moduleHistory[0].changed_at);
        const semesterStart = startOfWeek(earliestDate, { weekStartsOn: 1 }); // Monday

        // 3. Bucket logs into Weeks
        const weeklyDataMap = new Map();
        let maxWeek = 0;

        moduleHistory.forEach(log => {
            const logDate = parseISO(log.changed_at);
            const weekNum = differenceInCalendarWeeks(logDate, semesterStart, { weekStartsOn: 1 }) + 1;
            maxWeek = Math.max(maxWeek, weekNum);

            if (!weeklyDataMap.has(weekNum)) {
                weeklyDataMap.set(weekNum, {});
            }
            // Overwrite earlier logs in the same week, so it takes the final score of that week
            weeklyDataMap.get(weekNum)[safeNames[log.topic_id]] = Number(log.level);
        });

        // 4. Fill in missing weeks and carry forward previous scores (so the chart lines connect continuously)
        const finalChartData = [];
        let runningScores = {};

        // Initialize all topics to 0
        meta.forEach(t => runningScores[t.dataKey] = 0);

        for (let w = 1; w <= Math.max(4, maxWeek); w++) {
            // If the week has explicit changes, update the running scores
            if (weeklyDataMap.has(w)) {
                const changes = weeklyDataMap.get(w);
                runningScores = { ...runningScores, ...changes };
            }

            // Push the state of the scores at the end of this week
            finalChartData.push({
                week: `Week ${w}`,
                ...runningScores
            });
        }

        return { chartData: finalChartData, topicMeta: meta };
    }, [selectedModule, confidenceHistory]);

    const CustomTooltip = ({ active, payload, label }) => {
        if (active && payload && payload.length) {
            return (
                <div style={{ background: 'rgba(15, 23, 42, 0.95)', border: '1px solid var(--border-color)', padding: '1rem', borderRadius: '8px', boxShadow: '0 8px 32px rgba(0,0,0,0.5)', minWidth: '200px', zIndex: 100 }}>
                    <p style={{ margin: '0 0 0.5rem 0', fontWeight: 'bold', color: 'white', borderBottom: '1px solid rgba(255,255,255,0.1)', paddingBottom: '0.25rem' }}>{label}</p>
                    {payload.map((entry, index) => (
                        <div key={index} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', margin: '0.25rem 0', gap: '1rem' }}>
                            <span style={{ color: entry.color, display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '12px' }}>
                                <span style={{ width: '8px', height: '8px', borderRadius: '50%', background: entry.color, display: 'inline-block' }}></span>
                                {entry.dataKey}
                            </span>
                            <span style={{ color: 'white', fontWeight: 'bold', fontSize: '13px' }}>{entry.value}%</span>
                        </div>
                    ))}
                </div>
            );
        }
        return null;
    };

    if (!selectedModule) return <div className="text-muted">No modules available to track.</div>;

    const moduleOptions = activeModules.map(m => ({ value: m.id, label: m.name }));

    return (
        <div style={{ width: '100%', position: 'relative' }}>
            <div style={{ position: 'absolute', top: '-4.6rem', right: '0', width: '220px', zIndex: 10 }}>
                <CustomSelect
                    value={selectedModuleId}
                    onChange={setSelectedModuleId}
                    options={moduleOptions}
                />
            </div>

            <div style={{ width: '100%', height: '300px', marginTop: '1.5rem' }}>
                <ResponsiveContainer>
                    <AreaChart data={chartData} margin={{ top: 20, right: 10, left: 0, bottom: 0 }}>
                        <defs>
                            {topicMeta.map((t, i) => (
                                <linearGradient key={`grad-${i}`} id={`color-${i}`} x1="0" y1="0" x2="0" y2="1">
                                    <stop offset="5%" stopColor={t.color} stopOpacity={0.8} />
                                    <stop offset="95%" stopColor={t.color} stopOpacity={0} />
                                </linearGradient>
                            ))}
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" vertical={false} />
                        <XAxis dataKey="week" stroke="var(--text-muted)" fontSize={11} tickLine={false} axisLine={false} dy={10} />
                        <YAxis stroke="var(--text-muted)" fontSize={11} tickLine={false} axisLine={false} dx={-5} domain={[0, 100]} tickFormatter={(val) => `${val}%`} width={45} />
                        <Tooltip content={<CustomTooltip />} cursor={{ stroke: 'rgba(255,255,255,0.1)', strokeWidth: 1, strokeDasharray: '4 4' }} />
                        {topicMeta.map((t, i) => (
                            <Area key={`area-${i}`} type="monotone" dataKey={t.dataKey} stroke={t.color} strokeWidth={2} fillOpacity={1} fill={`url(#color-${i})`} />
                        ))}
                    </AreaChart>
                </ResponsiveContainer>
            </div>
        </div>
    );
};

export default ConfidenceProgressionChart;
