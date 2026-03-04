import React, { useState, useEffect } from 'react';
import { X, Save, AlertCircle } from 'lucide-react';
import { supabase } from '../supabaseClient';
import { useAuth } from '../context/AuthContext';
import { useStore } from '../context/StoreContext';
import { useNavigate } from 'react-router-dom';

const GradeLogDialog = ({ onClose }) => {
    const { user } = useAuth();
    const navigate = useNavigate();
    const { events, grades, refetch } = useStore();
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState('');
    const [localGrades, setLocalGrades] = useState({});

    useEffect(() => {
        const initial = {};
        grades.forEach(g => {
            initial[g.event_id] = g.grade;
        });
        setLocalGrades(initial);
    }, [grades]);

    const handleSave = async () => {
        if (!user) {
            if (window.confirm("Please sign up or log in to save your grades! Would you like to go to the login page now?")) {
                onClose();
                navigate('/auth');
            }
            return;
        }

        setSubmitting(true);
        setError('');

        try {
            const upserts = Object.entries(localGrades).map(([eventId, grade]) => {
                if (grade === '' || grade === null) {
                    return { user_id: user.id, event_id: eventId, grade: null };
                }
                return {
                    user_id: user.id,
                    event_id: eventId,
                    grade: parseFloat(grade)
                };
            });

            if (upserts.length > 0) {
                // Upsert everything
                for (let u of upserts) {
                    if (u.grade === null) {
                        await supabase.from('user_grades').delete().match({ user_id: u.user_id, event_id: u.event_id });
                    } else {
                        await supabase.from('user_grades').upsert(u, { onConflict: 'user_id, event_id' });
                    }
                }
            }

            if (refetch) await refetch();
            onClose();
        } catch (err) {
            console.error('Error saving grades:', err);
            setError('Failed to save grades. Please try again.');
        } finally {
            setSubmitting(false);
        }
    };

    const pastEvents = events.filter(e => {
        const d = new Date(e.event_date);
        return d < new Date(); // Only allow grading past events usually, but let's allow all for now
    });

    return (
        <div style={{
            position: 'fixed', inset: 0, zIndex: 100, display: 'flex', alignItems: 'center', justifyContent: 'center',
            background: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(4px)', padding: '1rem'
        }}>
            <div className="inner-panel flex-col" style={{ width: '100%', maxWidth: '500px', background: 'var(--bg-color)', border: '1px solid var(--border-light)', boxShadow: '0 25px 50px -12px rgba(0,0,0,0.7)' }}>
                <div className="flex-between" style={{ borderBottom: '1px solid var(--border-color)', paddingBottom: '1rem', marginBottom: '1rem' }}>
                    <h2 className="text-xl" style={{ margin: 0 }}>Log Your Grades</h2>
                    <button onClick={onClose} style={{ background: 'transparent', border: 'none', color: 'var(--text-muted)' }}><X size={20} /></button>
                </div>

                {error && (
                    <div className="flex-row text-sm" style={{ padding: '0.75rem', background: 'rgba(244, 63, 94, 0.1)', color: 'var(--accent-danger)', borderRadius: '8px' }}>
                        <AlertCircle size={16} /> {error}
                    </div>
                )}

                <div className="flex-col" style={{ maxHeight: '60vh', overflowY: 'auto', paddingRight: '0.5rem' }}>
                    {events.length === 0 ? (
                        <div className="text-muted text-center" style={{ padding: '2rem 0' }}>No tests or assignments found.</div>
                    ) : (
                        events.map(event => (
                            <div key={event.id} className="flex-between" style={{ padding: '0.75rem', background: 'var(--bg-inner-panel)', borderRadius: '8px', border: '1px solid var(--border-light)' }}>
                                <div className="flex-col" style={{ gap: '0.25rem' }}>
                                    <strong style={{ fontSize: '0.95rem' }}>{event.title}</strong>
                                    <span className="text-xs text-muted">{event.type} • {event.weight}% Weight</span>
                                </div>
                                <div className="flex-row" style={{ gap: '0.5rem', width: '100px' }}>
                                    <input
                                        type="number"
                                        min="0"
                                        max="100"
                                        placeholder="-"
                                        value={localGrades[event.id] ?? ''}
                                        onChange={(e) => setLocalGrades({ ...localGrades, [event.id]: e.target.value })}
                                        style={{
                                            width: '100%', background: 'rgba(0,0,0,0.2)', border: '1px solid var(--border-color)', borderRadius: '6px',
                                            padding: '0.5rem', color: 'white', fontSize: '1rem', textAlign: 'center'
                                        }}
                                    />
                                    <span style={{ color: 'var(--text-muted)' }}>%</span>
                                </div>
                            </div>
                        ))
                    )}
                </div>

                <div className="flex-between" style={{ marginTop: '1rem', paddingTop: '1rem', borderTop: '1px solid var(--border-color)' }}>
                    <button className="btn btn-outline" onClick={onClose}>Cancel</button>
                    <button className="btn btn-primary" onClick={handleSave} disabled={submitting}>
                        {submitting ? 'Saving...' : <><Save size={18} /> Save Grades</>}
                    </button>
                </div>
            </div>
        </div>
    );
};

export default GradeLogDialog;
