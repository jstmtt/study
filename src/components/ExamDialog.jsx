import React, { useState } from 'react';
import { X } from 'lucide-react';
import { supabase } from '../supabaseClient';
import { useStore } from '../context/StoreContext';

const ExamDialog = ({ onClose }) => {
    const { modules } = useStore();
    const activeModules = modules.filter(m => m.status === 'active');

    const [moduleId, setModuleId] = useState(activeModules[0]?.id || '');
    const [title, setTitle] = useState('');
    const [date, setDate] = useState('');
    const [type, setType] = useState('Exam');
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');

    const handleSubmit = async (e) => {
        e.preventDefault();
        setLoading(true);
        setError('');

        if (!moduleId) {
            setError('Please select a module');
            setLoading(false);
            return;
        }

        try {
            const { error: insertError } = await supabase
                .from('timeline_events')
                .insert([{
                    module_id: moduleId,
                    title,
                    event_date: date,
                    type
                }]);

            if (insertError) throw insertError;
            onClose();
        } catch (err) {
            setError(err.message);
            setLoading(false);
        }
    };

    return (
        <div style={{
            position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
            backgroundColor: 'rgba(0,0,0,0.7)', backdropFilter: 'blur(5px)',
            display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 50
        }}>
            <div className="glass-panel" style={{ width: '100%', maxWidth: '500px', padding: '2rem' }}>
                <div className="flex-between" style={{ marginBottom: '1.5rem' }}>
                    <h2 className="text-xl" style={{ margin: 0 }}>Log New Test/Exam</h2>
                    <button className="interactive" style={{ background: 'transparent', border: 'none', color: 'var(--text-muted)' }} onClick={onClose}>
                        <X size={24} />
                    </button>
                </div>
                {error && (
                    <div style={{ padding: '0.75rem', background: 'rgba(244, 63, 94, 0.1)', color: '#f43f5e', borderRadius: '8px', border: '1px solid #f43f5e', fontSize: '0.875rem', marginBottom: '1.5rem' }}>
                        {error}
                    </div>
                )}

                <form onSubmit={handleSubmit} className="flex-col" style={{ gap: '1.5rem' }}>
                    <div className="flex-col" style={{ gap: '0.5rem' }}>
                        <label>Module</label>
                        <select
                            className="glass-panel"
                            value={moduleId}
                            onChange={(e) => setModuleId(e.target.value)}
                            required
                            style={{ padding: '0.75rem', width: '100%', background: 'var(--bg-panel)', color: 'white' }}
                        >
                            {activeModules.length === 0 && <option value="">No Active Modules</option>}
                            {activeModules.map(m => (
                                <option key={m.id} value={m.id}>{m.name}</option>
                            ))}
                        </select>
                    </div>

                    <div className="flex-col" style={{ gap: '0.5rem' }}>
                        <label>Event Title</label>
                        <input
                            type="text"
                            required
                            className="glass-panel"
                            value={title}
                            onChange={(e) => setTitle(e.target.value)}
                            placeholder="e.g. Midterm 1"
                            style={{ padding: '0.75rem', width: '100%', background: 'var(--bg-panel)', color: 'white' }}
                        />
                    </div>

                    <div className="grid-cols-2">
                        <div className="flex-col" style={{ gap: '0.5rem' }}>
                            <label>Exam Date</label>
                            <input
                                type="date"
                                required
                                className="glass-panel"
                                value={date}
                                onChange={(e) => setDate(e.target.value)}
                                style={{ padding: '0.75rem', width: '100%', background: 'var(--bg-panel)', color: 'white' }}
                            />
                        </div>

                        <div className="flex-col" style={{ gap: '0.5rem' }}>
                            <label>Event Type</label>
                            <select
                                className="glass-panel"
                                value={type}
                                onChange={(e) => setType(e.target.value)}
                                style={{ padding: '0.75rem', width: '100%', background: 'var(--bg-panel)', color: 'white' }}
                            >
                                <option value="Exam">Exam</option>
                                <option value="Assignment">Assignment</option>
                                <option value="Project">Project</option>
                            </select>
                        </div>
                    </div>

                    <button type="submit" className="btn btn-primary" style={{ marginTop: '1rem', padding: '1rem' }} disabled={loading}>
                        {loading ? 'Creating...' : 'Create Event'}
                    </button>
                </form>
            </div>
        </div>
    );
};

export default ExamDialog;
