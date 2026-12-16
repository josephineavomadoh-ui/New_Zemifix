'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  Check,
  CheckCircle2,
  Clock,
  Layers,
  Loader2,
  Lock,
  Mail,
  ShieldCheck,
  Sparkles,
  User,
  Wrench,
  XCircle,
} from 'lucide-react';
import { Logo } from '@/src/components/brand/Logo';

export function PublicRegistrationWizard() {
  const router = useRouter();
  const [step, setStep] = useState<1 | 2 | 3 | 4 | 5>(1);

  // Step 1: Account Info
  const [adminName, setAdminName] = useState('');
  const [adminEmail, setAdminEmail] = useState('');
  const [adminPhone, setAdminPhone] = useState('');

  // Step 2: OTP State
  const [otpCode, setOtpCode] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [otpSending, setOtpSending] = useState(false);
  const [otpVerifying, setOtpVerifying] = useState(false);
  const [proofToken, setProofToken] = useState<string | null>(null);

  // Step 3: Company Details
  const [companyName, setCompanyName] = useState('');
  const [tradingName, setTradingName] = useState('');
  const [country, setCountry] = useState('Ghana');
  const [address, setAddress] = useState('');

  // Step 4: Operating Mode
  const [operatingMode, setOperatingMode] = useState<'facility' | 'contractor' | 'combined'>('combined');

  // Step 5: Plan & Submission
  const [planCode, setPlanCode] = useState('starter-trial');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successResult, setSuccessResult] = useState<{
    slug: string;
    activationUrl: string;
  } | null>(null);

  // Send OTP
  const handleSendOtp = async () => {
    setError(null);
    setOtpSending(true);
    try {
      const res = await fetch('/api/public/register/send-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: adminEmail, name: adminName }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || 'Failed to send verification code');
      }

      setOtpSent(true);
    } catch (err: any) {
      setError(err.message || 'Error sending verification code');
    } finally {
      setOtpSending(false);
    }
  };

  // Verify OTP
  const handleVerifyOtp = async () => {
    setError(null);
    setOtpVerifying(true);
    try {
      const res = await fetch('/api/public/register/verify-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: adminEmail, otpCode }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || 'Verification failed');
      }

      setProofToken(data.proofToken);
      setStep(3);
    } catch (err: any) {
      setError(err.message || 'Invalid verification code');
    } finally {
      setOtpVerifying(false);
    }
  };

  // Submit Final Registration
  const handleSubmitRegistration = async () => {
    setError(null);
    setIsSubmitting(true);
    try {
      const res = await fetch('/api/public/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          adminName,
          adminEmail,
          proofToken,
          companyName,
          tradingName: tradingName || companyName,
          country,
          address,
          operatingMode,
          planCode,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || 'Registration failed');
      }

      setSuccessResult({
        slug: data.slug,
        activationUrl: data.activationUrl,
      });
    } catch (err: any) {
      setError(err.message || 'Registration failed');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] py-12 px-4 sm:px-6 lg:px-8 font-sans antialiased text-[#0F172A]">
      <div className="mx-auto max-w-3xl">
        {/* Header Branding */}
        <div className="text-center">
          <Link href="/" className="inline-block">
            <Logo className="h-10 w-auto text-[#0B1336] mx-auto" />
          </Link>
          <h1 className="mt-4 text-2xl font-extrabold text-[#0B1336]">
            Register Your Organization on ZemiFix CMMS
          </h1>
          <p className="mt-1 text-xs text-slate-500">
            Start your 14-day free trial with instant tenant database provisioning
          </p>
        </div>

        {/* Wizard Progress Bar */}
        <div className="mt-8 rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span className={step >= 1 ? 'text-[#FF5B00] font-bold' : ''}>1. Administrator</span>
            <span className={step >= 2 ? 'text-[#FF5B00] font-bold' : ''}>2. Email OTP</span>
            <span className={step >= 3 ? 'text-[#FF5B00] font-bold' : ''}>3. Company</span>
            <span className={step >= 4 ? 'text-[#FF5B00] font-bold' : ''}>4. Operating Mode</span>
            <span className={step >= 5 ? 'text-[#FF5B00] font-bold' : ''}>5. Confirm & Provision</span>
          </div>
          <div className="mt-2 h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
            <div
              className="h-full bg-[#FF5B00] transition-all duration-300"
              style={{ width: `${(step / 5) * 100}%` }}
            />
          </div>
        </div>

        {error && (
          <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 p-4 text-xs font-semibold text-rose-900 flex items-center gap-2">
            <XCircle className="h-4 w-4 text-rose-600 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Step Views */}
        <div className="mt-6 rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 shadow-sm">
          {successResult ? (
            <div className="py-8 text-center space-y-4">
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-emerald-100 text-emerald-600 mx-auto">
                <CheckCircle2 className="h-7 w-7" />
              </div>
              <h2 className="text-xl font-bold text-[#0B1336]">Registration & Provisioning Complete!</h2>
              <p className="text-xs text-slate-600 max-w-md mx-auto">
                Your organization <strong>{companyName}</strong> has been provisioned. We sent an account activation link to <strong>{adminEmail}</strong>.
              </p>
              <div className="pt-4 flex justify-center gap-3">
                <Link
                  href="/login"
                  className="inline-flex h-10 items-center justify-center rounded-xl bg-[#0B1336] px-6 text-xs font-bold text-white shadow-xs hover:bg-slate-800"
                >
                  Go to Sign In
                </Link>
              </div>
            </div>
          ) : (
            <>
              {/* Step 1: Administrator Information */}
              {step === 1 && (
                <div className="space-y-4">
                  <h3 className="text-base font-bold text-[#0B1336]">Step 1: Administrator Information</h3>
                  <p className="text-xs text-slate-500">
                    Provide the details of the primary Company Administrator who will manage the ZemiFix account.
                  </p>

                  <div className="space-y-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700">Full Name *</label>
                      <input
                        type="text"
                        value={adminName}
                        onChange={(e) => setAdminName(e.target.value)}
                        placeholder="e.g. Kwabena Mensah"
                        className="mt-1 h-9 w-full rounded-lg border border-slate-200 px-3 text-xs text-slate-900 focus:border-[#FF5B00] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700">Work Email Address *</label>
                      <input
                        type="email"
                        value={adminEmail}
                        onChange={(e) => setAdminEmail(e.target.value)}
                        placeholder="e.g. kwabena@demomining.com"
                        className="mt-1 h-9 w-full rounded-lg border border-slate-200 px-3 text-xs text-slate-900 focus:border-[#FF5B00] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700">Contact Number</label>
                      <input
                        type="tel"
                        value={adminPhone}
                        onChange={(e) => setAdminPhone(e.target.value)}
                        placeholder="e.g. +233 24 000 0000"
                        className="mt-1 h-9 w-full rounded-lg border border-slate-200 px-3 text-xs text-slate-900 focus:border-[#FF5B00] focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="pt-4 flex justify-end">
                    <button
                      type="button"
                      disabled={!adminName || !adminEmail || !adminEmail.includes('@')}
                      onClick={() => {
                        setStep(2);
                        handleSendOtp();
                      }}
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#FF5B00] px-5 text-xs font-bold text-white hover:bg-[#E65200] disabled:opacity-50 cursor-pointer"
                    >
                      Continue to Verification <ArrowRight className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              )}

              {/* Step 2: Email OTP Verification */}
              {step === 2 && (
                <div className="space-y-4">
                  <h3 className="text-base font-bold text-[#0B1336]">Step 2: Email Verification (OTP)</h3>
                  <p className="text-xs text-slate-500">
                    We sent a 6-digit verification code to <strong>{adminEmail}</strong>. Please enter the code below.
                  </p>

                  <div className="space-y-3 max-w-sm">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700">6-Digit Code *</label>
                      <input
                        type="text"
                        maxLength={6}
                        value={otpCode}
                        onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, ''))}
                        placeholder="123456"
                        className="mt-1 h-10 w-full rounded-lg border border-slate-200 px-3 font-mono text-base font-bold tracking-widest text-center text-slate-900 focus:border-[#FF5B00] focus:outline-none"
                      />
                    </div>

                    <button
                      type="button"
                      disabled={otpSending}
                      onClick={handleSendOtp}
                      className="text-xs text-[#FF5B00] hover:underline font-semibold"
                    >
                      {otpSending ? 'Resending Code...' : 'Resend Code'}
                    </button>
                  </div>

                  <div className="pt-4 flex justify-between">
                    <button
                      type="button"
                      onClick={() => setStep(1)}
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                    >
                      <ArrowLeft className="h-4 w-4" /> Back
                    </button>
                    <button
                      type="button"
                      disabled={otpCode.length !== 6 || otpVerifying}
                      onClick={handleVerifyOtp}
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#FF5B00] px-5 text-xs font-bold text-white hover:bg-[#E65200] disabled:opacity-50 cursor-pointer"
                    >
                      {otpVerifying ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Verify Code'} <ArrowRight className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              )}

              {/* Step 3: Company Details */}
              {step === 3 && (
                <div className="space-y-4">
                  <h3 className="text-base font-bold text-[#0B1336]">Step 3: Company Details</h3>
                  <p className="text-xs text-slate-500">
                    Enter the legal organization details for your ZemiFix CMMS tenant instance.
                  </p>

                  <div className="space-y-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700">Legal Company Name *</label>
                      <input
                        type="text"
                        value={companyName}
                        onChange={(e) => setCompanyName(e.target.value)}
                        placeholder="e.g. GoldFields Engineering Ltd."
                        className="mt-1 h-9 w-full rounded-lg border border-slate-200 px-3 text-xs text-slate-900 focus:border-[#FF5B00] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700">Trading Name</label>
                      <input
                        type="text"
                        value={tradingName}
                        onChange={(e) => setTradingName(e.target.value)}
                        placeholder="e.g. GoldFields Ghana"
                        className="mt-1 h-9 w-full rounded-lg border border-slate-200 px-3 text-xs text-slate-900 focus:border-[#FF5B00] focus:outline-none"
                      />
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700">Country *</label>
                        <select
                          value={country}
                          onChange={(e) => setCountry(e.target.value)}
                          className="mt-1 h-9 w-full rounded-lg border border-slate-200 px-2.5 text-xs text-slate-900 focus:border-[#FF5B00] focus:outline-none"
                        >
                          <option value="Ghana">Ghana</option>
                          <option value="Nigeria">Nigeria</option>
                          <option value="Kenya">Kenya</option>
                          <option value="South Africa">South Africa</option>
                          <option value="United Kingdom">United Kingdom</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700">Business Address</label>
                        <input
                          type="text"
                          value={address}
                          onChange={(e) => setAddress(e.target.value)}
                          placeholder="e.g. 14 Airport Residential, Accra"
                          className="mt-1 h-9 w-full rounded-lg border border-slate-200 px-3 text-xs text-slate-900 focus:border-[#FF5B00] focus:outline-none"
                        />
                      </div>
                    </div>
                  </div>

                  <div className="pt-4 flex justify-between">
                    <button
                      type="button"
                      onClick={() => setStep(2)}
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                    >
                      <ArrowLeft className="h-4 w-4" /> Back
                    </button>
                    <button
                      type="button"
                      disabled={!companyName}
                      onClick={() => setStep(4)}
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#FF5B00] px-5 text-xs font-bold text-white hover:bg-[#E65200] disabled:opacity-50 cursor-pointer"
                    >
                      Next: Operating Mode <ArrowRight className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              )}

              {/* Step 4: Operating Mode */}
              {step === 4 && (
                <div className="space-y-4">
                  <h3 className="text-base font-bold text-[#0B1336]">Step 4: Select Operating Mode</h3>
                  <p className="text-xs text-slate-500">
                    Choose how ZemiFix should tailor its work orders, procurement, and finance workflows for your company.
                  </p>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                    <button
                      type="button"
                      onClick={() => setOperatingMode('facility')}
                      className={`rounded-xl border p-4 text-left transition-all cursor-pointer ${
                        operatingMode === 'facility'
                          ? 'border-[#FF5B00] bg-orange-50/50 ring-2 ring-[#FF5B00]'
                          : 'border-slate-200 bg-white hover:bg-slate-50'
                      }`}
                    >
                      <Building2 className="h-6 w-6 text-[#0B1336]" />
                      <h4 className="mt-2 font-bold text-xs text-[#0B1336]">Facility Mode</h4>
                      <p className="mt-1 text-[11px] text-slate-600 leading-normal">
                        For internal asset management, preventive maintenance, and internal cost recharges.
                      </p>
                    </button>

                    <button
                      type="button"
                      onClick={() => setOperatingMode('contractor')}
                      className={`rounded-xl border p-4 text-left transition-all cursor-pointer ${
                        operatingMode === 'contractor'
                          ? 'border-[#FF5B00] bg-orange-50/50 ring-2 ring-[#FF5B00]'
                          : 'border-slate-200 bg-white hover:bg-slate-50'
                      }`}
                    >
                      <Wrench className="h-6 w-6 text-[#0B1336]" />
                      <h4 className="mt-2 font-bold text-xs text-[#0B1336]">Contractor Mode</h4>
                      <p className="mt-1 text-[11px] text-slate-600 leading-normal">
                        For external maintenance contractors managing client contracts, quotes, and billing.
                      </p>
                    </button>

                    <button
                      type="button"
                      onClick={() => setOperatingMode('combined')}
                      className={`rounded-xl border p-4 text-left transition-all cursor-pointer ${
                        operatingMode === 'combined'
                          ? 'border-[#FF5B00] bg-orange-50/50 ring-2 ring-[#FF5B00]'
                          : 'border-slate-200 bg-white hover:bg-slate-50'
                      }`}
                    >
                      <Layers className="h-6 w-6 text-[#0B1336]" />
                      <h4 className="mt-2 font-bold text-xs text-[#0B1336]">Combined Mode</h4>
                      <p className="mt-1 text-[11px] text-slate-600 leading-normal">
                        Unified internal facility management + commercial contracting with 4-realm finance filtering.
                      </p>
                    </button>
                  </div>

                  <div className="pt-4 flex justify-between">
                    <button
                      type="button"
                      onClick={() => setStep(3)}
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                    >
                      <ArrowLeft className="h-4 w-4" /> Back
                    </button>
                    <button
                      type="button"
                      onClick={() => setStep(5)}
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#FF5B00] px-5 text-xs font-bold text-white hover:bg-[#E65200] cursor-pointer"
                    >
                      Next: Confirm & Provision <ArrowRight className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              )}

              {/* Step 5: Confirmation & Submission */}
              {step === 5 && (
                <div className="space-y-4">
                  <h3 className="text-base font-bold text-[#0B1336]">Step 5: Confirm & Provision Tenant</h3>
                  <p className="text-xs text-slate-500">
                    Review your registration details before initiating automated tenant database provisioning.
                  </p>

                  <div className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-4 space-y-2 text-xs">
                    <div className="flex justify-between border-b border-slate-200/80 pb-2">
                      <span className="text-slate-500">Administrator Email:</span>
                      <span className="font-semibold text-slate-900">{adminEmail}</span>
                    </div>
                    <div className="flex justify-between border-b border-slate-200/80 pb-2">
                      <span className="text-slate-500">Administrator Name:</span>
                      <span className="font-semibold text-slate-900">{adminName}</span>
                    </div>
                    <div className="flex justify-between border-b border-slate-200/80 pb-2">
                      <span className="text-slate-500">Organization Name:</span>
                      <span className="font-semibold text-slate-900">{companyName}</span>
                    </div>
                    <div className="flex justify-between border-b border-slate-200/80 pb-2">
                      <span className="text-slate-500">Operating Mode:</span>
                      <span className="font-bold text-[#FF5B00] uppercase">{operatingMode} Mode</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Selected Plan:</span>
                      <span className="font-semibold text-slate-900">14-Day Free Starter Trial</span>
                    </div>
                  </div>

                  <div className="pt-4 flex justify-between">
                    <button
                      type="button"
                      onClick={() => setStep(4)}
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                    >
                      <ArrowLeft className="h-4 w-4" /> Back
                    </button>
                    <button
                      type="button"
                      disabled={isSubmitting}
                      onClick={handleSubmitRegistration}
                      className="inline-flex h-10 items-center gap-2 rounded-xl bg-[#FF5B00] px-6 text-xs font-bold text-white hover:bg-[#E65200] disabled:opacity-60 cursor-pointer shadow-md"
                    >
                      {isSubmitting ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin" /> Provisioning Database...
                        </>
                      ) : (
                        <>
                          <ShieldCheck className="h-4 w-4" /> Complete & Provision Tenant
                        </>
                      )}
                    </button>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
