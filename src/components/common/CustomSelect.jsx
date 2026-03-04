import React, { useState } from 'react';
import { ChevronDown } from 'lucide-react';

const CustomSelect = ({ value, onChange, options, disabled = false }) => {
    const [isOpen, setIsOpen] = useState(false);
    const selected = options.find(o => o.value === value) || options[0];

    return (
        <div style={{ position: 'relative', width: '100%', opacity: disabled ? 0.5 : 1 }}>
            <div
                className="glass-panel flex-between"
                onClick={() => !disabled && setIsOpen(!isOpen)}
                style={{
                    padding: '0.75rem', cursor: disabled ? 'not-allowed' : 'pointer', background: 'var(--bg-panel)',
                    border: isOpen && !disabled ? '1px solid var(--accent-blue)' : '1px solid var(--border-color)',
                    userSelect: 'none'
                }}
            >
                <span className="truncate">{selected?.label || 'Select Option'}</span>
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

export default CustomSelect;
