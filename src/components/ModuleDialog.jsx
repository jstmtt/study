import React, { useState } from 'react';
import { X } from 'lucide-react';
import { supabase } from '../supabaseClient';
import { useAuth } from '../context/AuthContext';

const ModuleDialog = ({ onClose }) => {
    const { user } = useAuth();
    const [name, setName] = useState('');
    const [weight, setWeight] = useState(10);
    const [year, setYear] = useState(1);
    const [color, setColor] = useState('#58a6ff');
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');

    const handleSubmit = async (e) => {
        e.preventDefault();
        setLoading(true);
        setError('');

        try {
            const { error: insertError } = await supabase
                .from('modules')
                .insert([{
                    name,
                    weight,
                    theme: color,
                    admin_id: user?.id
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
                    <h2 className="text-xl" style={{ margin: 0 }}>Create New Module</h2>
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
                        <label>Module Name</label>
                        <input
                            type="text"
                            required
                            className="glass-panel"
                            value={name}
                            onChange={(e) => setName(e.target.value)}
                            placeholder="e.g. Computer Science 101"
                            style={{ padding: '0.75rem', width: '100%', background: 'var(--bg-panel)', color: 'white' }}
                        />
                    </div>

                    <div className="grid-cols-2">
                        <div className="flex-col" style={{ gap: '0.5rem' }}>
                            <label>Course Weight (%)</label>
                            <input
                                type="number"
                                required min="1" max="100"
                                className="glass-panel"
                                value={weight}
                                onChange={(e) => setWeight(Number(e.target.value))}
                                style={{ padding: '0.75rem', width: '100%', background: 'var(--bg-panel)', color: 'white' }}
                            />
                        </div>

                        <div className="flex-col" style={{ gap: '0.5rem' }}>
                            <label>Year of Study</label>
                            <select
                                className="glass-panel"
                                value={year}
                                onChange={(e) => setYear(Number(e.target.value))}
                                style={{ padding: '0.75rem', width: '100%', background: 'var(--bg-panel)', color: 'white' }}
                            >
                                {[1, 2, 3, 4, 5, 6].map(y => <option key={y} value={y}>Year {y}</option>)}
                            </select>
                        </div>
                    </div>

                    <div className="flex-col" style={{ gap: '0.5rem' }}>
                        <label>Theme Color</label>
                        <input
                            type="color"
                            value={color}
                            onChange={(e) => setColor(e.target.value)}
                            style={{ padding: '0', width: '100%', height: '40px', background: 'transparent', border: 'none', cursor: 'pointer' }}
                        />
                    </div>

                    <button type="submit" className="btn btn-primary" style={{ marginTop: '1rem', padding: '1rem' }} disabled={loading}>
                        {loading ? 'Creating...' : 'Add Module'}
                    </button>
                </form>
            </div>
        </div>
    );
};

export default ModuleDialog;
