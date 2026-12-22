import React, { useState } from 'react';
import { X, Loader2 } from 'lucide-react';
import { signInWithGoogle } from '../lib/firebase.ts';
import { apiFetch, setMemoryToken } from '../lib/api.ts';
import type { UserProfile } from '../types.ts';

interface AuthModalProps {
  open: boolean;
  initialMode?: 'login' | 'register';
  onClose: () => void;
  onAuthenticated: (user: UserProfile, adminExists: boolean) => void;
  onToast: (message: string, tone?: 'info' | 'success' | 'error') => void;
}

export function AuthModal({ open, initialMode = 'login', onClose, onAuthenticated, onToast }: AuthModalProps) {
  const [mode, setMode] = useState<'login' | 'register'>(initialMode);
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  if (!open) return null;

  const handleGoogleSignIn = async () => {
    setError('');
    setLoading(true);
    try {
      setMemoryToken(null);
      await signInWithGoogle();
      const me = await apiFetch<{ user: UserProfile; adminExists: boolean }>('/api/auth/me', {}, { requireAuthHeader: true });
      onAuthenticated(me.user, me.adminExists);
      onToast(`Signed in as ${me.user.fullName}`, 'success');
      onClose();
    } catch (err: any) {
      setError(err?.message || 'Google sign-in could not be completed.');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const endpoint = mode === 'login' ? '/api/auth/login' : '/api/auth/register';
      const body = mode === 'login' ? { email, password } : { fullName, phone, email, password };
      const res = await apiFetch<{ token: string; user: UserProfile }>(endpoint, {
        method: 'POST',
        body: JSON.stringify(body),
      });
      setMemoryToken(res.token);
      const me = await apiFetch<{ user: UserProfile; adminExists: boolean }>('/api/auth/me', {}, { requireAuthHeader: true });
      onAuthenticated(me.user, me.adminExists);
      onToast(mode === 'login' ? `Welcome back, ${me.user.fullName}` : 'Account created successfully', 'success');
      setPassword('');
      onClose();
    } catch (err: any) {
      setError(err?.message || 'Authentication failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-[2px]">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="auth-modal-title"
        className="w-full max-w-md rounded-xl border border-[#E4E7EC] dark:border-[#1F2937] bg-white dark:bg-[#111827] shadow-2xl overflow-hidden"
      >
        <div className="flex items-center justify-between px-6 pt-6 pb-4 border-b border-[#E4E7EC] dark:border-[#1F2937]">
          <div>
            <h2 id="auth-modal-title" className="text-xl font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
              {mode === 'login' ? 'Sign in to Kora Retail' : 'Create customer account'}
            </h2>
            <p className="mt-1 text-xs text-[#64748B] dark:text-[#94A3B8]">
              Sync your cart, wishlist, saved addresses, and orders
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close sign in dialog"
            className="p-2 rounded-lg text-[#64748B] hover:text-[#0F172A] hover:bg-[#F1F5F9] dark:text-[#94A3B8] dark:hover:text-[#F1F5F9] dark:hover:bg-[#1F2937] transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          {/* Segmented mode switcher */}
          <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-[#F1F5F9] dark:bg-[#0B0F17]">
            <button
              type="button"
              onClick={() => { setMode('login'); setError(''); }}
              className={`py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                mode === 'login'
                  ? 'bg-white dark:bg-[#1F2937] text-[#0F172A] dark:text-[#F1F5F9] shadow-sm'
                  : 'text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-[#F1F5F9]'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => { setMode('register'); setError(''); }}
              className={`py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                mode === 'register'
                  ? 'bg-white dark:bg-[#1F2937] text-[#0F172A] dark:text-[#F1F5F9] shadow-sm'
                  : 'text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-[#F1F5F9]'
              }`}
            >
              Create Account
            </button>
          </div>

          <button
            type="button"
            disabled={loading}
            onClick={handleGoogleSignIn}
            className="w-full py-2.5 px-4 rounded-lg border border-[#D0D5DD] dark:border-[#334155] bg-white dark:bg-[#1E293B] text-sm font-medium text-[#0F172A] dark:text-[#F1F5F9] hover:bg-[#F8FAFC] dark:hover:bg-[#273449] transition-colors flex items-center justify-center gap-2.5 disabled:opacity-60"
          >
            <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
              <path fill="#4285F4" d="M23.745 12.27c0-.79-.07-1.54-.19-2.27h-11.3v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z" />
              <path fill="#34A853" d="M12.255 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96h-3.98v3.09C3.515 21.3 7.565 24 12.255 24z" />
              <path fill="#FBBC05" d="M5.525 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62h-3.98a11.86 11.86 0 000 10.76l3.98-3.09z" />
              <path fill="#EA4335" d="M12.255 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C18.205 1.19 15.495 0 12.255 0c-4.69 0-8.74 2.7-10.71 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z" />
            </svg>
            Continue with Google
          </button>

          <div className="flex items-center gap-3 text-xs text-[#94A3B8]">
            <div className="h-px flex-1 bg-[#E4E7EC] dark:bg-[#1F2937]" />
            <span>or use email</span>
            <div className="h-px flex-1 bg-[#E4E7EC] dark:bg-[#1F2937]" />
          </div>

          {error && (
            <div className="rounded-lg border border-[#FCA5A5] dark:border-[#7F1D1D] bg-[#FEF2F2] dark:bg-[#450A0A]/40 px-3.5 py-2.5 text-xs text-[#B91C1C] dark:text-[#FCA5A5]">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-3.5">
            {mode === 'register' && (
              <>
                <div>
                  <label className="block text-xs font-medium text-[#334155] dark:text-[#CBD5E1] mb-1">Full name</label>
                  <input
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Aarav Verma"
                    className="w-full rounded-lg border border-[#D0D5DD] dark:border-[#334155] bg-white dark:bg-[#0B0F17] px-3.5 py-2 text-sm text-[#0F172A] dark:text-[#F1F5F9] focus:border-[#1D4ED8] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#334155] dark:text-[#CBD5E1] mb-1">Phone number</label>
                  <input
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+91 98765 43210"
                    className="w-full rounded-lg border border-[#D0D5DD] dark:border-[#334155] bg-white dark:bg-[#0B0F17] px-3.5 py-2 text-sm text-[#0F172A] dark:text-[#F1F5F9] focus:border-[#1D4ED8] focus:outline-none"
                  />
                </div>
              </>
            )}
            <div>
              <label className="block text-xs font-medium text-[#334155] dark:text-[#CBD5E1] mb-1">Email address</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full rounded-lg border border-[#D0D5DD] dark:border-[#334155] bg-white dark:bg-[#0B0F17] px-3.5 py-2 text-sm text-[#0F172A] dark:text-[#F1F5F9] focus:border-[#1D4ED8] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#334155] dark:text-[#CBD5E1] mb-1">Password</label>
              <input
                type="password"
                required
                minLength={mode === 'register' ? 6 : 1}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={mode === 'register' ? 'Minimum 6 characters' : 'Enter password'}
                className="w-full rounded-lg border border-[#D0D5DD] dark:border-[#334155] bg-white dark:bg-[#0B0F17] px-3.5 py-2 text-sm text-[#0F172A] dark:text-[#F1F5F9] focus:border-[#1D4ED8] focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 px-4 rounded-lg bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-sm font-medium transition-colors flex items-center justify-center gap-2 disabled:opacity-60"
            >
              {loading && <Loader2 className="w-4 h-4 animate-spin" />}
              {mode === 'login' ? 'Sign In' : 'Create Account'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
