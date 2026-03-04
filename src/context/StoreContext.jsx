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
    const [timerSeconds, setTimerSeconds] = useState(0);

    // Global Timer Clock
    useEffect(() => {
        let interval;
        if (timerRunning) {
            interval = setInterval(() => {
                setTimerSeconds(prev => prev + 1);
            }, 1000);
        } else if (!timerRunning && timerSeconds !== 0) {
            clearInterval(interval);
        }
        return () => clearInterval(interval);
    }, [timerRunning, timerSeconds]);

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
        timerRunning, setTimerRunning, timerSeconds, setTimerSeconds
    };

    return (
        <StoreContext.Provider value={value}>
            {children}
        </StoreContext.Provider>
    );
};
