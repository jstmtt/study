import { useState, useEffect, createContext, useContext } from 'react';
import { supabase } from '../supabaseClient';
import { useAuth } from './AuthContext';

const StoreContext = createContext();

export const useStore = () => {
    return useContext(StoreContext);
};

export const StoreProvider = ({ children }) => {
    const { user } = useAuth();
    const [modules, setModules] = useState([]);
    const [events, setEvents] = useState([]);
    const [studySessions, setStudySessions] = useState([]);
    const [confidence, setConfidence] = useState([]);
    const [confidenceHistory, setConfidenceHistory] = useState([]);
    const [grades, setGrades] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);

    // Global Timer State
    const [timerRunning, setTimerRunning] = useState(false);
    const [timerPaused, setTimerPaused] = useState(false);
    const [timerSeconds, setTimerSeconds] = useState(0); // For UI display

    // Internal state for exact drift-free calculation
    const [timerStartTime, setTimerStartTime] = useState(null);
    const [timerAccumulated, setTimerAccumulated] = useState(0);

    // Global Timer Clock (Drift-Free Implementation)
    useEffect(() => {
        let interval;
        if (timerRunning && !timerPaused && timerStartTime) {
            // Update UI every second based on exact timestamp difference
            interval = setInterval(() => {
                const now = Date.now();
                const diffSeconds = Math.floor((now - timerStartTime) / 1000);
                setTimerSeconds(timerAccumulated + diffSeconds);
            }, 500); // 500ms for faster UI refresh, math strictly relies on Date.now()
        } else if (!timerRunning && timerSeconds !== 0 && !timerPaused) {
            clearInterval(interval);
        }
        return () => clearInterval(interval);
    }, [timerRunning, timerPaused, timerStartTime, timerAccumulated, timerSeconds]);

    // Timer Control Actions
    const startTimer = () => {
        setTimerStartTime(Date.now());
        setTimerRunning(true);
        setTimerPaused(false);
    };

    const pauseTimer = () => {
        if (!timerRunning || timerPaused) return;
        setTimerPaused(true);
        // Lock in the accumulated time exactly
        const now = Date.now();
        const diffSeconds = Math.floor((now - timerStartTime) / 1000);
        setTimerAccumulated(prev => prev + diffSeconds);
        setTimerSeconds(timerAccumulated + diffSeconds); // Update UI exactly
        setTimerStartTime(null);
    };

    const resumeTimer = () => {
        if (!timerRunning || !timerPaused) return;
        setTimerStartTime(Date.now());
        setTimerPaused(false);
    };

    const stopTimer = () => {
        setTimerRunning(false);
        setTimerPaused(false);
        setTimerSeconds(0);
        setTimerStartTime(null);
        setTimerAccumulated(0);
    };

    // Browser Tab Title Sync
    useEffect(() => {
        if (timerRunning) {
            const status = timerPaused ? '[Paused] ' : '';
            const hrs = Math.floor(timerSeconds / 3600);
            const mins = Math.floor((timerSeconds % 3600) / 60);
            const secs = timerSeconds % 60;
            const timeStr = `${hrs > 0 ? hrs + ':' : ''}${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
            document.title = `${status}${timeStr} - StudySync`;
        } else {
            document.title = "StudySync";
        }
    }, [timerRunning, timerPaused, timerSeconds]);

    const fetchData = async () => {
        setLoading(true);
        try {
            // 1. Fetch Global Modules
            const { data: modulesData, error: modulesError } = await supabase
                .from('modules')
                .select(`
                    id, name, weight, theme, status, admin_id,
                    topics (id, name, weight)
                `)
                .order('name');
            if (modulesError) throw modulesError;

            // Sort topics naturally by name (e.g., "1." before "2." before "10.")
            const sortedModules = (modulesData || []).map(m => ({
                ...m,
                topics: [...(m.topics || [])].sort((a, b) =>
                    a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' })
                )
            }));

            setModules(sortedModules);

            // 2. Fetch Global Timeline Events
            const { data: eventsData, error: eventsError } = await supabase
                .from('timeline_events')
                .select('*')
                .order('event_date', { ascending: true });

            if (eventsError) throw eventsError;
            setEvents(eventsData || []);

            // 3. Fetch User Study Sessions (if logged in)
            if (user) {
                const { data: sessionData, error: sessionError } = await supabase
                    .from('study_sessions')
                    .select('*')
                    .eq('user_id', user.id);

                if (sessionError) throw sessionError;
                setStudySessions(sessionData || []);

                // 4. Fetch User Confidence
                const { data: confData, error: confError } = await supabase
                    .from('user_confidence')
                    .select('*')
                    .eq('user_id', user.id);

                if (confError) throw confError;
                setConfidence(confData || []);
                console.log("Global Store updated Confidence Array:", confData);

                // 5. Fetch User Confidence History
                const { data: confHistData, error: confHistError } = await supabase
                    .from('user_confidence_history')
                    .select('*')
                    .eq('user_id', user.id)
                    .order('changed_at', { ascending: true });

                if (confHistError) throw confHistError;
                setConfidenceHistory(confHistData || []);

                // 6. Fetch User Grades
                const { data: gradesData, error: gradesError } = await supabase
                    .from('user_grades')
                    .select('*')
                    .eq('user_id', user.id);

                if (gradesError) throw gradesError;
                setGrades(gradesData || []);
            } else {
                setStudySessions([]);
                setConfidence([]);
                setGrades([]);
            }

        } catch (err) {
            console.error("Error fetching store data:", err.message);
            setError(err.message);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchData();

        // Listen for changes (e.g., when user logs a new session or admin adds a module)
        const channels = [
            supabase.channel('custom-modules-channel')
                .on('postgres_changes', { event: '*', schema: 'public', table: 'modules' }, payload => {
                    fetchData();
                }).subscribe(),
            supabase.channel('custom-events-channel')
                .on('postgres_changes', { event: '*', schema: 'public', table: 'timeline_events' }, payload => {
                    fetchData();
                }).subscribe(),
            supabase.channel('custom-sessions-channel')
                .on('postgres_changes', { event: '*', schema: 'public', table: 'study_sessions', filter: user ? `user_id=eq.${user.id}` : undefined }, payload => {
                    fetchData();
                }).subscribe(),
            supabase.channel('custom-confidence-channel')
                .on('postgres_changes', { event: '*', schema: 'public', table: 'user_confidence', filter: user ? `user_id=eq.${user.id}` : undefined }, payload => {
                    fetchData();
                }).subscribe(),
            supabase.channel('custom-grades-channel')
                .on('postgres_changes', { event: '*', schema: 'public', table: 'user_grades', filter: user ? `user_id=eq.${user.id}` : undefined }, payload => {
                    fetchData();
                }).subscribe()
        ];

        return () => {
            channels.forEach(channel => supabase.removeChannel(channel));
        };
    }, [user?.id]);

    const value = {
        modules, events, studySessions, confidence, confidenceHistory, grades, loading, error, refetch: fetchData,
        timerRunning, timerPaused, timerSeconds, setTimerSeconds, startTimer, pauseTimer, resumeTimer, stopTimer
    };

    return (
        <StoreContext.Provider value={value}>
            {children}
        </StoreContext.Provider>
    );
};
