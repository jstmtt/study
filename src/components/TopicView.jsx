import React, { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, ExternalLink, PlayCircle, BookOpen, Search, Youtube, Trash2 } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { useAuth } from '../context/AuthContext';
import { supabase } from '../supabaseClient';
import DocumentViewer from './common/DocumentViewer';

const TopicView = () => {
    const { moduleId, topicId } = useParams();
    const navigate = useNavigate();
    const { modules, confidence, setTimerRunning, setTimerSeconds, refetch } = useStore();
    const { user, profile, isAdmin } = useAuth();

    const [resources, setResources] = useState([]);
    const [localConfidence, setLocalConfidence] = useState(null);
    const [viewerResource, setViewerResource] = useState(null);
    const [showAddResource, setShowAddResource] = useState(false);
    const [rTitle, setRTitle] = useState('');
    const [rUrl, setRUrl] = useState('');
    const [rFile, setRFile] = useState(null);

    const module = modules.find(m => m.id === moduleId);
    const topic = module?.topics?.find(t => t.id === topicId);

    const loadedTopicId = useRef(null);
    const initialConfidence = useRef(null);

    useEffect(() => {
        if (!topic) return;

        // Fetch Resources explicitly tagged for this topic
        const fetchTopicData = async () => {
            const { data } = await supabase
                .from('resources')
                .select('*')
                .eq('topic_id', topicId);
            setResources(data || []);
        };
        fetchTopicData();

        // Check global store for confidence
        const confRecord = confidence.find(c => c.topic_id === topicId);
        let initialVal = null;
        if (confRecord) {
            if (confRecord.level === 'Red' || confRecord.level === 'red') initialVal = 20;
            else if (confRecord.level === 'Yellow' || confRecord.level === 'yellow') initialVal = 55;
            else if (confRecord.level === 'Green' || confRecord.level === 'green') initialVal = 90;
            else initialVal = Number(confRecord.level) || 0;
        }

        // Only map global state to local state if we just loaded this topic
        // This prevents the slider from glitching out due to delayed realtime 
        // database webhooks while the user is actively dragging it.
        if (loadedTopicId.current !== topicId || localConfidence === null) {
            setLocalConfidence(initialVal);
            loadedTopicId.current = topicId;
            initialConfidence.current = initialVal;
        }
    }, [topicId, confidence, topic]);

    if (!module || !topic) return <div className="app-container">Loading Topic...</div>;

    const handleStartTimer = () => {
        setTimerSeconds(0);
        setTimerRunning(true);
        navigate('/timer');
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
                const fileName = `${topicId}-${Date.now()}.${fileExt}`;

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
                    topic_id: topicId,
                    title: rTitle,
                    url: finalUrl,
                    type: rFile ? 'Document' : (rUrl.includes('youtube.com') || rUrl.includes('youtu.be') ? 'Video' : 'Link'),
                    added_by: user.id
                }]);

            if (error) throw error;

            // Re-fetch topic resources
            const { data } = await supabase.from('resources').select('*').eq('topic_id', topicId);
            setResources(data || []);

            setRTitle('');
            setRUrl('');
            setRFile(null);
            setShowAddResource(false);
        } catch (err) {
            alert("Failed to add resource. Ensure your file/URL is valid and the storage bucket is created (setup_storage.sql).");
            console.error(err);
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

            // Re-fetch topic resources
            const { data } = await supabase.from('resources').select('*').eq('topic_id', topicId);
            setResources(data || []);
        } catch (err) {
            console.error("Error deleting resource:", err);
            alert("Failed to delete resource.");
        }
    };

    const handleConfidenceSave = async (newVal) => {
        if (!user) {
            alert("Please sign up or log in to track your mastery progress for this topic!");
            return;
        }

        const valToSave = Number(newVal);
        setLocalConfidence(valToSave);

        if (valToSave >= 70) {
            try {
                const audio = new Audio('https://cdn.pixabay.com/download/audio/2022/03/15/audio_73155700a4.mp3?filename=pop-39222.mp3');
                audio.volume = 0.4;
                audio.play();
            } catch (e) { }
        }

        try {
            const { error } = await supabase
                .from('user_confidence')
                .upsert({
                    user_id: user.id,
                    topic_id: topicId,
                    level: valToSave,
                    updated_at: new Date().toISOString()
                }, { onConflict: 'user_id, topic_id' });

            if (error) {
                console.error("Supabase Save Error:", error);
                alert("Database Error! Run the fix_rls.sql script in Supabase to fix table permissions.");
                throw error;
            }

            // Immediately re-sync the global application state so charts and dashboards reflect the new score
            await refetch();
        } catch (err) {
            console.error("Failed to update confidence:", err);
        }
    };

    const getCategory = (val) => {
        if (val === null || val === undefined) return null;
        if (val < 40) return 'red';
        if (val < 70) return 'yellow';
        return 'green';
    };

    const currentCat = getCategory(localConfidence);

    const confDisplay = {
        'red': { color: 'var(--accent-danger)', text: 'Struggling', bg: 'rgba(220, 38, 38, 0.1)', border: '1px solid var(--accent-danger)' },
        'yellow': { color: 'var(--accent-warning)', text: 'Learning', bg: 'rgba(245, 158, 11, 0.1)', border: '1px solid var(--accent-warning)' },
        'green': { color: 'var(--accent-success)', text: 'Mastered', bg: 'rgba(16, 185, 129, 0.1)', border: '1px solid var(--accent-success)' }
    };

    const currentConf = currentCat ? confDisplay[currentCat] : null;

    return (
        <div className="app-container" style={{ maxWidth: '800px', margin: '0 auto' }}>
            {/* Nav */}
            <div className="flex-row" style={{ cursor: 'pointer', color: 'var(--text-muted)', marginBottom: '1.5rem' }} onClick={() => navigate(`/module/${moduleId}`)}>
                <ArrowLeft size={20} /> Back to {module.name}
            </div>

            <header className="glass-panel" style={{ borderLeft: `4px solid ${module.theme || 'var(--accent-primary)'}` }}>
                <div className="flex-between">
                    <div>
                        <span className="text-sm text-gradient">{module.name}</span>
                        <h1 className="text-3xl" style={{ margin: '0.5rem 0' }}>{topic.name}</h1>
                        <p className="text-muted">Weight: {topic.weight || 10}%</p>
                    </div>
                    <div className="flex-col inner-panel" style={{ padding: '1rem', flex: '1 1 350px', maxWidth: '400px', background: 'var(--bg-panel)' }}>
                        <div className="flex-between" style={{ width: '100%', marginBottom: '0.75rem', minHeight: '46px', alignItems: 'flex-start' }}>
                            <div className="flex-col" style={{ alignItems: 'flex-start', gap: '0.2rem', flex: 1, paddingRight: '1rem' }}>
                                <span className="text-sm font-bold" style={{ lineHeight: '1.2' }}>How well do you know this topic?</span>
                                <span className="text-xs text-muted" style={{ lineHeight: '1.2' }}>Drag to indicate your understanding</span>
                            </div>
                            <div className="flex-col" style={{ alignItems: 'flex-end', gap: '0.2rem', flexShrink: 0, minWidth: '85px', opacity: currentConf ? 1 : 0, pointerEvents: currentConf ? 'auto' : 'none' }}>
                                <strong style={{ color: currentConf ? currentConf.color : 'transparent', fontSize: '1.2rem', lineHeight: '1.2' }}>
                                    {localConfidence || 0}%
                                </strong>
                                <span className="text-xs" style={{ background: currentConf ? currentConf.bg : 'transparent', padding: '2px 8px', borderRadius: '12px', border: currentConf ? currentConf.border : '1px solid transparent', color: currentConf ? currentConf.color : 'transparent', fontWeight: 'bold' }}>
                                    {currentConf ? currentConf.text : 'A'}
                                </span>
                            </div>
                        </div>
                        <div style={{ position: 'relative', width: '100%', padding: '0.5rem 0' }}>
                            <input
                                type="range"
                                min="0"
                                max="100"
                                value={localConfidence || 0}
                                onChange={(e) => setLocalConfidence(Number(e.target.value))}
                                onMouseUp={(e) => handleConfidenceSave(e.target.value)}
                                onTouchEnd={(e) => handleConfidenceSave(e.target.value)}
                                style={{
                                    width: '100%',
                                    accentColor: currentConf ? currentConf.color : 'var(--text-muted)',
                                    opacity: user ? 1 : 0.4,
                                    cursor: user ? 'grab' : 'not-allowed',
                                    height: '8px',
                                    borderRadius: '4px'
                                }}
                                disabled={!user}
                                title={user ? "Drag to set mastery percentage" : "Login required to track"}
                            />
                        </div>
                    </div>
                </div>
            </header>

            <div className="flex-row" style={{ gap: '1rem', marginTop: '1.5rem', marginBottom: '2rem' }}>
                <button className="btn btn-primary flex-row" style={{ flex: 1, padding: '1rem', gap: '0.5rem', justifyContent: 'center' }} onClick={handleStartTimer}>
                    <PlayCircle size={20} /> Start Study Timer
                </button>
            </div>

            <section className="glass-panel" style={{ marginBottom: '2rem' }}>
                <h2 className="flex-row text-xl" style={{ marginBottom: '1rem' }}>
                    <Search color="var(--accent-primary)" /> External Search
                </h2>
                <div className="grid-cols-2">
                    <a
                        href={`https://www.youtube.com/results?search_query=${encodeURIComponent(topic.name + " " + module.name)}`}
                        target="_blank" rel="noreferrer"
                        className="btn btn-outline flex-row interactive" style={{ padding: '1rem', justifyContent: 'center', gap: '0.5rem', borderColor: '#ff0000', color: '#ff0000' }}
                    >
                        <Youtube size={20} /> Search on YouTube
                    </a>
                    <a
                        href={`https://www.google.com/search?q=${encodeURIComponent(topic.name + " " + module.name + " economics")}`}
                        target="_blank" rel="noreferrer"
                        className="btn btn-outline flex-row interactive" style={{ padding: '1rem', justifyContent: 'center', gap: '0.5rem', borderColor: '#4285F4', color: '#4285f4' }}
                    >
                        <Search size={20} /> Search on Google
                    </a>
                </div>
            </section>

            <section className="glass-panel">
                <div className="flex-between" style={{ marginBottom: '1rem' }}>
                    <h2 className="flex-row text-xl" style={{ margin: 0 }}>
                        <BookOpen color="var(--accent-secondary)" /> Curated Resources
                    </h2>
                    {user && (
                        <button className="btn btn-outline flex-row" style={{ padding: '0.4rem 0.8rem', fontSize: '0.85rem' }} onClick={() => setShowAddResource(!showAddResource)}>
                            + Add Resource
                        </button>
                    )}
                </div>

                {showAddResource && (
                    <form onSubmit={handleAddResource} className="inner-panel flex-col" style={{ gap: '0.75rem', marginBottom: '1rem', background: 'var(--bg-panel)' }}>
                        <input
                            type="text" className="glass-panel" placeholder="Resource Title (e.g., Chapter 4 PDF)"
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
                        <div className="flex-row" style={{ alignItems: 'center', gap: '0.5rem' }}>
                            <hr style={{ flex: 1, borderColor: 'var(--border-color)' }} />
                            <span className="text-xs text-muted" style={{ whiteSpace: 'nowrap' }}>OR PASTE EXTERNAL URL</span>
                            <hr style={{ flex: 1, borderColor: 'var(--border-color)' }} />
                        </div>
                        <input
                            type="url" className="glass-panel" placeholder="Complete URL (Google Drive, YouTube, external link)"
                            value={rUrl} onChange={e => setRUrl(e.target.value)}
                            style={{ padding: '0.5rem' }}
                        />
                        <div className="flex-row" style={{ marginTop: '0.25rem' }}>
                            <button type="submit" className="btn btn-primary" style={{ padding: '0.5rem 1rem' }}>Save Resource</button>
                            <button type="button" className="btn btn-outline" style={{ padding: '0.5rem 1rem' }} onClick={() => setShowAddResource(false)}>Cancel</button>
                        </div>
                    </form>
                )}

                <div className="flex-col" style={{ gap: '0.5rem' }}>
                    {resources.length === 0 ? (
                        <p className="text-muted text-sm">No curated resources for this specific topic yet. Try the external search above!</p>
                    ) : (
                        resources.map(res => (
                            <div key={res.id} className="inner-panel flex-col" style={{ background: 'var(--bg-inner-panel)', borderLeft: res.type === 'Document' ? '3px solid var(--accent-primary)' : '3px solid transparent', overflow: 'hidden' }}>
                                <div className="flex-between interactive cursor-pointer"
                                    onClick={() => setViewerResource(res)}
                                    style={{ padding: '0.75rem', flex: 1 }}
                                >
                                    <div>
                                        <strong style={{ color: 'white' }}>{res.title}</strong>
                                        {res.type === 'Document' && <span className="text-xs text-muted" style={{ marginLeft: '8px' }}>Native Upload</span>}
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

            {viewerResource && (
                <DocumentViewer resource={viewerResource} onClose={() => setViewerResource(null)} />
            )}

        </div>
    );
};

export default TopicView;
