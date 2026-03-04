import React, { useState } from 'react';
import { Settings as SettingsIcon, Save, ArrowLeft, Plus, Minus, Lock } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

const Settings = () => {
    const navigate = useNavigate();

    // Settings State
    const [courseGoal, setCourseGoal] = useState(75);

    // Password State
    const [currentPassword, setCurrentPassword] = useState('');
    const [newPassword, setNewPassword] = useState('');

    const saveSettings = (e) => {
        e.preventDefault();
        console.log("Saving Settings:", { courseGoal, currentPassword, newPassword });
        navigate('/');
    };

    return (
        <div className="app-container" style={{ maxWidth: '800px' }}>
            <div className="flex-row" style={{ cursor: 'pointer', color: 'var(--text-muted)' }} onClick={() => navigate('/')}>
                <ArrowLeft size={20} /> Back to Dashboard
            </div>

            <header className="glass-panel" style={{ borderTop: `4px solid var(--accent-primary)` }}>
                <h1 className="text-gradient" style={{ fontSize: '2.5rem', marginBottom: '0.5rem' }}>
                    General Settings
                </h1>
                <p className="text-xl">Configure your goals and degree parameters.</p>
            </header>

            <form onSubmit={saveSettings} className="flex-col" style={{ gap: '2rem' }}>
                <section className="glass-panel">
                    <h2 className="flex-row text-xl" style={{ marginBottom: '1.5rem' }}>
                        <SettingsIcon color="var(--accent-primary)" /> Target Goals
                    </h2>

                    <div className="grid-cols-2">
                        <div className="flex-col" style={{ gap: '0.5rem' }}>
                            <label>Course Goal Average (%)</label>
                            <div className="flex-row glass-panel" style={{ padding: '0.5rem', background: 'var(--bg-panel)', border: '1px solid var(--border-color)' }}>
                                <button type="button" className="btn btn-outline" style={{ padding: '0.5rem', border: 'none' }} onClick={() => setCourseGoal(Math.max(0, courseGoal - 1))}>
                                    <Minus size={18} />
                                </button>
                                <span style={{ flex: 1, textAlign: 'center', fontSize: '1.2rem', fontWeight: 'bold' }}>{courseGoal}%</span>
                                <button type="button" className="btn btn-outline" style={{ padding: '0.5rem', border: 'none' }} onClick={() => setCourseGoal(Math.min(100, courseGoal + 1))}>
                                    <Plus size={18} />
                                </button>
                            </div>
                            <p className="text-sm">E.g. 75 for a First Class Honours.</p>
                        </div>
                    </div>
                </section>

                <section className="glass-panel">
                    <h2 className="flex-row text-xl" style={{ marginBottom: '1.5rem' }}>
                        <Lock color="var(--accent-secondary)" /> Account Security
                    </h2>

                    <div className="grid-cols-2">
                        <div className="flex-col" style={{ gap: '0.5rem' }}>
                            <label>Current Password</label>
                            <input
                                type="password"
                                className="glass-panel"
                                placeholder="Enter current password"
                                value={currentPassword}
                                onChange={(e) => setCurrentPassword(e.target.value)}
                                style={{ padding: '0.75rem', width: '100%', background: 'var(--bg-panel)', color: 'white', border: '1px solid var(--border-color)' }}
                            />
                        </div>
                        <div className="flex-col" style={{ gap: '0.5rem' }}>
                            <label>New Password</label>
                            <input
                                type="password"
                                className="glass-panel"
                                placeholder="Enter new password"
                                value={newPassword}
                                onChange={(e) => setNewPassword(e.target.value)}
                                style={{ padding: '0.75rem', width: '100%', background: 'var(--bg-panel)', color: 'white', border: '1px solid var(--border-color)' }}
                            />
                        </div>
                    </div>
                </section>

                <button type="submit" className="btn btn-primary" style={{ padding: '1rem', fontSize: '1.1rem' }}>
                    <Save size={20} /> Save Settings
                </button>
            </form>
        </div>
    );
};

export default Settings;
