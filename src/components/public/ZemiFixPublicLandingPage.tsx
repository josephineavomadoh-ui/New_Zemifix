'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  Building2,
  Check,
  CheckCircle2,
  ChevronRight,
  Clock,
  CreditCard,
  Eye,
  Factory,
  FileCheck2,
  FileSpreadsheet,
  FileText,
  GraduationCap,
  Heart,
  HelpCircle,
  Hotel,
  Layers,
  LayoutDashboard,
  Lock,
  Menu,
  Phone,
  Receipt,
  Scale,
  Settings,
  Shield,
  ShieldCheck,
  Sparkles,
  Users,
  Wrench,
  X,
  Zap,
} from 'lucide-react';
import { Logo } from '@/src/components/brand/Logo';
import { MiniDashboard } from '@/src/components/public/MiniDashboard';

const industries = [
  {
    icon: Factory,
    title: 'Manufacturing',
    description: 'Maximize equipment uptime and enforce planned maintenance across production lines and plant assets.',
    color: '#3B82F6',
    bg: '#EFF6FF',
  },
  {
    icon: Hotel,
    title: 'Hospitality',
    description: 'Maintain guest experience standards with proactive maintenance of rooms, facilities, and equipment.',
    color: '#8B5CF6',
    bg: '#F5F3FF',
  },
  {
    icon: Heart,
    title: 'Healthcare',
    description: 'Ensure compliance and operational continuity for medical equipment and facility infrastructure.',
    color: '#EF4444',
    bg: '#FEF2F2',
  },
  {
    icon: Building2,
    title: 'Commercial Properties',
    description: 'Manage multi-tenant buildings, common areas, and building systems with structured maintenance workflows.',
    color: '#FF5B00',
    bg: '#FFF7ED',
  },
  {
    icon: Zap,
    title: 'Industrial Facilities',
    description: 'Handle high-volume maintenance operations for warehouses, logistics centres, and industrial sites.',
    color: '#F59E0B',
    bg: '#FFFBEB',
  },
  {
    icon: GraduationCap,
    title: 'Institutional Facilities',
    description: 'Support schools, universities, and government facilities with structured asset and maintenance management.',
    color: '#22C55E',
    bg: '#F0FDF4',
  },
];

const pillars = [
  {
    icon: Eye,
    title: 'Full Visibility',
    description: 'See every asset, work order, and maintenance activity across all your facilities in real time.',
  },
  {
    icon: Shield,
    title: 'Clear Accountability',
    description: 'Every task is assigned, tracked, and closed with a clear record of who did what and when.',
  },
  {
    icon: Zap,
    title: 'Maintenance Efficiency',
    description: 'Reduce reactive maintenance through structured preventive schedules and intelligent work order management.',
  },
  {
    icon: Settings,
    title: 'Operational Control',
    description: 'Customise workflows, approval chains, and reporting to match how your operations actually run.',
  },
];

