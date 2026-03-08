import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, ExternalLink, PlusCircle, CheckCircle, FileText, ChevronDown, Trash2 } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { useAuth } from '../context/AuthContext';
import { supabase } from '../supabaseClient';
import ExamDialog from './ExamDialog';
import DocumentViewer from './common/DocumentViewer';

const CustomSelect = ({ value, onChange, options }) => {
    const [isOpen, setIsOpen] = useState(false);
    const selected = options.find(o => o.value === value) || options[0];

    return (
        <div style={{ position: 'relative', width: '100%' }}>
            <div
                className="glass-panel flex-between"
                onClick={() => setIsOpen(!isOpen)}
                style={{
                    padding: '0.75rem', cursor: 'pointer', background: 'var(--bg-panel)',
                    border: isOpen ? '1px solid var(--accent-blue)' : '1px solid var(--border-color)',
                    userSelect: 'none'
                }}
            >
                <span className="truncate">{selected?.label || 'Select Topic'}</span>
                <ChevronDown size={18} style={{ transform: isOpen ? 'rotate(180deg)' : 'none', transition: 'transform 0.2s' }} />
            </div>

            {isOpen && (
                <>
                    <div style={{ position: 'fixed', inset: 0, zIndex: 40 }} onClick={() => setIsOpen(false)} />
                    <div
                        style={{
                            position: 'absolute', top: '100%', left: 0, right: 0, marginTop: '0.5rem',
                            zIndex: 50, maxHeight: '250px', overflowY: 'auto', padding: '0.25rem',
                            display: 'flex', flexDirection: 'column', gap: '2px',
                            background: '#0f172a', /* Solid dark slate to prevent bleed-through */
                            border: '1px solid var(--border-color)',
                            borderRadius: '12px',
                            boxShadow: '0 10px 25px rgba(0,0,0,0.8)'
                        }}
                    >
                        {options.map(opt => (
                            <div
                                key={opt.value}
                                onClick={() => { onChange(opt.value); setIsOpen(false); }}
                                style={{
                                    padding: '0.75rem',
                                    borderRadius: '6px',
                                    cursor: 'pointer',
                                    background: value === opt.value ? 'rgba(88, 166, 255, 0.1)' : 'transparent',
                                    color: value === opt.value ? 'var(--accent-blue)' : 'var(--text-primary)',
                                    transition: 'background 0.1s'
                                }}
                                onMouseEnter={(e) => e.target.style.background = 'rgba(255,255,255,0.05)'}
                                onMouseLeave={(e) => e.target.style.background = value === opt.value ? 'rgba(88, 166, 255, 0.1)' : 'transparent'}
                            >
                                <span className="truncate" style={{ display: 'block' }}>{opt.label}</span>
                            </div>
                        ))}
                    </div>
                </>
            )}
        </div>
    );
};

