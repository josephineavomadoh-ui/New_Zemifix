import React from 'react';
import { describe, expect, it } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { PlatformAdminCommandCenter } from '../PlatformAdminCommandCenter';
import { formatCurrencyAmount, formatGhs, formatNumber, getInitials, pseudoChecksum } from '../utils';

describe('Platform Super Administrator — Utilities & Calculations', () => {
  it('formats GHS and USD currency amounts accurately', () => {
    expect(formatGhs(16500)).toContain('16,500');
    expect(formatCurrencyAmount(7900, 'GHS')).toContain('7,900');
    expect(formatCurrencyAmount(15500, 'USD')).toContain('1,000');
  });

  it('formats numbers and initials correctly', () => {
    expect(formatNumber(14890)).toBe('14,890');
    expect(getInitials('Korle Bu Teaching Hospital')).toBe('KB');
    expect(getInitials('Gold Coast Hotel')).toBe('GC');
  });

  it('computes deterministic pseudoChecksum hashes', () => {
    const hash1 = pseudoChecksum('seed-1');
    const hash2 = pseudoChecksum('seed-1');
    const hash3 = pseudoChecksum('seed-2');
    expect(hash1).toBe(hash2);
    expect(hash1).not.toBe(hash3);
    expect(hash1.length).toBe(32);
  });
});

describe('Platform Super Administrator — UI & Workspace Integration', () => {
  it('renders Platform Control Command Center topbar, sidebar, and Overview workspace', () => {
    render(<PlatformAdminCommandCenter />);

    expect(screen.getAllByText(/Platform Overview/i).length).toBeGreaterThan(0);
    expect(screen.getByText(/Total Registered Companies/i)).toBeInTheDocument();
    expect(screen.getAllByText(/Platform Control/i).length).toBeGreaterThan(0);
  });

  it('navigates across all 14 Platform Super Administrator workspaces seamlessly', () => {
    render(<PlatformAdminCommandCenter />);

    // 1. Platform Overview
    expect(screen.getByText(/Total Registered Companies/i)).toBeInTheDocument();

    // 2. Executive Insights
    fireEvent.click(screen.getByRole('button', { name: /Executive Insights/i }));
    expect(screen.getByText(/Monthly Recurring Revenue \(MRR\)/i)).toBeInTheDocument();

    // 3. Companies & Tenants
    fireEvent.click(screen.getByRole('button', { name: /Companies & Tenants/i }));
    expect(screen.getByText(/Company/i)).toBeInTheDocument();

    // 4. Tenant Onboarding
    fireEvent.click(screen.getByRole('button', { name: /Tenant Onboarding/i }));
    expect(screen.getByText(/Controlled Onboarding Pipeline/i)).toBeInTheDocument();

    // 5. Tenant Operations
    fireEvent.click(screen.getByRole('button', { name: /Tenant Operations/i }));
    expect(screen.getByText(/Licensed Tenant Users/i)).toBeInTheDocument();

    // 6. Subscriptions & Plans
    fireEvent.click(screen.getByRole('button', { name: /Subscriptions & Plans/i }));
    expect(screen.getByText(/Commercial Plan Catalog/i)).toBeInTheDocument();

    // 7. Billing & Payments
    fireEvent.click(screen.getByRole('button', { name: /Billing & Payments/i }));
    expect(screen.getByText(/Commercial Billing Ledger/i)).toBeInTheDocument();

    // 8. Platform Users
    fireEvent.click(screen.getByRole('button', { name: /Platform Users/i }));
    expect(screen.getByText(/Platform Control-Plane Administrators/i)).toBeInTheDocument();

    // 9. Roles & Permissions
    fireEvent.click(screen.getByRole('button', { name: /Roles & Permissions/i }));
    expect(screen.getByText(/Platform Control-Plane RBAC Matrix/i)).toBeInTheDocument();

    // 10. System Health
    fireEvent.click(screen.getByRole('button', { name: /System Health/i }));
    expect(screen.getByText(/Core Platform Services/i)).toBeInTheDocument();

    // 11. Security Centre
    fireEvent.click(screen.getByRole('button', { name: /Security Centre/i }));
    expect(screen.getByText(/Zero-Secret Exposure Policy/i)).toBeInTheDocument();

    // 12. Support & Incidents
    fireEvent.click(screen.getByRole('button', { name: /Support & Incidents/i }));
    expect(screen.getByText(/Open Tickets/i)).toBeInTheDocument();

    // 13. Audit & Compliance
    fireEvent.click(screen.getByRole('button', { name: /Audit & Compliance/i }));
    expect(screen.getByText(/Immutable Platform Governance Audit Ledger/i)).toBeInTheDocument();

    // 14. Global Configuration
    fireEvent.click(screen.getByRole('button', { name: /Global Configuration/i }));
    expect(screen.getByText(/Global Control-Plane Configuration/i)).toBeInTheDocument();
  });
});