export function ZemiFixPublicLandingPage() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [selectedMode, setSelectedMode] = useState<'facility' | 'contractor' | 'combined'>('combined');

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A] font-sans antialiased selection:bg-[#FF5B00] selection:text-white">
      {/* Public Header Navigation */}
      <header className="sticky top-0 z-50 border-b border-slate-200/80 bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3.5 sm:px-6 lg:px-8">
          <Link href="/" className="flex items-center gap-2">
            <Logo className="h-8 w-auto text-[#0B1336]" />
            <span className="font-mono text-[10px] font-bold tracking-wider text-[#FF5B00] uppercase bg-orange-50 px-2 py-0.5 rounded border border-orange-200">
              Enterprise CMMS
            </span>
          </Link>

          {/* Desktop Navigation Links */}
          <nav className="hidden md:flex items-center gap-8 text-xs font-semibold text-slate-700">
            <a href="#features" className="hover:text-[#FF5B00] transition">
              Features
            </a>
            <a href="#operating-modes" className="hover:text-[#FF5B00] transition">
              Operating Modes
            </a>
            <a href="#platform" className="hover:text-[#FF5B00] transition">
              Platform
            </a>
            <a href="#industries" className="hover:text-[#FF5B00] transition">
              Industries
            </a>
            <a href="#pricing" className="hover:text-[#FF5B00] transition">
              Pricing & Plans
            </a>
            <a href="#about" className="hover:text-[#FF5B00] transition">
              About ZemiFix
            </a>
          </nav>

          {/* Action Buttons */}
          <div className="hidden md:flex items-center gap-3">
            <Link
              href="/login"
              className="inline-flex h-9 items-center justify-center rounded-lg border border-slate-200 bg-white px-4 text-xs font-semibold text-[#0B1336] shadow-xs hover:bg-slate-50 transition"
            >
              Sign In
            </Link>
            <Link
              href="/register"
              className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg bg-[#FF5B00] px-4 text-xs font-bold text-white shadow-md hover:bg-[#E65200] transition"
            >
              Start Free Trial <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {/* Mobile Menu Button */}
          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            className="md:hidden rounded-lg p-2 text-slate-600 hover:bg-slate-100"
          >
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>

        {/* Mobile Dropdown */}
        {mobileMenuOpen && (
          <div className="border-b border-slate-200 bg-white px-4 py-4 space-y-3 md:hidden">
            <a
              href="#features"
              onClick={() => setMobileMenuOpen(false)}
              className="block text-xs font-semibold text-slate-800"
            >
              Features
            </a>
            <a
              href="#operating-modes"
              onClick={() => setMobileMenuOpen(false)}
              className="block text-xs font-semibold text-slate-800"
            >
              Operating Modes
            </a>
            <a
              href="#platform"
              onClick={() => setMobileMenuOpen(false)}
              className="block text-xs font-semibold text-slate-800"
            >
              Platform
            </a>
            <a
              href="#industries"
              onClick={() => setMobileMenuOpen(false)}
              className="block text-xs font-semibold text-slate-800"
            >
              Industries
            </a>
            <a
              href="#pricing"
              onClick={() => setMobileMenuOpen(false)}
              className="block text-xs font-semibold text-slate-800"
            >
              Pricing & Plans
            </a>
            <div className="pt-2 flex flex-col gap-2">
              <Link
                href="/login"
                className="flex h-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-xs font-semibold text-[#0B1336]"
              >
                Sign In
              </Link>
              <Link
                href="/register"
                className="flex h-9 items-center justify-center gap-1.5 rounded-lg bg-[#FF5B00] text-xs font-bold text-white"
              >
                Start Free Trial <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>
        )}
      </header>

      {/* Hero Section */}
      <section className="relative overflow-hidden bg-[#0B1336] py-20 text-white sm:py-28">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(255,91,0,0.15),transparent_50%)]" />
        <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 text-center">
          <div className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3.5 py-1 text-xs font-semibold text-slate-200">
            <Sparkles className="h-3.5 w-3.5 text-[#FF5B00]" />
            <span>Built for Facility Owners & Maintenance Contractors</span>
          </div>

          <h1 className="mt-6 text-3xl font-extrabold tracking-tight text-white sm:text-5xl lg:text-6xl max-w-4xl mx-auto leading-tight sm:leading-tight">
            Enterprise Maintenance & Commercial Operations in One Unified Platform
          </h1>

          <p className="mt-5 max-w-2xl mx-auto text-sm sm:text-base text-slate-300 leading-relaxed">
            ZemiFix CMMS seamlessly connects asset maintenance, preventive schedules, 3-way match procurement, Ghana statutory tax calculations, and customer commercial contracting with automated multi-tenant database security.
          </p>

          <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
            <Link
              href="/register"
              className="inline-flex h-11 items-center gap-2 rounded-xl bg-[#FF5B00] px-6 text-sm font-bold text-white shadow-lg hover:bg-[#E65200] transition transform hover:-translate-y-0.5"
            >
              Start 14-Day Free Trial <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href="/login"
              className="inline-flex h-11 items-center gap-2 rounded-xl border border-white/20 bg-white/10 px-6 text-sm font-semibold text-white shadow-xs hover:bg-white/20 transition"
            >
              Sign In to Your Workspace
            </Link>
          </div>

          {/* Highlights Pill */}
          <div className="mt-12 flex flex-wrap items-center justify-center gap-6 text-xs text-slate-400">
            <span className="flex items-center gap-1.5">
              <CheckCircle2 className="h-4 w-4 text-[#FF5B00]" /> No Credit Card Required
            </span>
            <span className="flex items-center gap-1.5">
              <CheckCircle2 className="h-4 w-4 text-[#FF5B00]" /> Instant Database Provisioning
            </span>
            <span className="flex items-center gap-1.5">
              <CheckCircle2 className="h-4 w-4 text-[#FF5B00]" /> Ghana Statutory Tax Compliant
            </span>
          </div>
        </div>
      </section>

      {/* Dashboard Preview Section with SVG Illustration */}
      <section id="platform" className="bg-[#F1F5F9] py-20 lg:py-28 border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-12">
            <h2 className="text-3xl sm:text-4xl font-extrabold text-[#0B1336] tracking-tight">
              Everything you need, in one intelligent platform
            </h2>
            <p className="mt-4 text-sm sm:text-base text-slate-600 max-w-2xl mx-auto">
              A unified view of your assets, work orders, and maintenance schedules — designed for facility managers and contractors who need clarity and control.
            </p>
          </div>

          <div className="relative">
            <div
              className="absolute -inset-2 rounded-2xl opacity-20 blur-2xl"
              style={{ background: 'linear-gradient(135deg, #0B1336 0%, #FF5B00 100%)' }}
            />
            <div className="relative bg-white rounded-2xl overflow-hidden shadow-2xl ring-1 ring-slate-200">
              <MiniDashboard />
            </div>
          </div>
        </div>
      </section>

      {/* Operating Modes Interactive Showcase */}
      <section id="operating-modes" className="py-20 bg-white border-b border-slate-200">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-3xl mx-auto">
            <h2 className="text-xs font-bold uppercase tracking-wider text-[#FF5B00]">
              Flexible Configuration
            </h2>
            <p className="mt-2 text-2xl font-bold tracking-tight text-[#0B1336] sm:text-3xl">
              Choose the Operating Configuration That Fits Your Business
            </p>
            <p className="mt-3 text-xs sm:text-sm text-slate-600">
              Configure your workspace as an internal facility manager, external contractor, or combined hybrid enterprise.
            </p>
          </div>

          <div className="mt-10 flex justify-center">
            <div className="inline-flex rounded-xl border border-slate-200 bg-[#F8FAFC] p-1.5 gap-1">
              <button
                type="button"
                onClick={() => setSelectedMode('facility')}
                className={`rounded-lg px-4 py-2 text-xs font-bold transition-all cursor-pointer ${
                  selectedMode === 'facility'
                    ? 'bg-[#0B1336] text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Facility Mode
              </button>
              <button
                type="button"
                onClick={() => setSelectedMode('contractor')}
                className={`rounded-lg px-4 py-2 text-xs font-bold transition-all cursor-pointer ${
                  selectedMode === 'contractor'
                    ? 'bg-[#0B1336] text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Contractor Mode
              </button>
              <button
                type="button"
                onClick={() => setSelectedMode('combined')}
                className={`rounded-lg px-4 py-2 text-xs font-bold transition-all cursor-pointer ${
                  selectedMode === 'combined'
                    ? 'bg-[#0B1336] text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Combined Mode
              </button>
            </div>
          </div>

          <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-3">
            <div
              className={`rounded-2xl border p-6 transition-all ${
                selectedMode === 'facility'
                  ? 'border-[#FF5B00] bg-orange-50/40 ring-1 ring-[#FF5B00]'
                  : 'border-slate-200 bg-white'
              }`}
            >
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#0B1336] text-white">
                <Building2 className="h-5 w-5" />
              </div>
              <h3 className="mt-4 text-base font-bold text-[#0B1336]">Facility Mode</h3>
              <p className="mt-1 text-xs text-slate-600 leading-relaxed">
                Optimized for companies managing internal assets, factory floors, commercial real estate, and in-house maintenance teams.
              </p>
              <ul className="mt-4 space-y-2 text-xs text-slate-700">
                <li className="flex items-center gap-2">
                  <Check className="h-3.5 w-3.5 text-emerald-600" /> Internal asset taxonomy & meters
                </li>
                <li className="flex items-center gap-2">
                  <Check className="h-3.5 w-3.5 text-emerald-600" /> Preventive maintenance schedules
                </li>
                <li className="flex items-center gap-2">
                  <Check className="h-3.5 w-3.5 text-emerald-600" /> Inter-departmental cost recharges
                </li>
              </ul>
            </div>

            <div
              className={`rounded-2xl border p-6 transition-all ${
                selectedMode === 'contractor'
                  ? 'border-[#FF5B00] bg-orange-50/40 ring-1 ring-[#FF5B00]'
                  : 'border-slate-200 bg-white'
              }`}
            >
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#0B1336] text-white">
                <Wrench className="h-5 w-5" />
              </div>
              <h3 className="mt-4 text-base font-bold text-[#0B1336]">Contractor Mode</h3>
              <p className="mt-1 text-xs text-slate-600 leading-relaxed">
                Designed for engineering contractors delivering services to external clients with SLA contracts, quotes, and billing.
              </p>
              <ul className="mt-4 space-y-2 text-xs text-slate-700">
                <li className="flex items-center gap-2">
                  <Check className="h-3.5 w-3.5 text-emerald-600" /> Customer & site grant management
                </li>
                <li className="flex items-center gap-2">
                  <Check className="h-3.5 w-3.5 text-emerald-600" /> Statutory customer quotations & BOQs
                </li>
                <li className="flex items-center gap-2">
                  <Check className="h-3.5 w-3.5 text-emerald-600" /> Customer invoices & client portal
                </li>
              </ul>
            </div>

            <div
              className={`rounded-2xl border p-6 transition-all ${
                selectedMode === 'combined'
                  ? 'border-[#FF5B00] bg-orange-50/40 ring-1 ring-[#FF5B00]'
                  : 'border-slate-200 bg-white'
              }`}
            >
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#0B1336] text-white">
                <Layers className="h-5 w-5" />
              </div>
              <h3 className="mt-4 text-base font-bold text-[#0B1336]">Combined Mode</h3>
              <p className="mt-1 text-xs text-slate-600 leading-relaxed">
                Combines internal facility management and external customer contracting with 4-realm operational financial filtering.
              </p>
              <ul className="mt-4 space-y-2 text-xs text-slate-700">
                <li className="flex items-center gap-2">
                  <Check className="h-3.5 w-3.5 text-emerald-600" /> Full Facility + Contractor features
                </li>
                <li className="flex items-center gap-2">
                  <Check className="h-3.5 w-3.5 text-emerald-600" /> 4-Realm Financial Realm Selector
                </li>
                <li className="flex items-center gap-2">
                  <Check className="h-3.5 w-3.5 text-emerald-600" /> Complete operational flexibility
                </li>
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* Feature Showcase Grid */}
      <section id="features" className="py-20 bg-[#F8FAFC]">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-3xl mx-auto">
            <h2 className="text-xs font-bold uppercase tracking-wider text-[#FF5B00]">
              Built for Performance
            </h2>
            <p className="mt-2 text-2xl font-bold tracking-tight text-[#0B1336] sm:text-3xl">
              End-to-End Enterprise Maintenance Capabilities
            </p>
          </div>

          <div className="mt-12 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-50 text-blue-900">
                <LayoutDashboard className="h-5 w-5" />
              </div>
              <h4 className="mt-3 text-sm font-bold text-[#0B1336]">Planner Dispatch Suite</h4>
              <p className="mt-1 text-xs text-slate-600 leading-relaxed">
                Triage work requests, manage backlog, assign dispatch teams, track SLA countdown timers, and manage job calendars.
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-orange-50 text-[#FF5B00]">
                <Wrench className="h-5 w-5" />
              </div>
              <h4 className="mt-3 text-sm font-bold text-[#0B1336]">Technician PWA Mobile App</h4>
              <p className="mt-1 text-xs text-slate-600 leading-relaxed">
                Execute work orders offline with IndexedDB caching, log parts used, capture work photos, and record meter readings.
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700">
                <Receipt className="h-5 w-5" />
              </div>
              <h4 className="mt-3 text-sm font-bold text-[#0B1336]">3-Way Match Procurement</h4>
              <p className="mt-1 text-xs text-slate-600 leading-relaxed">
                Requisitions, RFQs, Purchase Orders, Goods Received Notes (GRN), supplier returns, and 3-way invoice matching.
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-purple-50 text-purple-700">
                <Scale className="h-5 w-5" />
              </div>
              <h4 className="mt-3 text-sm font-bold text-[#0B1336]">Ghana Statutory Tax Engine</h4>
              <p className="mt-1 text-xs text-slate-600 leading-relaxed">
                Automated Ghana tax calculations (VAT 15%, NHIL 2.5%, GETFund 2.5%) for compliant commercial invoicing.
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-50 text-indigo-700">
                <ShieldCheck className="h-5 w-5" />
              </div>
              <h4 className="mt-3 text-sm font-bold text-[#0B1336]">Dual-Control Maker-Checker</h4>
              <p className="mt-1 text-xs text-slate-600 leading-relaxed">
                Enforces financial approval limits and prevents makers from approving their own invoices, expenses, or POs.
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-rose-50 text-rose-700">
                <Lock className="h-5 w-5" />
              </div>
              <h4 className="mt-3 text-sm font-bold text-[#0B1336]">Multi-Tenant RLS Security</h4>
              <p className="mt-1 text-xs text-slate-600 leading-relaxed">
                PostgreSQL Row Level Security (RLS) with signed security context ensures strict tenant database isolation.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Industries Served Section */}
      <section id="industries" className="py-20 bg-white border-t border-slate-200">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-3xl mx-auto">
            <h2 className="text-xs font-bold uppercase tracking-wider text-[#FF5B00]">
              Trusted Across Every Sector
            </h2>
            <p className="mt-2 text-2xl font-bold tracking-tight text-[#0B1336] sm:text-3xl">
              Trusted Across Every Sector
            </p>
            <p className="mt-3 text-xs sm:text-sm text-slate-600">
              ZemiFix adapts to the operational realities of different industries without compromising depth or control.
            </p>
          </div>

          <div className="mt-12 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {industries.map((ind) => {
              const Icon = ind.icon;
              return (
                <div
                  key={ind.title}
                  className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs hover:border-[#FF5B00]/40 hover:shadow-md transition"
                >
                  <div
                    className="inline-flex items-center justify-center w-12 h-12 rounded-xl mb-4"
                    style={{ background: ind.bg }}
                  >
                    <Icon className="h-6 w-6" style={{ color: ind.color }} />
                  </div>
                  <h3 className="text-base font-bold text-[#0B1336] mb-2">{ind.title}</h3>
                  <p className="text-xs text-slate-600 leading-relaxed">{ind.description}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Why ZemiFix Section */}
      <section className="py-20 bg-[#0B1336] text-white">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-3xl mx-auto">
            <h2 className="text-xs font-bold uppercase tracking-wider text-[#FF5B00]">
              Why Teams Choose ZemiFix
            </h2>
            <p className="mt-2 text-2xl font-bold tracking-tight text-white sm:text-3xl">
              Built for the People Who Keep Operations Running
            </p>
            <p className="mt-3 text-xs sm:text-sm text-slate-300">
              Not just for management dashboards — designed for daily operational execution.
            </p>
          </div>

          <div className="mt-12 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {pillars.map((pillar) => {
              const Icon = pillar.icon;
              return (
                <div key={pillar.title} className="rounded-xl border border-white/10 bg-white/5 p-6 backdrop-blur-sm">
                  <div className="inline-flex items-center justify-center w-12 h-12 rounded-xl bg-[#FF5B00] mb-4 text-white">
                    <Icon className="h-6 w-6" />
                  </div>
                  <h3 className="text-base font-bold text-white mb-2">{pillar.title}</h3>
                  <p className="text-xs text-slate-300 leading-relaxed">{pillar.description}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Pricing & Subscription Matrix */}
      <section id="pricing" className="py-20 bg-white border-t border-slate-200">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-3xl mx-auto">
            <h2 className="text-xs font-bold uppercase tracking-wider text-[#FF5B00]">
              Transparent Pricing
            </h2>
            <p className="mt-2 text-2xl font-bold tracking-tight text-[#0B1336] sm:text-3xl">
              Simple, Predictable Subscription Plans
            </p>
            <p className="mt-3 text-xs sm:text-sm text-slate-600">
              Start with a 14-day free trial. Upgrade as your team and maintenance operations expand.
            </p>
          </div>

          <div className="mt-12 grid grid-cols-1 gap-8 lg:grid-cols-3 max-w-5xl mx-auto">
            {/* Trial Plan */}
            <div className="rounded-2xl border border-slate-200 bg-[#F8FAFC] p-6 flex flex-col justify-between">
              <div>
                <span className="rounded bg-slate-200 px-2.5 py-0.5 text-[10px] font-bold text-slate-700 uppercase">
                  14-Day Free Trial
                </span>
                <h3 className="mt-4 text-xl font-bold text-[#0B1336]">Starter Trial</h3>
                <div className="mt-3 flex items-baseline gap-1">
                  <span className="text-3xl font-extrabold text-[#0B1336]">GHS 0</span>
                  <span className="text-xs text-slate-500">/ 14 days</span>
                </div>
                <p className="mt-2 text-xs text-slate-600">
                  Full feature trial for new organizations evaluating ZemiFix.
                </p>

                <ul className="mt-6 space-y-2.5 text-xs text-slate-700">
                  <li className="flex items-center gap-2">
                    <Check className="h-4 w-4 text-[#FF5B00]" /> Up to 10 Users included
                  </li>
                  <li className="flex items-center gap-2">
                    <Check className="h-4 w-4 text-[#FF5B00]" /> Choice of Operating Mode
                  </li>
                  <li className="flex items-center gap-2">
                    <Check className="h-4 w-4 text-[#FF5B00]" /> Full Work Order & Inventory
                  </li>
                  <li className="flex items-center gap-2">
                    <Check className="h-4 w-4 text-[#FF5B00]" /> PWA Mobile App Access
                  </li>
                </ul>
              </div>

              <Link
                href="/register"
                className="mt-8 flex h-10 items-center justify-center rounded-xl bg-[#0B1336] text-xs font-bold text-white hover:bg-slate-800 transition"
              >
                Start Free Trial
              </Link>
            </div>

            {/* Professional Plan */}
            <div className="rounded-2xl border-2 border-[#FF5B00] bg-white p-6 shadow-xl relative flex flex-col justify-between">
              <span className="absolute -top-3 left-1/2 -translate-x-1/2 rounded-full bg-[#FF5B00] px-3 py-0.5 text-[10px] font-bold text-white uppercase">
                Most Popular
              </span>
              <div>
                <span className="rounded bg-orange-100 px-2.5 py-0.5 text-[10px] font-bold text-[#FF5B00] uppercase">
                  Professional Plan
                </span>
                <h3 className="mt-4 text-xl font-bold text-[#0B1336]">Professional</h3>
                <div className="mt-3 flex items-baseline gap-1">
                  <span className="text-3xl font-extrabold text-[#0B1336]">GHS 450</span>
                  <span className="text-xs text-slate-500">/ month</span>
                </div>
                <p className="mt-2 text-xs text-slate-600">
                  For growing facilities and commercial contracting operations.
                </p>

                <ul className="mt-6 space-y-2.5 text-xs text-slate-700">
                  <li className="flex items-center gap-2">
                    <Check className="h-4 w-4 text-[#FF5B00]" /> Up to 25 Users included
                  </li>
                  <li className="flex items-center gap-2">
                    <Check className="h-4 w-4 text-[#FF5B00]" /> Combined Operating Mode
                  </li>
                  <li className="flex items-center gap-2">
                    <Check className="h-4 w-4 text-[#FF5B00]" /> 3-Way Procurement & Finance
                  </li>
                  <li className="flex items-center gap-2">
                    <Check className="h-4 w-4 text-[#FF5B00]" /> Priority Email Support
                  </li>
                </ul>
              </div>

              <Link
                href="/register"
                className="mt-8 flex h-10 items-center justify-center rounded-xl bg-[#FF5B00] text-xs font-bold text-white hover:bg-[#E65200] transition shadow-md"
              >
                Get Started
              </Link>
            </div>

            {/* Enterprise Plan */}
            <div className="rounded-2xl border border-slate-200 bg-[#F8FAFC] p-6 flex flex-col justify-between">
              <div>
                <span className="rounded bg-slate-200 px-2.5 py-0.5 text-[10px] font-bold text-slate-700 uppercase">
                  Enterprise
                </span>
                <h3 className="mt-4 text-xl font-bold text-[#0B1336]">Enterprise</h3>
                <div className="mt-3 flex items-baseline gap-1">
                  <span className="text-3xl font-extrabold text-[#0B1336]">Custom</span>
                </div>
                <p className="mt-2 text-xs text-slate-600">
                  For multi-branch enterprises requiring dedicated infrastructure.
                </p>

                <ul className="mt-6 space-y-2.5 text-xs text-slate-700">
                  <li className="flex items-center gap-2">
                    <Check className="h-4 w-4 text-[#FF5B00]" /> Unlimited Users & Branches
                  </li>
                  <li className="flex items-center gap-2">
                    <Check className="h-4 w-4 text-[#FF5B00]" /> Dedicated Database Deployment
                  </li>
                  <li className="flex items-center gap-2">
                    <Check className="h-4 w-4 text-[#FF5B00]" /> Custom API & ERP Integrations
                  </li>
                  <li className="flex items-center gap-2">
                    <Check className="h-4 w-4 text-[#FF5B00]" /> 24/7 SLA Support Manager
                  </li>
                </ul>
              </div>

              <Link
                href="/register"
                className="mt-8 flex h-10 items-center justify-center rounded-xl border border-[#0B1336] bg-white text-xs font-bold text-[#0B1336] hover:bg-slate-50 transition"
              >
                Contact Sales
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* About Section */}
      <section id="about" className="py-20 bg-[#F8FAFC] border-t border-slate-200">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 gap-10 lg:grid-cols-2 items-center">
            <div>
              <h2 className="text-xs font-bold uppercase tracking-wider text-[#FF5B00]">
                Engineering Excellence
              </h2>
              <h3 className="mt-2 text-2xl font-bold tracking-tight text-[#0B1336] sm:text-3xl">
                Purpose-Built for Maintenance Standards & Statutory Compliance
              </h3>
              <p className="mt-4 text-xs sm:text-sm text-slate-600 leading-relaxed">
                ZemiFix CMMS was developed to solve the unique challenges of maintenance operations — bridging internal facility maintenance, external customer contracting, statutory tax compliance, and multi-branch inventory control.
              </p>
              <div className="mt-6 grid grid-cols-2 gap-4">
                <div className="rounded-lg border border-slate-200 bg-white p-3.5 shadow-xs">
                  <p className="text-xl font-bold text-[#FF5B00]">99.9%</p>
                  <p className="text-[11px] text-slate-500 mt-0.5">Uptime & Reliability</p>
                </div>
                <div className="rounded-lg border border-slate-200 bg-white p-3.5 shadow-xs">
                  <p className="text-xl font-bold text-[#FF5B00]">100%</p>
                  <p className="text-[11px] text-slate-500 mt-0.5">Statutory Tax Compliant</p>
                </div>
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-md">
              <ShieldCheck className="h-12 w-12 text-[#FF5B00] mx-auto" />
              <h4 className="mt-4 text-lg font-bold text-[#0B1336]">Ready to Transform Your Operations?</h4>
              <p className="mt-2 text-xs text-slate-600">
                Register your organization in minutes and start your 14-day free trial.
              </p>
              <Link
                href="/register"
                className="mt-6 inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-[#FF5B00] px-6 text-xs font-bold text-white hover:bg-[#E65200] transition shadow-md"
              >
                Register Organization Now <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Final Call to Action Section */}
      <section className="relative bg-[#0B1336] py-24 lg:py-32 overflow-hidden text-center text-white">
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[500px] h-[300px] rounded-full blur-3xl opacity-20 pointer-events-none bg-[radial-gradient(circle,#FF5B00_0%,transparent_70%)]" />

        <div className="relative z-10 max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
          <h2 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold text-white tracking-tight leading-tight">
            Ready to take control of your <span className="text-[#FF5B00]">maintenance operations?</span>
          </h2>
          <p className="mt-6 text-sm sm:text-base text-slate-300 max-w-2xl mx-auto">
            Join maintenance teams using ZemiFix to manage assets, work orders, and facilities with clarity and control.
          </p>
          <div className="mt-10">
            <Link
              href="/register"
              className="inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-[#FF5B00] px-8 text-sm font-bold text-white shadow-lg hover:bg-[#E65200] transition transform hover:-translate-y-0.5"
            >
              Create Your Account <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-slate-200 bg-white py-8 text-xs text-slate-500">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-4 sm:flex-row sm:px-6 lg:px-8">
          <div className="flex items-center gap-2">
            <Logo className="h-6 w-auto text-[#0B1336]" />
            <span>&copy; {new Date().getFullYear()} ZemiFix CMMS. All rights reserved.</span>
          </div>
          <div className="flex items-center gap-6">
            <Link href="/login" className="hover:text-[#FF5B00]">
              Sign In
            </Link>
            <Link href="/platform-admin/login" className="hover:text-[#FF5B00]">
              Platform Super Admin
            </Link>
            <Link href="/register" className="hover:text-[#FF5B00]">
              Register
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
