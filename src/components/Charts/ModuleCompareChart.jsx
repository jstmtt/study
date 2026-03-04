import React from 'react';
import {
    BarChart,
    Bar,
    XAxis,
    YAxis,
    CartesianGrid,
    Tooltip,
    Legend,
    ResponsiveContainer
} from 'recharts';
import { useStore } from '../../context/StoreContext';

const ModuleCompareChart = () => {
    const { modules, studySessions } = useStore();

    const moduleTotals = {};
    modules.forEach(m => moduleTotals[m.id] = { name: m.name, low: 0, medium: 0, high: 0 });

    studySessions.forEach(log => {
        if (moduleTotals[log.module_id]) {
            // Low: 1-2, Medium: 3, High: 4-5
            if (log.intensity <= 2) {
                moduleTotals[log.module_id].low += Number(log.duration_mins);
            } else if (log.intensity === 3) {
                moduleTotals[log.module_id].medium += Number(log.duration_mins);
            } else {
                moduleTotals[log.module_id].high += Number(log.duration_mins);
            }
        }
    });

    const data = Object.values(moduleTotals).map(item => ({
        name: item.name,
        "Low Focus": +(item.low / 60).toFixed(1),
        "Medium Focus": +(item.medium / 60).toFixed(1),
        "High Focus": +(item.high / 60).toFixed(1)
    }));

    const CustomTooltip = ({ active, payload }) => {
        if (active && payload && payload.length) {
            return (
                <div className="glass-panel" style={{ padding: '8px' }}>
                    <p style={{ margin: 0, fontWeight: 'bold' }}>{payload[0].payload.name}</p>
                    {payload.map((entry, index) => (
                        <p key={index} style={{ margin: '4px 0 0', color: entry.color }}>
                            {entry.name}: {entry.value} Hours
                        </p>
                    ))}
                    <p style={{ margin: '4px 0 0', borderTop: '1px solid rgba(255,255,255,0.1)', paddingTop: '4px' }}>
                        Total: {(payload.reduce((acc, curr) => acc + curr.value, 0)).toFixed(1)} Hours
                    </p>
                </div>
            );
        }
        return null;
    };

    return (
        <div style={{ width: '100%', height: 280 }}>
            <ResponsiveContainer>
                <BarChart
                    data={data}
                    layout="vertical"
                    margin={{ top: 20, right: 30, left: 20, bottom: 5 }}
                >
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" horizontal={true} vertical={false} />
                    <XAxis type="number" stroke="var(--text-muted)" tick={{ fill: 'var(--text-muted)' }} axisLine={false} tickLine={false} />
                    <YAxis dataKey="name" type="category" width={100} stroke="var(--text-muted)" tick={{ fill: 'var(--text-muted)' }} axisLine={false} tickLine={false} />
                    <Tooltip cursor={{ fill: 'rgba(255,255,255,0.05)' }} content={<CustomTooltip />} />
                    <Legend wrapperStyle={{ paddingTop: '10px' }} />
                    <Bar dataKey="Low Focus" stackId="a" fill="#8b949e" />
                    <Bar dataKey="Medium Focus" stackId="a" fill="#58a6ff" />
                    <Bar dataKey="High Focus" stackId="a" fill="#10b981" />
                </BarChart>
            </ResponsiveContainer>
        </div>
    );
};

export default ModuleCompareChart;
