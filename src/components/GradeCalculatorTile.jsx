import React, { useState } from 'react';
import { Calculator, Target, Info } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { useAuth } from '../context/AuthContext';
import GradeLogDialog from './GradeLogDialog';

const GradeCalculatorTile = () => {
    const { events, grades } = useStore();
    const { user } = useAuth();

    // Default to a 75% Course Goal (First Class Honors)
    const [courseGoal, setCourseGoal] = useState(75);
    const [showGradeDialog, setShowGradeDialog] = useState(false);

    // Calculate achieved weights based on real Data
    let totalAchievedWeight = 0;
    let totalAssessedWeight = 0;

    events.forEach(event => {
        // Find if user has a grade for this event
        const userGrade = grades.find(g => g.event_id === event.id);
        const weight = event.weight || 0; // The actual % of the final course grade this event is worth

        if (userGrade && userGrade.grade !== null) {
            totalAssessedWeight += weight;
            totalAchievedWeight += (userGrade.grade * (weight / 100));
        }
    });

    const currentAverage = totalAssessedWeight > 0 ? (totalAchievedWeight / (totalAssessedWeight / 100)) : 0;
    const remainingWeight = 100 - totalAssessedWeight;

    // What average is needed on the remaining weight to hit courseGoal?
    let requiredAverage = 0;
    if (remainingWeight > 0) {
        // Logic: Total target points needed = courseGoal
        // Points already earned = totalAchievedWeight
        // Points needed from remainder = (courseGoal - totalAchievedWeight)
        // Average needed = Points needed / (remainingWeight / 100)
        requiredAverage = (courseGoal - totalAchievedWeight) / (remainingWeight / 100);
    } else if (remainingWeight <= 0) {
        // Course is fully assessed
        requiredAverage = currentAverage >= courseGoal ? 0 : Infinity;
    }

    // Determine status for UI coloring
    let statusClass = 'text-gradient';
    let statusMessage = '';
    let statusBgGradient = 'linear-gradient(135deg, rgba(88, 166, 255, 0.1), rgba(22, 27, 34, 0.8))';

    if (totalAssessedWeight === 0) {
        statusMessage = "No grades logged yet. Default values shown.";
    } else if (remainingWeight <= 0) {
        if (currentAverage >= courseGoal) {
            statusClass = 'text-success';
            statusMessage = "Course Complete: Goal Hit! 🎉";
        } else {
            statusClass = 'text-danger';
            statusMessage = "Course Complete: Goal Missed.";
        }
    } else if (requiredAverage > 100) {
        statusClass = 'text-danger';
        statusMessage = "Warning: Mathematically impossible.";
    } else if (requiredAverage <= 100 && requiredAverage >= 80) {
        statusClass = 'text-warning';
    }

    const isCrashing = requiredAverage > 100;

    return (
        <section className={`glass-panel ${isCrashing ? 'market-crash-active' : ''}`}>
            <div className="flex-between" style={{ marginBottom: '1.5rem', width: '100%' }}>
                <h2 className="flex-row text-xl" style={{ margin: 0 }}>
                    <Calculator color="var(--accent-primary)" /> Target Grade Calculator
                </h2>
                <button className="btn btn-outline" style={{ padding: '0.4rem 0.8rem', fontSize: '0.8rem' }} onClick={() => setShowGradeDialog(true)}>
                    Log Grades
                </button>
            </div>

            {/* Slider for Target Goal */}
            <div className="flex-col" style={{ gridColumn: '1 / -1', marginBottom: '1rem' }}>
                <div className="flex-between text-sm" style={{ marginBottom: '0.5rem' }}>
                    <span><Target size={14} style={{ display: 'inline', verticalAlign: 'middle', marginRight: '4px' }} /> Your Target Course Grade</span>
                    <span className="font-bold">{courseGoal}%</span>
                </div>
                <input
                    type="range"
                    min="40"
                    max="100"
                    value={courseGoal}
                    onChange={(e) => setCourseGoal(parseFloat(e.target.value))}
                    style={{ width: '100%', cursor: 'pointer', accentColor: 'var(--accent-primary)' }}
                />
                <div style={{ position: 'relative', marginTop: '0.5rem', height: '1rem' }} className="text-xs text-muted">
                    <span style={{ position: 'absolute', left: '0' }}>40% (Pass)</span>
                    <span style={{ position: 'absolute', left: '58.33%', transform: 'translateX(-50%)' }}>75% (1st)</span>
                    <span style={{ position: 'absolute', right: '0' }}>100%</span>
                </div>
            </div>

            <div className="grid-cols-2">
                <div className="flex-col inner-panel" style={{ padding: '1rem' }}>
                    <span className="text-sm text-muted">Current Average</span>
                    <span className="text-2xl font-bold">{currentAverage.toFixed(1)}%</span>
                    <span className="text-xs text-muted" style={{ marginTop: '0.25rem' }}>Based on {totalAssessedWeight.toFixed(1)}% of course completion</span>
                </div>

                <div className="flex-col inner-panel" style={{ padding: '1rem' }}>
                    <span className="text-sm text-muted">Required Average for {courseGoal}%</span>
                    <span className="text-2xl font-bold" style={{
                        color: requiredAverage > 100 ? 'var(--accent-danger)' : requiredAverage <= 0 ? 'var(--accent-success)' : 'var(--text-primary)'
                    }}>
                        {requiredAverage > 100 ? 'Impossible' : remainingWeight <= 0 ? 'Done' : `${requiredAverage.toFixed(1)}%`}
                    </span>
                    <span className="text-xs text-muted" style={{ marginTop: '0.25rem' }}>Across the remaining {remainingWeight.toFixed(1)}% of course</span>
                </div>
            </div>

            {statusMessage && (
                <div className="flex-row text-sm" style={{ marginTop: '1.5rem', gap: '0.5rem', color: requiredAverage > 100 ? 'var(--accent-danger)' : 'var(--text-muted)' }}>
                    <Info size={16} /> {statusMessage}
                </div>
            )}

            {/* Inline styles for Market Crash Animation */}
            <style dangerouslySetInnerHTML={{
                __html: `
                @keyframes market-crash {
                    0% { transform: translateX(0); box-shadow: 0 0 0 rgba(244, 63, 94, 0); }
                    20% { transform: translateX(-5px) rotate(-1deg); box-shadow: -5px 0 15px rgba(244, 63, 94, 0.4); }
                    40% { transform: translateX(5px) rotate(1deg); box-shadow: 5px 0 15px rgba(244, 63, 94, 0.4); }
                    60% { transform: translateX(-5px) rotate(-1deg); box-shadow: -5px 0 15px rgba(244, 63, 94, 0.4); }
                    80% { transform: translateX(5px) rotate(1deg); box-shadow: 5px 0 15px rgba(244, 63, 94, 0.4); }
                    100% { transform: translateX(0); box-shadow: 0 0 0 rgba(244, 63, 94, 0); }
                }
                .market-crash-active {
                    animation: market-crash 0.15s ease-in-out infinite;
                    border-color: rgba(244, 63, 94, 0.8) !important;
                }
            `}} />

            {showGradeDialog && <GradeLogDialog onClose={() => setShowGradeDialog(false)} />}
        </section>
    );
};

export default GradeCalculatorTile;
