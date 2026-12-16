'use client';

import React from 'react';
import { StorekeeperCommandCenter } from '@/src/components/storekeeper/StorekeeperCommandCenter';

/**
 * Enterprise Storekeeper & Inventory Operations Workspace View.
 * Integrates the Google AI Studio Storekeeper Command Center design, providing
 * 10 dedicated inventory workspaces, 8 strategic KPI cards, stock health analytics,
 * material issuing, goods receiving, inter-warehouse transfers, cycle count adjustments,
 * material requisitions, stock reservations, vendor procurement, and WAC valuation reports.
 */
export const StorekeeperDashboardView: React.FC = () => {
  return <StorekeeperCommandCenter />;
};
