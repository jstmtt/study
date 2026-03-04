import React from 'react';
import { X, ExternalLink } from 'lucide-react';

const DocumentViewer = ({ resource, onClose }) => {
    if (!resource) return null;

    let viewerUrl = resource.url;
    let isPdf = viewerUrl.toLowerCase().endsWith('.pdf');
    let isPpt = viewerUrl.toLowerCase().endsWith('.ppt') || viewerUrl.toLowerCase().endsWith('.pptx');
    let isDoc = viewerUrl.toLowerCase().endsWith('.doc') || viewerUrl.toLowerCase().endsWith('.docx');
    let isYoutube = viewerUrl.includes('youtube.com') || viewerUrl.includes('youtu.be');

    // Route ALL documents (including PDFs) through Google Docs Viewer wrapper
    // Native browser PDF handlers frequently fail, block, or force-download on mobile.
    if (isPpt || isDoc || isPdf || (!isYoutube && !viewerUrl.includes('docs.google.com'))) {
        viewerUrl = `https://docs.google.com/viewer?url=${encodeURIComponent(resource.url)}&embedded=true`;
    } else if (isYoutube) {
        const videoId = viewerUrl.split('v=')[1]?.split('&')[0] || viewerUrl.split('youtu.be/')[1];
        if (videoId) {
            viewerUrl = `https://www.youtube.com/embed/${videoId}`;
        }
    }

    return (
        <div style={{
            position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
            background: 'rgba(5, 15, 30, 0.9)', backdropFilter: 'blur(20px)',
            zIndex: 9999, display: 'flex', flexDirection: 'column',
            padding: '2rem'
        }}>
            <div className="flex-between" style={{ marginBottom: '1rem', color: 'white' }}>
                <h2 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '0.5rem' }} className="text-xl">
                    <span style={{ padding: '0.2rem 0.6rem', background: 'var(--accent-primary)', fontSize: '0.8rem', borderRadius: '4px', fontWeight: 'bold' }}>VIEWER</span>
                    {resource.title}
                </h2>
                <div className="flex-row" style={{ gap: '1rem' }}>
                    <a href={resource.url} target="_blank" rel="noreferrer" className="btn btn-outline flex-row" style={{ padding: '0.4rem 0.8rem', color: 'white', borderColor: 'rgba(255,255,255,0.2)' }}>
                        <ExternalLink size={16} /> Open in New Tab
                    </a>
                    <button onClick={onClose} className="btn btn-outline flex-row" style={{ padding: '0.4rem 0.8rem', background: 'rgba(220,38,38,0.2)', borderColor: 'var(--accent-danger)', color: '#ff8a9f' }}>
                        <X size={20} /> Close
                    </button>
                </div>
            </div>

            <div style={{ flex: 1, background: '#0f172a', borderRadius: '16px', overflow: 'hidden', border: '1px solid var(--border-light)', boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.5)' }}>
                <iframe
                    src={viewerUrl}
                    style={{ width: '100%', height: '100%', border: 'none' }}
                    title={resource.title}
                    allowFullScreen
                />
            </div>
        </div>
    );
};

export default DocumentViewer;
