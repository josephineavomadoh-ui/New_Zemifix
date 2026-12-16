'use client';

import React, { useState, useEffect, Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams, useRouter } from 'next/navigation';
import { CheckCircle2, KeyRound, Loader2, Lock, XCircle } from 'lucide-react';
import { Logo } from '@/src/components/brand/Logo';

function AccountActivationForm() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const tokenParam = searchParams.get('token') ?? '';

  const [token, setToken] = useState(tokenParam);
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    if (tokenParam) setToken(tokenParam);
  }, [tokenParam]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    if (password.length < 8) {
      setError('Password must be at least 8 characters long.');
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await fetch('/api/auth/activate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, password }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || 'Account activation failed');
      }

      setSuccess(true);
    } catch (err: any) {
      setError(err.message || 'Activation failed');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] py-16 px-4 font-sans text-[#0F172A]">
      <div className="mx-auto max-w-md rounded-2xl border border-slate-200 bg-white p-8 shadow-sm text-center">
        <Logo className="h-10 w-auto text-[#0B1336] mx-auto" />
        <h1 className="mt-4 text-xl font-bold text-[#0B1336]">
          Activate Your Company Admin Account
        </h1>
        <p className="mt-1 text-xs text-slate-500">
          Establish your administrator password to activate your ZemiFix CMMS account
        </p>

        {error && (
          <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-semibold text-rose-900 flex items-center gap-2 text-left">
            <XCircle className="h-4 w-4 text-rose-600 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {success ? (
          <div className="mt-6 space-y-4">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-emerald-100 text-emerald-600 mx-auto">
              <CheckCircle2 className="h-7 w-7" />
            </div>
            <h2 className="text-base font-bold text-[#0B1336]">Account Activated Successfully!</h2>
            <p className="text-xs text-slate-600">
              Your password has been set. You can now sign in to your company dashboard.
            </p>
            <Link
              href="/login"
              className="inline-flex h-10 w-full items-center justify-center rounded-xl bg-[#0B1336] text-xs font-bold text-white shadow-xs hover:bg-slate-800"
            >
              Sign In to ZemiFix
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-6 space-y-4 text-left">
            {!tokenParam && (
              <div>
                <label className="block text-xs font-semibold text-slate-700">Activation Token *</label>
                <input
                  type="text"
                  value={token}
                  onChange={(e) => setToken(e.target.value)}
                  placeholder="Paste activation token from email"
                  className="mt-1 h-9 w-full rounded-lg border border-slate-200 px-3 font-mono text-xs text-slate-900 focus:border-[#FF5B00] focus:outline-none"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-700">New Password *</label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimum 8 characters"
                className="mt-1 h-9 w-full rounded-lg border border-slate-200 px-3 text-xs text-slate-900 focus:border-[#FF5B00] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700">Confirm Password *</label>
              <input
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter new password"
                className="mt-1 h-9 w-full rounded-lg border border-slate-200 px-3 text-xs text-slate-900 focus:border-[#FF5B00] focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={isSubmitting || !token || !password || !confirmPassword}
              className="mt-2 flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-[#FF5B00] text-xs font-bold text-white hover:bg-[#E65200] disabled:opacity-50 cursor-pointer shadow-md"
            >
              {isSubmitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <KeyRound className="h-4 w-4" />}
              <span>Activate Account</span>
            </button>
          </form>
        )}
      </div>
    </div>
  );
}

export default function ActivatePage() {
  return (
    <Suspense fallback={null}>
      <AccountActivationForm />
    </Suspense>
  );
}
