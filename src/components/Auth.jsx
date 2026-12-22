
import React, { useState } from 'react';
import { supabase } from '../supabase';
import {
  ShieldCheck,
  Mail,
  Lock,
  User,
  ArrowRight,
  Users
} from 'lucide-react';

export default function Auth() {
  const [mode, setMode] = useState('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [selectedRole, setSelectedRole] = useState('requester');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setMessage('');

    try {
      if (!supabase) {
        throw new Error('Supabase is not configured.');
      }

      if (mode === 'register') {
        const { error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            data: {
              full_name: name,
              role: selectedRole
            }
          }
        });

        if (error) throw error;

        setMessage(
          'Registration successful! Check your email if confirmation is enabled.'
        );
      } else {
        const { error } = await supabase.auth.signInWithPassword({
          email,
          password
        });

        if (error) throw error;
      }
    } catch (error) {
      setMessage(error.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-screen">
      <div className="auth-card">
        <div className="auth-logo">
          <ShieldCheck size={32} />
        </div>

        <h1>ResQNet</h1>
        <p>Community Emergency Response Network</p>

        <h2>
          {mode === 'login' ? 'Welcome back' : 'Create your account'}
        </h2>

        <form onSubmit={handleSubmit}>
          {mode === 'register' && (
            <>
              <label>
                Full name
                <div className="auth-input">
                  <User size={18} />
                  <input
                    value={name}
                    onChange={e => setName(e.target.value)}
                    placeholder="Your name"
                    required
                  />
                </div>
              </label>

              <label>
                Register as
                <div className="auth-input">
                  <Users size={18} />
                  <select
                    value={selectedRole}
                    onChange={e => setSelectedRole(e.target.value)}
                    required
                  >
                    <option value="requester">Requester</option>
                    <option value="volunteer">Volunteer</option>
                  </select>
                </div>
              </label>
            </>
          )}

          <label>
            Email address
            <div className="auth-input">
              <Mail size={18} />
              <input
                type="email"
                value={email}
                onChange={e => setEmail(e.target.value)}
                placeholder="you@example.com"
                required
              />
            </div>
          </label>

          <label>
            Password
            <div className="auth-input">
              <Lock size={18} />
              <input
                type="password"
                value={password}
                onChange={e => setPassword(e.target.value)}
                placeholder="At least 8 characters"
                minLength={8}
                required
              />
            </div>
          </label>

          <button className="btn primary full" disabled={loading}>
            {loading
              ? 'Please wait...'
              : mode === 'login'
                ? 'Sign in'
                : 'Create account'}
            <ArrowRight size={17} />
          </button>
        </form>

        {message && <p role="status">{message}</p>}

        <button
          className="auth-switch"
          onClick={() => {
            setMode(mode === 'login' ? 'register' : 'login');
            setMessage('');
          }}
        >
          {mode === 'login'
            ? "Don't have an account? Register"
            : 'Already registered? Sign in'}
        </button>
      </div>
    </div>
  );
}
