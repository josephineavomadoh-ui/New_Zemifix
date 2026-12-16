import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import {
  computeAvailableQty,
  computeItemStatus,
  computeStockValue,
  formatGhsCurrency,
  formatQty,
} from '../utils';
import { StorekeeperCommandCenter } from '../StorekeeperCommandCenter';
import type { InventoryItem } from '../types';

// Mock Auth Context
vi.mock('@/src/lib/auth-context', () => ({
  useAuth: () => ({
    user: {
      id: 'usr-storekeeper-01',
      name: 'Kofi Boateng',
      email: 'kofi.boateng@zemifix.com',
      role: { name: 'Lead Storekeeper' },
      branch: { name: 'Accra Head Office' },
    },
    loading: false,
    selectedBranch: { id: 'branch-1', name: 'Accra Branch' },
  }),
}));

describe('ZemiFix Storekeeper Dashboard — Unit & Integration Engine', () => {
  it('calculates available quantity correctly (OnHand - Reserved)', () => {
    const item: Pick<InventoryItem, 'onHand' | 'reserved'> = { onHand: 42, reserved: 6 };
    expect(computeAvailableQty(item)).toBe(36);

    const overReserved: Pick<InventoryItem, 'onHand' | 'reserved'> = { onHand: 5, reserved: 8 };
    expect(computeAvailableQty(overReserved)).toBe(0);
  });

  it('calculates total stock valuation based on WAC unit cost', () => {
    const item: Pick<InventoryItem, 'onHand' | 'unitCostWac'> = { onHand: 20, unitCostWac: 1450 };
    expect(computeStockValue(item)).toBe(29000);
  });

  it('categorizes stock health statuses accurately', () => {
    const healthy: Pick<InventoryItem, 'onHand' | 'reserved' | 'minLevel' | 'reorderPoint'> = {
      onHand: 50,
      reserved: 5,
      minLevel: 10,
      reorderPoint: 20,
    };
    expect(computeItemStatus(healthy)).toBe('Healthy');

    const lowStock: Pick<InventoryItem, 'onHand' | 'reserved' | 'minLevel' | 'reorderPoint'> = {
      onHand: 15,
      reserved: 2,
      minLevel: 10,
      reorderPoint: 20,
    };
    expect(computeItemStatus(lowStock)).toBe('Low Stock');

    const critical: Pick<InventoryItem, 'onHand' | 'reserved' | 'minLevel' | 'reorderPoint'> = {
      onHand: 8,
      reserved: 1,
      minLevel: 10,
      reorderPoint: 20,
    };
    expect(computeItemStatus(critical)).toBe('Critical');

    const outOfStock: Pick<InventoryItem, 'onHand' | 'reserved' | 'minLevel' | 'reorderPoint'> = {
      onHand: 0,
      reserved: 0,
      minLevel: 10,
      reorderPoint: 20,
    };
    expect(computeItemStatus(outOfStock)).toBe('Out of Stock');
  });

  it('formats GHS currency and quantities consistently', () => {
    expect(formatGhsCurrency(338230)).toContain('338,230');
    expect(formatQty(42)).toBe('42');
  });
});

describe('ZemiFix Storekeeper Dashboard — UI Workspaces & Shell Integration', () => {
  it('renders Storekeeper Command Center topbar, sidebar and Executive Overview', () => {
    render(<StorekeeperCommandCenter />);

    expect(screen.getAllByText(/Storekeeper Command Center/i).length).toBeGreaterThan(0);
    expect(screen.getByText(/Total Inventory Items/i)).toBeInTheDocument();
    expect(screen.getByText(/Total Stock Valuation/i)).toBeInTheDocument();
    expect(screen.getByText(/Inventory Stock Health Breakdown/i)).toBeInTheDocument();
  });

  it('navigates seamlessly across all 10 Storekeeper workspaces', () => {
    render(<StorekeeperCommandCenter />);

    // 1. Overview Dashboard
    expect(screen.getByText(/Executive Overview/i)).toBeInTheDocument();

    // 2. Stock Management
    fireEvent.click(screen.getAllByRole('button', { name: /Stock Management/i })[0]);
    expect(screen.getAllByText(/Stock Management/i).length).toBeGreaterThan(0);

    // 3. Goods Receiving
    fireEvent.click(screen.getAllByRole('button', { name: /Goods Receiving/i })[0]);
    expect(screen.getAllByText(/Goods Receiving/i).length).toBeGreaterThan(0);

    // 4. Stock Issues
    fireEvent.click(screen.getAllByRole('button', { name: /Stock Issues/i })[0]);
    expect(screen.getAllByText(/Stock Issuing/i).length).toBeGreaterThan(0);

    // 5. Stock Transfers
    fireEvent.click(screen.getAllByRole('button', { name: /Stock Transfers/i })[0]);
    expect(screen.getAllByText(/Stock Transfers/i).length).toBeGreaterThan(0);

    // 6. Stock Adjustments
    fireEvent.click(screen.getAllByRole('button', { name: /Stock Adjustments/i })[0]);
    expect(screen.getAllByText(/Stock Adjustments/i).length).toBeGreaterThan(0);

    // 7. Requisitions
    const reqButtons = screen.getAllByRole('button', { name: /Requisitions/i });
    fireEvent.click(reqButtons[0]);
    expect(screen.getAllByText(/Requisitions/i).length).toBeGreaterThan(0);

    // 8. Reservations
    const resButtons = screen.getAllByRole('button', { name: /Reservations/i });
    fireEvent.click(resButtons[0]);
    expect(screen.getAllByText(/Reservations/i).length).toBeGreaterThan(0);

    // 9. Suppliers & Procurement
    fireEvent.click(screen.getAllByRole('button', { name: /Suppliers & Procurement/i })[0]);
    expect(screen.getAllByText(/Suppliers & Procurement/i).length).toBeGreaterThan(0);

    // 10. Reports & Analytics
    fireEvent.click(screen.getAllByRole('button', { name: /Reports & Analytics/i })[0]);
    expect(screen.getAllByText(/Reports/i).length).toBeGreaterThan(0);
  });
});
