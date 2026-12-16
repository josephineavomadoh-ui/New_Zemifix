'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Logo } from '@/src/components/brand/Logo';
import {
  Lock,
  Mail,
  ArrowRight,
  AlertCircle,
  CheckCircle2,
  ShieldCheck,
  KeyRound,
  ArrowLeft,
} from 'lucide-react';

export default function PlatformAdminLoginPage() {
  const router = useRouter();

  // Auth States: 'credentials' | 'mfa-required'
  const [authState, setAuthState] = useState<'credentials' | 'mfa-required'>('credentials');

  // Credentials form state
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  // Pre-auth CSRF state
  const [preAuthCsrfToken, setPreAuthCsrfToken] = useState<string>('');

  // OTP Verification state
  const [totpCode, setTotpCode] = useState('');
  const [enrollmentToken, setEnrollmentToken] = useState<string>('');

  // Notice & Error states
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Submitting states
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isVerifyingMfa, setIsVerifyingMfa] = useState(false);

  // Fetch pre-auth CSRF token
  const fetchPreAuthCsrf = async (): Promise<string | null> => {
    if (preAuthCsrfToken) return preAuthCsrfToken;
    try {
      const res = await fetch('/api/platform/auth/pre-auth-csrf', {
        method: 'GET',
        credentials: 'include',
      });
      if (res.ok) {
        const data = await res.json();
        if (data.preAuthCsrfToken) {
          setPreAuthCsrfToken(data.preAuthCsrfToken);
          return data.preAuthCsrfToken;
        }
      }
    } catch {
      // Ignored
    }
    return null;
  };

  useEffect(() => {
    fetchPreAuthCsrf();
  }, []);

  // Handle Credentials Submission
  const handleCredentialsSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);

    if (!password || password.trim().length === 0) {
      setError('Password is required.');
      return;
    }

    setIsSubmitting(true);

    try {
      let csrfToken = preAuthCsrfToken;
      if (!csrfToken) {
        csrfToken = (await fetchPreAuthCsrf()) || '';
      }

      const res = await fetch('/api/platform/auth/login', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'x-platform-csrf': csrfToken,
          'X-CSRF-Token': csrfToken,
        },
        body: JSON.stringify({
          email: email.trim().toLowerCase(),
          password,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        setError(data.error || 'Invalid credentials or failed authentication.');
        return;
      }

      if (data.status === 'MFA_REQUIRED' || data.requiresMfa) {
        if (data.enrollmentToken) {
          setEnrollmentToken(data.enrollmentToken);
        }
        setAuthState('mfa-required');
        setNotice(data.message || 'Enter the 6-digit verification code printed in your server terminal.');
        return;
      }

      if (data.success) {
        setNotice('Platform Super Administrator session authenticated.');
        setTimeout(() => {
          router.push('/platform-admin');
        }, 500);
      }
    } catch (err: any) {
      setError(err?.message || 'Network error during authentication.');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Handle Login OTP Verification submission
  const handleVerifyLoginOtpSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!totpCode || totpCode.trim().length !== 6) {
      setError('Please enter the complete 6-digit verification code.');
      return;
    }

    setError(null);
    setNotice(null);
    setIsVerifyingMfa(true);

    try {
      let csrfToken = preAuthCsrfToken;
      if (!csrfToken) {
        csrfToken = (await fetchPreAuthCsrf()) || '';
      }

      const res = await fetch('/api/platform/auth/verify-login-otp', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'x-platform-csrf': csrfToken,
          'X-CSRF-Token': csrfToken,
        },
        body: JSON.stringify({
          enrollmentToken,
          totpCode: totpCode.trim(),
        }),
      });

      const data = await res.json();

      if (!res.ok || !data.success) {
        setError(data.error || 'Invalid verification code.');
        return;
      }

      setNotice('Platform Super Administrator session authenticated. Redirecting...');
      setTimeout(() => {
        window.location.href = '/platform-admin';
      }, 300);
    } catch (err: any) {
      setError(err?.message || 'Failed to verify OTP code.');
    } finally {
      setIsVerifyingMfa(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] lg:grid lg:grid-cols-[1.05fr_0.95fr]">
      {/* Left Branding Side */}
      <aside className="relative hidden min-h-screen flex-col justify-between overflow-hidden bg-[#080E29] px-12 py-10 text-white lg:flex xl:px-16">
        <div className="pointer-events-none absolute -right-20 top-1/4 h-80 w-80 rounded-full border border-white/10" />
        <div className="pointer-events-none absolute -right-8 top-[34%] h-56 w-56 rounded-full border border-white/10" />
        <Logo variant="dark" width={180} height={70} />

        <div className="relative max-w-xl">
          <p className="mb-4 text-xs font-semibold uppercase tracking-[0.2em] text-[#FF7A32]">
            Control Plane Security
          </p>
          <h1 className="text-4xl font-semibold leading-tight tracking-tight xl:text-5xl">
            Platform Super Administrator Access
          </h1>
          <p className="mt-5 max-w-lg text-sm leading-7 text-slate-300">
            Isolated control-plane management, multi-tenant company governance, and commercial telemetry.
          </p>
          <div className="mt-8 grid max-w-lg grid-cols-2 gap-3">
            <div className="rounded-md border border-white/10 bg-white/[0.04] p-4">
              <ShieldCheck className="h-4 w-4 text-[#FF5B00]" />
              <p className="mt-3 text-xs font-semibold">6-Digit OTP Verification</p>
            </div>
            <div className="rounded-md border border-white/10 bg-white/[0.04] p-4">
              <KeyRound className="h-4 w-4 text-[#FF5B00]" />
              <p className="mt-3 text-xs font-semibold">Isolated Session Bounds</p>
            </div>
          </div>
        </div>

        <p className="text-[11px] text-slate-400">
          ZemiFix SaaS Platform Super Administration · Restricted Access
        </p>
      </aside>

      {/* Right Login Form Side */}
      <main className="flex min-h-screen items-center justify-center px-4 py-10 sm:px-6 lg:px-10">
        <div className="w-full max-w-md">
          <div className="mb-6 text-center">
            <div className="mb-4 flex justify-center lg:hidden">
              <Logo variant="light" width={180} height={70} />
            </div>
            <h2 className="text-2xl font-bold tracking-tight text-[#080E29]">
              {authState === 'credentials' ? 'Platform Control Sign In' : '6-Digit OTP Verification'}
            </h2>
            <p className="mx-auto mt-2 max-w-sm text-xs leading-relaxed text-slate-500">
              {authState === 'credentials'
                ? 'Restricted to authorized ZemiFix SaaS Platform Super Administrators.'
                : 'Enter the 6-digit verification code printed in your server terminal.'}
            </p>
          </div>

          <div className="rounded-lg border border-slate-200 bg-white px-6 py-7 shadow-lg shadow-slate-900/5 sm:px-9 sm:py-9">
            {error && (
              <div className="mb-5 flex items-start gap-3 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-xs text-rose-800 animate-in fade-in">
                <AlertCircle className="h-4 w-4 shrink-0 text-rose-600 mt-0.5" />
                <div>
                  <p className="font-semibold">Authentication Notice</p>
                  <p className="mt-0.5 text-rose-700">{error}</p>
                </div>
              </div>
            )}

            {notice && (
              <div className="mb-5 flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-xs text-emerald-800 animate-in fade-in">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 mt-0.5" />
                <div>
                  <p className="font-semibold">Security Update</p>
                  <p className="mt-0.5 text-emerald-700">{notice}</p>
                </div>
              </div>
            )}

            {/* STATE 1: CREDENTIALS FORM */}
            {authState === 'credentials' && (
              <form className="space-y-5" onSubmit={handleCredentialsSubmit}>
                <div>
                  <label htmlFor="platform-email" className="block text-xs font-semibold text-slate-700">
                    Platform Admin Email
                  </label>
                  <div className="mt-1 relative rounded-lg shadow-2xs">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                      <Mail className="h-4 w-4" />
                    </div>
                    <input
                      id="platform-email"
                      name="email"
                      type="email"
                      autoComplete="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="admin@zemifix.local"
                      className="block w-full pl-9 pr-3 py-2 text-xs border border-slate-300 rounded-lg text-slate-900 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#FF5B00] focus:border-[#FF5B00]"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="platform-password" className="block text-xs font-semibold text-slate-700">
                    Platform Super Admin Password
                  </label>
                  <div className="mt-1 relative rounded-lg shadow-2xs">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                      <Lock className="h-4 w-4" />
                    </div>
                    <input
                      id="platform-password"
                      name="password"
                      type="password"
                      autoComplete="current-password"
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="block w-full pl-9 pr-3 py-2 text-xs border border-slate-300 rounded-lg text-slate-900 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#FF5B00] focus:border-[#FF5B00]"
                    />
                  </div>
                </div>

                <div>
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="w-full flex justify-center items-center gap-2 py-2.5 px-4 border border-transparent rounded-lg shadow-sm text-xs font-bold text-white bg-[#0B1336] hover:bg-[#16204E] focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-[#0B1336] disabled:opacity-50 transition-colors cursor-pointer"
                  >
                    {isSubmitting ? (
                      <span>Validating Credentials...</span>
                    ) : (
                      <>
                        <span>Sign In to Platform Control</span>
                        <ArrowRight className="h-4 w-4 text-[#FF5B00]" />
                      </>
                    )}
                  </button>
                </div>
              </form>
            )}

            {/* STATE 2: 6-DIGIT OTP VERIFICATION */}
            {authState === 'mfa-required' && (
              <form className="space-y-5" onSubmit={handleVerifyLoginOtpSubmit}>
                <div>
                  <label htmlFor="totp-code" className="block text-center text-xs font-semibold text-slate-700 mb-2">
                    Enter 6-Digit Verification Code
                  </label>
                  <input
                    id="totp-code"
                    type="text"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    maxLength={6}
                    required
                    value={totpCode}
                    onChange={(e) => setTotpCode(e.target.value.replace(/\D/g, ''))}
                    placeholder="123456"
                    className="block w-full text-center tracking-[0.4em] py-2.5 text-lg font-bold border border-slate-300 rounded-lg text-slate-900 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#FF5B00] focus:border-[#FF5B00]"
                  />
                </div>

                <div className="space-y-2">
                  <button
                    type="submit"
                    disabled={isVerifyingMfa || totpCode.trim().length !== 6}
                    className="w-full flex justify-center items-center gap-2 py-2.5 px-4 border border-transparent rounded-lg shadow-sm text-xs font-bold text-white bg-[#0B1336] hover:bg-[#16204E] focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-[#0B1336] disabled:opacity-50 transition-colors cursor-pointer"
                  >
                    {isVerifyingMfa ? (
                      <span>Verifying Code...</span>
                    ) : (
                      <>
                        <KeyRound className="h-4 w-4 text-[#FF5B00]" />
                        <span>Verify & Complete Sign In</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setAuthState('credentials');
                      setError(null);
                      setNotice(null);
                    }}
                    className="w-full flex items-center justify-center gap-1.5 py-2 text-xs font-semibold text-slate-500 hover:text-slate-800 transition-colors cursor-pointer"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" />
                    <span>Back to Credentials</span>
                  </button>
                </div>
              </form>
            )}

            <div className="mt-6 pt-4 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500">
              <span className="flex items-center gap-1">
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
                <span>Control Plane OTP Verification</span>
              </span>
              <span>Isolated Platform Session</span>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
