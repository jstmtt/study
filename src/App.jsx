import React from 'react';
import { BrowserRouter, Routes, Route, useNavigate } from 'react-router-dom';
import Dashboard from './components/Dashboard';
import ModuleView from './components/ModuleView';
import Settings from './components/Settings';
import TimerView from './components/TimerView';
import AuthPage from './components/AuthPage';
import TopicView from './components/TopicView';
import { AuthProvider, useAuth } from './context/AuthContext';
import { StoreProvider, useStore } from './context/StoreContext';
import { BookOpen, Settings as SettingsIcon, PlayCircle, LogIn, LogOut, User } from 'lucide-react';
import './App.css';

const NavigationBar = () => {
  const navigate = useNavigate();
  const { user, profile, signOut } = useAuth();
  const { timerRunning, timerSeconds } = useStore();

  const handleLogout = async () => {
    await signOut();
    navigate('/');
  };

  // Global Tab Close Protection
  React.useEffect(() => {
    const handleBeforeUnload = (e) => {
      if (timerRunning || timerSeconds > 0) {
        e.preventDefault();
        e.returnValue = ''; // Trigger native browser prompt
      }
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [timerRunning, timerSeconds]);

  const formatTime = (totalSeconds) => {
    const h = Math.floor(totalSeconds / 3600);
    const m = Math.floor((totalSeconds % 3600) / 60);
    const s = totalSeconds % 60;
    if (h > 0) return `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  return (
    <nav className="nav-bar" style={{ padding: '1.5rem 2rem', borderBottom: '1px solid var(--border-color)', background: 'var(--bg-panel)', backdropFilter: 'blur(10px)', position: 'sticky', top: 0, zIndex: 10 }}>
      <div
        className="flex-row interactive"
        style={{ cursor: 'pointer', gap: '0.75rem' }}
        onClick={() => {
          navigate('/');
        }}
      >
        <div style={{ background: 'linear-gradient(135deg, var(--accent-primary), var(--accent-secondary))', padding: '0.5rem', borderRadius: '8px', display: 'flex' }}>
          <BookOpen color="white" size={24} />
        </div>
        <span className="nav-logo">StudySync</span>
      </div>
      <div className="flex-row" style={{ gap: '1rem' }}>
        <button
          className="btn btn-primary flex-row"
          onClick={() => navigate('/timer')}
          style={{
            padding: '0.5rem 1rem', gap: '0.5rem', borderRadius: '20px',
            animation: timerRunning ? 'pulse 2s cubic-bezier(0.4, 0, 0.6, 1) infinite' : 'none',
            background: timerRunning ? 'var(--accent-primary)' : 'rgba(255,255,255,0.05)',
            border: timerRunning ? 'none' : '1px solid var(--border-color)',
            color: timerRunning ? '#000' : 'var(--text-main)',
            fontWeight: 'bold',
            fontVariantNumeric: 'tabular-nums'
          }}
        >
          {timerRunning || timerSeconds > 0 ? (
            <>
              <div style={{ width: '8px', height: '8px', borderRadius: '50%', background: timerRunning ? '#000' : 'var(--accent-warning)' }}></div>
              {formatTime(timerSeconds)}
            </>
          ) : (
            <><PlayCircle size={18} /> Timer</>
          )}
        </button>

        <div
          className="interactive flex-row"
          style={{ cursor: 'pointer', padding: '0.5rem', borderRadius: '50%', background: 'rgba(255,255,255,0.05)' }}
          onClick={() => navigate('/settings')}
          title="Settings"
        >
          <SettingsIcon size={20} color="var(--text-muted)" />
        </div>

        {user ? (
          <div className="flex-row" style={{ borderLeft: '1px solid var(--border-color)', paddingLeft: '1rem', marginLeft: '0.5rem' }}>
            <div className="flex-row" style={{ gap: '0.5rem', color: 'var(--text-main)', fontSize: '0.9rem' }}>
              <User size={16} color="var(--accent-primary)" />
              <span style={{ fontWeight: '600' }}>{profile?.username || 'Student'}</span>
              {profile?.is_admin && <span style={{ fontSize: '0.7rem', background: 'var(--accent-warning)', color: '#000', padding: '2px 6px', borderRadius: '4px', fontWeight: 'bold' }}>Admin</span>}
            </div>
            <button
              onClick={handleLogout}
              className="btn btn-outline flex-row"
              style={{ padding: '0.4rem 0.8rem', gap: '0.4rem', fontSize: '0.85rem' }}
            >
              <LogOut size={16} /> Logout
            </button>
          </div>
        ) : (
          <div className="flex-row" style={{ borderLeft: '1px solid var(--border-color)', paddingLeft: '1rem', marginLeft: '0.5rem' }}>
            <button
              onClick={() => navigate('/auth')}
              className="btn btn-outline flex-row"
              style={{ padding: '0.4rem 1rem', gap: '0.4rem' }}
            >
              <LogIn size={16} /> Login
            </button>
          </div>
        )}
      </div>
    </nav>
  );
};

function App() {
  return (
    <AuthProvider>
      <StoreProvider>
        <BrowserRouter>
          <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
            <NavigationBar />
            <main style={{ flex: 1 }}>
              <Routes>
                <Route path="/" element={<Dashboard />} />
                <Route path="/module/:id" element={<ModuleView />} />
                <Route path="/module/:moduleId/topic/:topicId" element={<TopicView />} />
                <Route path="/settings" element={<Settings />} />
                <Route path="/timer" element={<TimerView />} />
                <Route path="/auth" element={<AuthPage />} />
                <Route path="/log-session" element={
                  <div className="app-container">
                    <h2>Quick Session Logger</h2>
                    <p>Select a module from the dashboard to log a detailed session.</p>
                    <button className="btn btn-primary" onClick={() => window.history.back()}>Go Back</button>
                  </div>
                } />
              </Routes>
            </main>
          </div>
        </BrowserRouter>
      </StoreProvider>
    </AuthProvider>
  );
}

export default App;