const ModuleView = () => {
    const { id } = useParams();
    const navigate = useNavigate();
    const { modules, events, grades, refetch } = useStore();
    const { user, isAdmin } = useAuth();

    // Local state for module specific resources and confidence
    const [resources, setResources] = useState([]);
    const [topicConfidence, setTopicConfidence] = useState({});
    const [viewerResource, setViewerResource] = useState(null);
    const [showAddResource, setShowAddResource] = useState(false);
    const [rTitle, setRTitle] = useState('');
    const [rUrl, setRUrl] = useState('');
    const [rFile, setRFile] = useState(null);

    // Minimal form state for mock logging

    const module = modules.find(m => m.id === id);
    const tests = events.filter(t => t.module_id === id);

    // Minimal form state for mock logging
    const [topic, setTopic] = useState(module?.topics[0]?.name || '');
    const [duration, setDuration] = useState(30);
    const [intensity, setIntensity] = useState(3);
    const [logStatus, setLogStatus] = useState(null);
    const [showExamDialog, setShowExamDialog] = useState(false);

    if (!module) return <div className="app-container">Module not found.</div>;

    const fetchResourcesAndConfidence = async () => {
        try {
            // 1. Fetch Resources
            const { data: resData, error: resError } = await supabase
                .from('resources')
                .select('*')
                .eq('module_id', id)
                .order('created_at', { ascending: false });
            if (!resError && resData) setResources(resData);

            // 2. Fetch Confidence (if logged in)
            if (user && module?.topics?.length > 0) {
                const topicIds = module.topics.map(t => t.id);
                const { data: confData, error: confError } = await supabase
                    .from('user_confidence')
                    .select('topic_id, level')
                    .eq('user_id', user.id)
                    .in('topic_id', topicIds);

                if (!confError && confData) {
                    const confMap = {};
                    confData.forEach(c => confMap[c.topic_id] = c.level);
                    setTopicConfidence(confMap);
                }
            }
        } catch (err) {
            console.error("Failed fetching module data:", err);
        }
    };

    useEffect(() => {
        if (id && module) fetchResourcesAndConfidence();
    }, [id, module, user]);

    const handleLogSubmit = async (e) => {
        e.preventDefault();
        if (!user) {
            alert("Please log in to save study sessions.");
            return;
        }

        try {
            const { error: insertError } = await supabase
                .from('study_sessions')
                .insert([{
                    user_id: user.id,
                    module_id: module.id,
                    topic_id: module.topics?.find(t => t.name === topic)?.id || null, // Best effort link
                    duration_mins: duration,
                    intensity,
                    session_date: new Date().toISOString().split('T')[0]
                }]);

            if (insertError) throw insertError;

            setLogStatus('success');

            // Play a satisfying completion chime
            try {
                const audio = new Audio('https://cdn.pixabay.com/download/audio/2021/08/04/audio_bb630cc098.mp3?filename=success-1-6297.mp3');
                audio.volume = 0.5;
                audio.play();
            } catch (e) {
                // Ignore audio errors (browser autoplay policies, etc)
            }

            setTimeout(() => setLogStatus(null), 2000);
            refetch(); // Update global store natively
        } catch (err) {
            console.error("Error logging session:", err);
            alert("Failed to log session: " + err.message);
        }
    };

    const handleAddTopic = async () => {
        if (!isAdmin) return;

        const topicName = prompt("Enter Topic Name:");
        if (!topicName) return;

        const weightStr = prompt("Enter Topic Weight (%)", "10");
        const topicWeight = parseInt(weightStr) || 0;

        try {
            const { error } = await supabase
                .from('topics')
                .insert([{
                    module_id: module.id,
                    name: topicName,
                    weight: topicWeight
                }]);

            if (error) throw error;
            refetch(); // Trigger re-render with new topic
        } catch (err) {
            console.error("Error adding topic:", err);
            alert("Failed to add topic: " + err.message);
        }
    };

    const handleAddResource = async (e) => {
        e.preventDefault();

        if (!rTitle || (!rUrl && !rFile)) {
            alert("Please provide a title and either a file or a URL.");
            return;
        }

        try {
            let finalUrl = rUrl;

            // Handle Supabase Storage upload if a physical file is provided
            if (rFile) {
                const fileExt = rFile.name.split('.').pop();
                const fileName = `module-${module.id}-${Date.now()}.${fileExt}`;

                const { error: uploadError } = await supabase.storage
                    .from('resources')
                    .upload(fileName, rFile);

                if (uploadError) throw uploadError;

                const { data } = supabase.storage
                    .from('resources')
                    .getPublicUrl(fileName);

                finalUrl = data.publicUrl;
            }

            const { error } = await supabase
                .from('resources')
                .insert([{
                    module_id: module.id,
                    title: rTitle,
                    url: finalUrl,
                    type: rFile ? 'Document' : (rUrl.includes('youtube.com') || rUrl.includes('youtu.be') ? 'Video' : 'Link'),
                    added_by: user.id
                }]);

            if (error) throw error;

            fetchResourcesAndConfidence();
            setRTitle('');
            setRUrl('');
            setRFile(null);
            setShowAddResource(false);
        } catch (err) {
            console.error("Error adding resource:", err);
            alert("Failed to add resource. Ensure your file/URL is valid and the storage bucket is created.");
        }
    };

    // Removed legacy string-based confidence toggle logic. Mastery is now strictly a 0-100 integer managed via TopicView.

    const handleTopicWeightUpdate = async (topicId, newWeight) => {
        if (!isAdmin) return;
        const weightValue = parseInt(newWeight);
        if (isNaN(weightValue)) return;

        try {
            const { error } = await supabase
                .from('topics')
                .update({ weight: weightValue })
                .eq('id', topicId);

            if (error) throw error;
            refetch(); // Trigger re-render to reflect new weight globally
        } catch (err) {
            console.error("Error updating topic weight:", err);
            alert("Failed to update topic weight.");
        }
    };

    const handleTestWeightUpdate = async (testId, newWeight) => {
        if (!isAdmin) return;
        const weightValue = parseInt(newWeight);
        if (isNaN(weightValue)) return;

        try {
            const { error } = await supabase
                .from('timeline_events')
                .update({ weight: weightValue })
                .eq('id', testId);

            if (error) throw error;
            refetch(); // Trigger re-render to reflect new weight globally
        } catch (err) {
            console.error("Error updating test weight:", err);
            alert("Failed to update test weight.");
        }
    };

    const handleDeleteResource = async (resourceId) => {
        if (!isAdmin) return;
        if (!window.confirm("Are you sure you want to permanently delete this resource?")) return;

        try {
            const { error } = await supabase
                .from('resources')
                .delete()
                .eq('id', resourceId);

            if (error) throw error;
            fetchResourcesAndConfidence(); // Refresh UI
        } catch (err) {
            console.error("Error deleting resource:", err);
            alert("Failed to delete resource.");
        }
    };

    const handleGradeUpdate = async (eventId, newGrade) => {
        if (!user) {
            alert("Please log in to track your grades.");
            return;
        }

        const gradeValue = parseFloat(newGrade);

        try {
            if (isNaN(gradeValue) || newGrade === '') {
                // Delete if cleared
                await supabase
                    .from('user_grades')
                    .delete()
                    .match({ user_id: user.id, event_id: eventId });
            } else {
                // Upsert
                await supabase
                    .from('user_grades')
                    .upsert({
                        user_id: user.id,
                        event_id: eventId,
                        grade: gradeValue
                    }, { onConflict: 'user_id, event_id' });
            }
            // Trusting global StoreContext realtime subscription to update the UI
        } catch (err) {
            console.error("Failed to update grade:", err);
            alert("Failed to save grade.");
        }
    };

    return (
        <div className="app-container">
            {/* Nav */}
            <div className="flex-row" style={{ cursor: 'pointer', color: 'var(--text-muted)', marginBottom: '1rem' }} onClick={() => navigate('/')}>
                <ArrowLeft size={20} /> <span className="text-sm">Back to Dashboard</span>
            </div>

            <header className="glass-panel" style={{
                borderTop: `4px solid ${module.theme || 'var(--border-color)'}`,
                padding: '1.25rem'
            }}>
                <h1 className="text-gradient" style={{
                    fontSize: '2rem',
                    marginBottom: '0.5rem',
                    backgroundImage: `linear-gradient(135deg, ${module.theme || 'white'}, #fff)`,
                    lineHeight: 1.2
                }}>
                    {module.name}
                </h1>
                <p className="text-lg text-muted">Focus Area and Topic Details</p>
            </header>

            <div className="grid-cols-2">
                {/* Left Col: Resources & Tests */}
                <div className="flex-col">
                    <section className="glass-panel" style={{ marginBottom: '1.5rem' }}>
                        <div className="flex-between" style={{ marginBottom: '1rem' }}>
                            <h2 className="flex-row text-xl" style={{ margin: 0 }}>
                                <FileText color="var(--accent-primary)" /> Module Vault
                            </h2>
                            {user && (
                                <button className="btn btn-outline" style={{ padding: '0.3rem 0.6rem', fontSize: '0.8rem' }} onClick={() => setShowAddResource(!showAddResource)}>
                                    + Add Resource
                                </button>
                            )}
                        </div>

                        {showAddResource && (
                            <form onSubmit={handleAddResource} className="inner-panel flex-col" style={{ gap: '0.75rem', marginBottom: '1rem', background: 'var(--bg-panel)' }}>
                                <input
                                    type="text" className="glass-panel" placeholder="Resource Title (e.g., Module Syllabus)"
                                    value={rTitle} onChange={e => setRTitle(e.target.value)} required
                                    style={{ padding: '0.5rem' }}
                                />
                                <div className="flex-col" style={{ gap: '0.25rem' }}>
                                    <span className="text-xs text-muted" style={{ paddingLeft: '0.25rem' }}>Upload Document (PDF, PPT, DOC)</span>
                                    <div className="flex-row glass-panel" style={{ padding: '0.4rem', gap: '0.5rem', alignItems: 'center' }}>
                                        <label className="btn btn-outline" style={{ padding: '0.3rem 0.6rem', fontSize: '0.8rem', cursor: 'pointer', margin: 0 }}>
                                            Choose File
                                            <input
                                                type="file"
                                                style={{ display: 'none' }}
                                                onChange={e => setRFile(e.target.files[0])}
                                                accept=".pdf,.doc,.docx,.ppt,.pptx"
                                            />
                                        </label>
                                        <span className="text-sm truncate" style={{ flex: 1, color: rFile ? 'white' : 'var(--text-muted)' }}>
                                            {rFile ? rFile.name : 'No file selected'}
                                        </span>
                                    </div>
                                </div>
                                <div className="text-center text-xs text-muted" style={{ padding: '0.25rem 0' }}>— OR —</div>
                                <div className="flex-col" style={{ gap: '0.25rem' }}>
                                    <span className="text-xs text-muted" style={{ paddingLeft: '0.25rem' }}>External Link (YouTube, Notion, Drive)</span>
                                    <input
                                        type="url" className="glass-panel" placeholder="https://..."
                                        value={rUrl} onChange={e => setRUrl(e.target.value)}
                                        style={{ padding: '0.5rem' }}
                                    />
                                </div>
                                <div className="flex-row" style={{ gap: '0.5rem', justifyContent: 'flex-end', marginTop: '0.5rem' }}>
                                    <button type="button" className="btn btn-outline" onClick={() => setShowAddResource(false)} style={{ padding: '0.4rem 0.8rem' }}>Cancel</button>
                                    <button type="submit" className="btn btn-primary" style={{ padding: '0.4rem 0.8rem' }}>Upload Resource</button>
                                </div>
                            </form>
                        )}

                        <div className="flex-col" style={{ gap: '0.5rem' }}>
                            {resources.length === 0 ? (
                                <p className="text-muted text-sm">No resources added yet. Help your friends out!</p>
                            ) : (
                                resources.map(res => (
                                    <div key={res.id} className="inner-panel flex-col" style={{ background: res.is_official ? 'rgba(88, 166, 255, 0.05)' : 'var(--bg-inner-panel)', borderLeft: res.is_official ? '3px solid var(--accent-primary)' : '3px solid transparent', overflow: 'hidden' }}>
                                        <div className="flex-between interactive cursor-pointer"
                                            onClick={() => {
                                                if (res.type === 'Document') setViewerResource(res);
                                                else window.open(res.url, '_blank');
                                            }}
                                            style={{ padding: '0.75rem', flex: 1 }}
                                        >
                                            <div>
                                                <strong>{res.title}</strong>
                                                {res.is_official && <span className="text-xs text-gradient" style={{ marginLeft: '8px', backgroundImage: 'linear-gradient(135deg, #58a6ff, #10b981)' }}>Official</span>}
                                            </div>
                                            <ExternalLink size={16} color="var(--text-muted)" />
                                        </div>
                                        {isAdmin && (
                                            <div style={{ padding: '0 0.75rem 0.75rem', display: 'flex', justifyContent: 'flex-end' }}>
                                                <button
                                                    className="btn btn-outline interactive hover-danger"
                                                    onClick={(e) => { e.stopPropagation(); handleDeleteResource(res.id); }}
                                                    style={{ padding: '0.3rem 0.6rem', border: 'none', color: 'var(--text-muted)' }}
                                                    title="Delete Resource"
                                                >
                                                    <Trash2 size={16} />
                                                </button>
                                            </div>
                                        )}
                                    </div>
                                ))
                            )}
                        </div>
                    </section>

                    <section className="glass-panel" style={{ marginBottom: '1.5rem' }}>
                        <div className="flex-between" style={{ marginBottom: '1rem' }}>
                            <h2 className="flex-row text-xl" style={{ margin: 0 }}>
                                Topics Breakdown
                            </h2>
                            {isAdmin && (
                                <button className="btn btn-outline" style={{ padding: '0.3rem 0.6rem', fontSize: '0.8rem' }} onClick={handleAddTopic}>
                                    + Add Topic
                                </button>
                            )}
                        </div>
                        <div className="flex-col" style={{ gap: '0.5rem' }}>
                            {module.topics?.length === 0 ? (
                                <p className="text-muted">No topics created for this module yet.</p>
                            ) : (
                                module.topics?.map((t, idx) => {
                                    const rawConf = topicConfidence[t.id];
                                    const confVal = rawConf !== undefined ? Number(rawConf) : null;
                                    let confColor = 'transparent';
                                    let confBorder = 'rgba(255,255,255,0.1)';

                                    if (confVal !== null) {
                                        if (confVal < 40) { confColor = 'rgba(220, 38, 38, 0.2)'; confBorder = 'var(--accent-danger)'; }
                                        else if (confVal < 70) { confColor = 'rgba(245, 158, 11, 0.2)'; confBorder = 'var(--accent-warning)'; }
                                        else { confColor = 'rgba(16, 185, 129, 0.2)'; confBorder = 'var(--accent-success)'; }
                                    }

                                    return (
                                        <div key={idx} className="flex-between inner-panel topic-row-mobile" style={{ padding: '0.75rem', gap: '1rem' }}>
                                            <div style={{ flex: 1, paddingRight: '1rem', display: 'flex', alignItems: 'center', gap: '0.75rem', minWidth: 0 }}>
                                                <div
                                                    style={{
                                                        width: '18px', height: '18px', borderRadius: '50%',
                                                        background: confColor, border: `2px solid ${confBorder}`,
                                                        padding: 0, minWidth: '18px', flexShrink: 0
                                                    }}
                                                    title="Mastery Indicator (Click topic to edit)"
                                                />
                                                <strong
                                                    className="interactive hover-text-primary text-lg truncate"
                                                    style={{ cursor: 'pointer', transition: 'color 0.2s', flex: 1, fontSize: '1.1rem' }}
                                                    onClick={() => navigate(`/module/${module.id}/topic/${t.id}`)}
                                                >
                                                    {t.name}
                                                </strong>
                                            </div>
                                            <div className="flex-row" style={{ gap: '1rem', flexShrink: 0 }}>
                                                <div className="flex-row text-xs text-muted" style={{ gap: '0.5rem', alignItems: 'center' }}>
                                                    Weight:
                                                    <input
                                                        type="number"
                                                        defaultValue={t.weight}
                                                        disabled={!isAdmin}
                                                        onBlur={(e) => handleTopicWeightUpdate(t.id, e.target.value)}
                                                        className="inner-panel text-center"
                                                        style={{
                                                            width: '50px',
                                                            padding: '0.25rem',
                                                            opacity: isAdmin ? 1 : 0.5,
                                                            border: isAdmin ? '1px solid var(--border-color)' : 'none',
                                                            background: isAdmin ? 'var(--bg-panel)' : 'transparent',
                                                            color: 'white'
                                                        }}
                                                    />
                                                    %</div>
                                                <ChevronRight size={20} color="var(--text-muted)" />
                                            </div>
                                        </div>
                                    );
                                })
                            )}
                        </div>
                    </section>

                    <section className="glass-panel">
                        <div className="flex-between" style={{ marginBottom: '1rem' }}>
                            <h2 className="flex-row text-xl" style={{ margin: 0 }}>
                                Module Tests
                            </h2>
                            {isAdmin && (
                                <button className="btn btn-outline" style={{ padding: '0.3rem 0.6rem', fontSize: '0.8rem' }} onClick={() => setShowExamDialog(true)}>
                                    + Log Exam
                                </button>
                            )}
                        </div>
                        {tests.length > 0 ? (
                            tests.map(test => {
                                const userGrade = grades?.find(g => g.event_id === test.id);
                                const isPast = new Date(test.event_date) < new Date();

                                return (
                                    <div key={test.id} style={{ marginBottom: '1rem', paddingBottom: '1rem', borderBottom: '1px solid var(--border-color)' }}>
                                        <div className="flex-between">
                                            <strong>{test.title}</strong>
                                            <span className="text-muted text-sm">{new Date(test.event_date).toLocaleDateString()}</span>
                                        </div>
                                        <div className="flex-between" style={{ marginTop: '0.5rem' }}>
                                            <div className="flex-row text-sm text-muted" style={{ gap: '0.25rem', alignItems: 'center' }}>
                                                {test.type} •
                                                <input
                                                    type="number"
                                                    defaultValue={test.weight}
                                                    disabled={!isAdmin}
                                                    onBlur={(e) => handleTestWeightUpdate(test.id, e.target.value)}
                                                    className="inner-panel text-center text-sm"
                                                    style={{
                                                        width: '45px',
                                                        padding: '0.15rem',
                                                        opacity: isAdmin ? 1 : 0.7,
                                                        border: isAdmin ? '1px solid var(--border-color)' : 'none',
                                                        background: isAdmin ? 'var(--bg-panel)' : 'transparent',
                                                        color: 'var(--text-muted)'
                                                    }}
                                                />
                                                % Wgt
                                            </div>

                                            {/* Grade Input for logged in users on Past events (or any event really for tracking expectations) */}
                                            {user && (
                                                <div className="flex-row" style={{ gap: '0.5rem', alignItems: 'center' }}>
                                                    <span className="text-xs text-muted">Grade:</span>
                                                    <input
                                                        type="number"
                                                        className="glass-panel text-center"
                                                        placeholder="-"
                                                        defaultValue={userGrade?.grade || ''}
                                                        onBlur={(e) => handleGradeUpdate(test.id, e.target.value)}
                                                        style={{
                                                            width: '60px',
                                                            padding: '0.25rem',
                                                            background: userGrade?.grade ? 'rgba(16, 185, 129, 0.1)' : 'var(--bg-panel)',
                                                            border: userGrade?.grade ? '1px solid var(--accent-success)' : '1px solid var(--border-color)',
                                                            color: 'var(--text-primary)'
                                                        }}
                                                    />
                                                    <span className="text-xs text-muted">%</span>
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                );
                            })
                        ) : (
                            <p className="text-muted">No upcoming tests for this module.</p>
                        )}
                    </section>
                </div>

                {/* Right Col: Logger */}
                <div className="flex-col">
                    <section className="glass-panel" style={{ height: '100%' }}>
                        <h2 className="flex-row text-xl" style={{ marginBottom: '1.5rem' }}>
                            <PlusCircle color="var(--accent-success)" /> Study Logger
                        </h2>
                        <form onSubmit={handleLogSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>

                            <div className="flex-col" style={{ gap: '0.5rem' }}>
                                <label>Topic</label>
                                <CustomSelect
                                    value={topic}
                                    onChange={setTopic}
                                    options={[
                                        ...(module.topics?.map(t => ({ value: t.name, label: t.name })) || []),
                                        { value: 'general', label: 'General Review' },
                                        { value: 'mock_exam', label: 'Mock Exam' }
                                    ]}
                                />
                            </div>

                            <div className="flex-col" style={{ gap: '0.5rem' }}>
                                <label>Duration (Minutes)</label>
                                <div className="flex-row grid-cols-4">
                                    {[15, 30, 45, 60, 90, 120].map(mins => (
                                        <button
                                            type="button"
                                            key={mins}
                                            className={`btn ${duration === mins ? 'btn-primary' : 'btn-outline'}`}
                                            onClick={() => setDuration(mins)}
                                            style={{ padding: '0.5rem' }}
                                        >
                                            {mins}m
                                        </button>
                                    ))}
                                </div>
                            </div>

                            <div className="flex-col" style={{ gap: '0.5rem' }}>
                                <label className="flex-between">
                                    <span>Focus Intensity (1-5)</span>
                                    <span className="text-sm text-muted">
                                        {intensity <= 2 ? 'Low Quality' : intensity === 3 ? 'Medium Quality' : 'High Quality'}
                                    </span>
                                </label>
                                <div className="flex-row grid-cols-5">
                                    {[1, 2, 3, 4, 5].map(lvl => (
                                        <button
                                            type="button"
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

                            <div className="flex-col" style={{ gap: '0.5rem' }}>
                                <label>Notes (Optional)</label>
                                <textarea
                                    className="glass-panel"
                                    rows="3"
                                    placeholder="What did you focus on?"
                                    style={{ width: '100%', resize: 'none', background: 'var(--bg-panel)', color: 'white' }}
                                />
                            </div>

                            <button type="submit" className="btn btn-primary" style={{ marginTop: '1rem', width: '100%', padding: '1rem' }}>
                                {logStatus === 'success' ? (
                                    <><CheckCircle size={20} /> Logged Successfully!</>
                                ) : (
                                    'Log Study Session'
                                )}
                            </button>

                        </form>
                    </section>
                </div>
            </div>

            {showExamDialog && (
                <ExamDialog
                    isOpen={showExamDialog}
                    onClose={() => setShowExamDialog(false)}
                    moduleId={module.id}
                    onSuccess={() => { setShowExamDialog(false); refetch(); }}
                />
            )}

            {/* Document Viewer Modal */}
            {viewerResource && (
                <DocumentViewer
                    resource={viewerResource}
                    onClose={() => setViewerResource(null)}
                />
            )}

        </div>
    );
};

export default ModuleView;
