import React, { useState } from 'react';
import { Lock, Shield, X } from 'lucide-react';
import type { AuthStatus } from '../types/surveillance';

interface AuthModalProps {
  open: boolean;
  authStatus: AuthStatus;
  onClose: () => void;
  onAuthenticated: (token: string, status: AuthStatus) => void;
}

export const AuthModal: React.FC<AuthModalProps> = ({ open, authStatus, onClose, onAuthenticated }) => {
  const isFirstRunClaim = !authStatus.claimed && !authStatus.envOverrideActive;
  const [username, setUsername] = useState('admin');
  const [displayName, setDisplayName] = useState('Lead Research Operator');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const endpoint = isFirstRunClaim ? '/api/auth/claim' : '/api/auth/login';
      const payload = isFirstRunClaim
        ? { username, displayName, password }
        : { username, password };

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Authentication failed.');
        return;
      }
      onAuthenticated(data.token, {
        claimed: true,
        envOverrideActive: authStatus.envOverrideActive,
        authenticated: true,
        user: data.user,
      });
      setPassword('');
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Network error during authentication.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-lg bg-[#0E1525] border border-slate-700 p-6">
        <div className="flex items-start justify-between gap-4 mb-4">
          <div className="flex items-center gap-2.5">
            {isFirstRunClaim ? (
              <Shield className="w-5 h-5 text-cyan-400 shrink-0" />
            ) : (
              <Lock className="w-5 h-5 text-cyan-400 shrink-0" />
            )}
            <div>
              <h2 className="font-display text-lg font-bold text-white">
                {isFirstRunClaim ? 'Claim Workspace Operator Access' : 'Operator Authentication'}
              </h2>
              <p className="text-xs text-slate-400">
                {isFirstRunClaim
                  ? 'First-run setup: register scrypt-hashed admin credentials to unlock SQLite persistence.'
                  : 'Sign in to save zones, cameras, evidence snapshots, and incident records.'}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-white p-1 cursor-pointer"
            aria-label="Close modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1">Username</label>
            <input
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              required
              minLength={3}
              maxLength={32}
              className="w-full px-3 py-2 text-sm bg-[#070B14] border border-slate-700 rounded-md text-white focus:outline-none focus:border-cyan-400"
            />
          </div>

          {isFirstRunClaim && (
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">Operator Display Name</label>
              <input
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                required
                maxLength={64}
                className="w-full px-3 py-2 text-sm bg-[#070B14] border border-slate-700 rounded-md text-white focus:outline-none focus:border-cyan-400"
              />
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1">
              {isFirstRunClaim ? 'Create Password (min 8 chars)' : 'Password'}
            </label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              minLength={isFirstRunClaim ? 8 : 1}
              placeholder="••••••••"
              className="w-full px-3 py-2 text-sm bg-[#070B14] border border-slate-700 rounded-md text-white focus:outline-none focus:border-cyan-400"
            />
          </div>

          {error && (
            <div className="p-2.5 text-xs text-rose-300 bg-rose-950/50 border border-rose-800 rounded">
              {error}
            </div>
          )}

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium text-slate-300 hover:text-white cursor-pointer"
            >
              Continue Read-Only
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 text-xs font-semibold bg-cyan-400 hover:bg-cyan-300 text-slate-950 rounded-md disabled:opacity-50 cursor-pointer"
            >
              {submitting ? 'Verifying...' : isFirstRunClaim ? 'Register & Sign In' : 'Sign In'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
