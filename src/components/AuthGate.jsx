
import React, { useEffect, useState } from 'react';
import { supabase } from '../supabase';
import Auth from './Auth';

export default function AuthGate({ children }) {
  const [session, setSession] = useState(null);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!supabase) {
      setError('Supabase is not configured. Check your .env file.');
      setLoading(false);
      return;
    }

    let active = true;

    const initialize = async () => {
      const { data, error } = await supabase.auth.getSession();

      if (!active) return;

      if (error) {
        setError(error.message);
        setLoading(false);
        return;
      }

      setSession(data.session);
      setLoading(false);
    };

    initialize();

    const { data: listener } = supabase.auth.onAuthStateChange(
      (_event, newSession) => {
        if (active) {
          setSession(newSession);
          setProfile(null);
          setError('');
        }
      }
    );

    return () => {
      active = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!session?.user) {
      setProfile(null);
      return;
    }

    let active = true;

    const loadProfile = async () => {
      setLoading(true);

      const { data, error } = await supabase
        .from('profiles')
        .select('id, full_name, role')
        .eq('id', session.user.id)
        .single();

      if (!active) return;

      if (error) {
        setError(error.message);
      } else {
        setProfile(data);
        setError('');
      }

      setLoading(false);
    };

    loadProfile();

    return () => {
      active = false;
    };
  }, [session]);

  if (loading) {
    return <div className="auth-screen">Loading ResQNet...</div>;
  }

  if (error) {
    return <div className="auth-screen">{error}</div>;
  }

  if (!session) {
    return <Auth />;
  }

  if (!profile) {
    return (
      <div className="auth-screen">
        Your account profile could not be loaded. Please contact the project
        administrator.
      </div>
    );
  }

  return children({ user: session.user, profile });
}
