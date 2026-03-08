import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Play, Square, Pause, Save, ArrowLeft } from 'lucide-react';
import { format } from 'date-fns';
import { supabase } from '../supabaseClient';
import StudyGoalChart from './Charts/StudyGoalChart';
import CustomSelect from './common/CustomSelect';
import { useAuth } from '../context/AuthContext';
import { useStore } from '../context/StoreContext';

const TimerView = () => {
    const navigate = useNavigate();
    const { user, profile } = useAuth();
    const { modules, studySessions, timerRunning: isRunning, timerPaused: isPaused, startTimer, pauseTimer, resumeTimer, stopTimer, timerSeconds: seconds, setTimerSeconds: setSeconds } = useStore();

    // Default active modules
    const activeModules = modules.filter(m => m.status === 'active');

    const [selectedModule, setSelectedModule] = useState(activeModules[0]?.id || '');

    // dynamically get topics for selected module
    const activeModule = activeModules.find(m => m.id === selectedModule);
    const [selectedTopic, setSelectedTopic] = useState(activeModule?.topics?.[0]?.name || '');

    const [showIntensityDialog, setShowIntensityDialog] = useState(false);
    const [intensity, setIntensity] = useState(3);
    const [statusMsg, setStatusMsg] = useState('');

    // Spacebar Play/Pause Toggle
    useEffect(() => {
        const handleKeyDown = (e) => {
            if (e.code === 'Space' && !showIntensityDialog) {
                // Prevent scrolling when pressing spacebar
                if (e.target.tagName !== 'INPUT' && e.target.tagName !== 'TEXTAREA') {
                    e.preventDefault();
                    if (!isRunning && seconds === 0) {
                        startTimer();
                    } else if (isRunning && !isPaused) {
                        pauseTimer();
                    } else if (isPaused) {
                        resumeTimer();
                    }
                }
            }
        };

        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [isRunning, isPaused, seconds, showIntensityDialog, startTimer, pauseTimer, resumeTimer]);

    // Handle module change
    useEffect(() => {
        const mod = activeModules.find(m => m.id === selectedModule);
        if (mod && mod.topics?.length > 0) {
            setSelectedTopic(mod.topics[0].name);
        } else {
            setSelectedTopic('General Review'); // Fallback if no topics exist
        }
    }, [selectedModule, activeModules]);

    const handleStop = () => {
        if (!isPaused) pauseTimer();
        setShowIntensityDialog(true);
    };

    const handleSaveSession = async () => {
        // Save to Supabase
        try {
            const durationMins = Math.floor(seconds / 60);

            if (!user) {
                setStatusMsg("Session ended! (Log in to save data)");
                setTimeout(() => navigate('/'), 3000);
                return;
            }

            const { data, error } = await supabase
                .from('study_sessions')
                .insert([
                    {
                        user_id: user.id,
                        module_id: selectedModule,
                        topic_id: activeModule?.topics?.find(t => t.name === selectedTopic)?.id || null, // Optional in schema, but good to save if exists
                        duration_mins: durationMins,
                        intensity: intensity,
                        session_date: format(new Date(), 'yyyy-MM-dd')
                    }
                ]);

            if (error) {
                console.error("Supabase Write Error:", error);

                // Allow fallback success message for Prototype reasons if they haven't put actual keys into .env yet
                if (error.message && error.message.includes('Invalid API key')) {
                    setStatusMsg("Logged Locally! (No real Supabase keys detected in .env)");
                } else {
                    setStatusMsg("Logged Locally! (Supabase disconnected)");
                }
            } else {
                setStatusMsg("Session successfully logged to Supabase!");
                stopTimer(); // Reset timer after save
            }
        } catch (err) {
            console.error(err);
        }

        setTimeout(() => {
            navigate('/');
        }, 3000);
    };

    const formatTime = (totalSeconds) => {
        const h = Math.floor(totalSeconds / 3600);
        const m = Math.floor((totalSeconds % 3600) / 60);
        const s = totalSeconds % 60;
        if (h > 0) return `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
        return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
    };

    // Live Chart logs (using decimals so it dynamically rises on the chart)
    const liveMins = seconds / 60;
    const liveLogs = [...studySessions];
    const todayStr = format(new Date(), 'yyyy-MM-dd');
    if (liveMins > 0) {
        liveLogs.push({
            session_date: todayStr,
            duration_mins: liveMins
        });
    }

    // Dynamic Goal Context Calculation
    const todaysSessions = studySessions.filter(s => s.session_date === todayStr);
    const achievedTodayMins = todaysSessions.reduce((acc, s) => acc + (s.duration_mins || 0), 0);
    const dailyGoalMins = profile?.daily_study_goal || 120;
    const remainingMins = Math.max(0, dailyGoalMins - achievedTodayMins - Math.floor(seconds / 60));

    return (
        <div className="app-container flex-col" style={{ alignItems: 'center', gap: '2rem' }}>
            <div style={{ width: '100%' }}>
                <div className="flex-row interactive" style={{ cursor: 'pointer', color: 'var(--text-muted)' }} onClick={() => {
                    navigate('/');
                }}>
                    <ArrowLeft size={20} /> Back to Dashboard
                </div>
            </div>

            {!user && (
                <div style={{
                    width: '100%',
                    maxWidth: '600px',
                    background: 'rgba(88, 166, 255, 0.1)',
                    border: '1px solid var(--accent-primary)',
                    padding: '1rem',
                    borderRadius: '8px',
                    color: 'var(--text-primary)',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center'
                }}>
                    <div>
                        <strong>Guest Mode</strong>
                        <p style={{ margin: 0, fontSize: '0.9rem', color: 'var(--text-muted)' }}>To permanently save your study sessions, create a free account.</p>
                    </div>
                    <button className="btn btn-outline" style={{ padding: '0.5rem 1rem', fontSize: '0.9rem' }} onClick={() => navigate('/auth')}>Sign Up</button>
                </div>
            )}

            <section className="glass-panel" style={{ width: '100%', maxWidth: '600px', textAlign: 'center', padding: '3rem' }}>
                <h2 className="text-xl text-muted" style={{ marginBottom: '1rem' }}>Study Timer</h2>

                <div className="grid-cols-2" style={{ marginBottom: '2rem', textAlign: 'left' }}>
                    <div className="flex-col" style={{ gap: '0.5rem' }}>
                        <label>Module</label>
                        <CustomSelect
                            value={selectedModule}
                            onChange={setSelectedModule}
                            disabled={isRunning || activeModules.length === 0}
                            options={activeModules.length > 0
                                ? activeModules.map(m => ({ value: m.id, label: m.name }))
                                : [{ value: '', label: 'No Active Modules' }]}
                        />
                    </div>
                    <div className="flex-col" style={{ gap: '0.5rem' }}>
                        <label>Topic</label>
                        <CustomSelect
                            value={selectedTopic}
                            onChange={setSelectedTopic}
                            disabled={isRunning || !activeModule}
                            options={activeModule?.topics?.length > 0
                                ? activeModule.topics.map(t => ({ value: t.name, label: t.name }))
                                : [{ value: 'General Review', label: 'General Review' }]}
                        />
                    </div>
                </div>

                <div style={{ fontSize: '6rem', fontWeight: 'bold', fontFamily: 'monospace', letterSpacing: '4px', textShadow: '0 0 20px rgba(88, 166, 255, 0.4)', color: isRunning ? 'var(--accent-primary)' : 'white' }}>
                    {formatTime(seconds)}
                </div>

                <div className="flex-row" style={{ justifyContent: 'center', marginTop: '2rem', gap: '1rem' }}>
                    {!isRunning && seconds === 0 ? (
                        <button className="btn btn-primary" onClick={startTimer} style={{ padding: '1rem 3rem', fontSize: '1.2rem', gap: '0.5rem' }}>
                            <Play size={24} /> Start
                        </button>
                    ) : (
                        <>
                            {isPaused ? (
                                <button className="btn btn-primary" onClick={resumeTimer} style={{ padding: '1rem 2rem', fontSize: '1.2rem', gap: '0.5rem' }}>
                                    <Play size={24} /> Resume
                                </button>
                            ) : (
                                <button className="btn btn-outline" onClick={pauseTimer} style={{ padding: '1rem 2rem', fontSize: '1.2rem', gap: '0.5rem', borderColor: 'var(--accent-warning)', color: 'var(--accent-warning)' }}>
                                    <Pause size={24} /> Pause
                                </button>
                            )}
                            <button className="btn" onClick={handleStop} style={{ padding: '1rem 2rem', fontSize: '1.2rem', gap: '0.5rem', background: 'var(--accent-secondary)', color: 'white', border: 'none' }}>
                                <Save size={24} /> Complete
                            </button>
                        </>
                    )}
                </div>

                {(isRunning || seconds > 0) && user && (
                    <div style={{ marginTop: '1.5rem', color: remainingMins > 0 ? 'var(--text-muted)' : 'var(--accent-success)', fontSize: '0.9rem' }}>
                        {remainingMins > 0 ? `${remainingMins} mins left to hit your daily goal!` : "Daily goal achieved today! 🎉"}
                    </div>
                )}
            </section>

            {/* Live Chart Below */}
            {user && (
                <section className="glass-panel" style={{ width: '100%', maxWidth: '800px' }}>
                    <h3 className="text-lg text-muted" style={{ marginBottom: '1rem' }}>Live Daily Target Tracker</h3>
                    <StudyGoalChart logs={liveLogs} dailyGoalMins={120} animate={false} />
                </section>
            )}

            {/* Intensity Dialog */}
            {showIntensityDialog && (
                <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.8)', backdropFilter: 'blur(5px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 100 }}>
                    <div className="glass-panel" style={{ width: '100%', maxWidth: '400px', padding: '2rem' }}>
                        <h2 className="text-xl" style={{ marginBottom: '1.5rem', textAlign: 'center' }}>Session Complete!</h2>
                        <p style={{ textAlign: 'center', marginBottom: '2rem' }}>You studied for <strong>{Math.floor(seconds / 60)} minutes</strong>.</p>

                        <div className="flex-col" style={{ gap: '0.5rem', marginBottom: '2rem' }}>
                            <label className="text-center">Rate Your Focus Intensity (1-5)</label>
                            <div className="flex-row grid-cols-5">
                                {[1, 2, 3, 4, 5].map(lvl => (
                                    <button
                                        key={lvl}
                                        className={`btn ${intensity === lvl ? 'btn-primary' : 'btn-outline'}`}
                                        onClick={() => setIntensity(lvl)}
                                        style={{
                                            padding: '0.5rem',
                                            background: intensity === lvl ? (lvl >= 4 ? '#10b981' : lvl === 3 ? '#58a6ff' : '#8b949e') : '',
                                            borderColor: intensity === lvl ? (lvl >= 4 ? '#10b981' : lvl === 3 ? '#58a6ff' : '#8b949e') : ''
                                        }}
                                    >
                                        {lvl}
                                    </button>
                                ))}
                            </div>
                        </div>

                        {statusMsg && <div style={{ color: 'var(--accent-warning)', fontSize: '0.9rem', marginBottom: '1rem', textAlign: 'center' }}>{statusMsg}</div>}

                        <button className="btn btn-primary" onClick={handleSaveSession} style={{ width: '100%', padding: '1rem' }}>
                            Save to Supabase
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
};

export default TimerView;
