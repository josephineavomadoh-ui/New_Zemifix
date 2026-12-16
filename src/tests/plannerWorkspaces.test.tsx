import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { DispatchWorkbench } from '@/src/components/planner/DispatchWorkbench';
import { CalendarWorkbench } from '@/src/components/planner/CalendarWorkbench';
import { TechnicianWorkloadWorkbench } from '@/src/components/planner/TechnicianWorkloadWorkbench';
import { PreventiveWorkbench } from '@/src/components/planner/PreventiveWorkbench';
import { RequestTriageWorkbench } from '@/src/components/planner/RequestTriageWorkbench';
import { getTodayIsoDate } from '@/src/lib/utils/plannerHelpers';
import type {
  WorkOrderItem,
  TechnicianProfile,
  PreventivePlan,
  MaintenanceRequestItem,
} from '@/src/types/planner';

const mockWo1: WorkOrderItem = {
  id: 'wo-001',
  number: 'WO-2026-001',
  title: 'Chiller pump mechanical seal leak',
  description: 'Water weeping at pump seal',
  priority: 'HIGH',
  status: 'OPEN',
  type: 'CORRECTIVE',
  assetName: 'Chilled Water Pump #1',
  assetTag: 'PMP-CHW-001',
  location: 'Plant B',
  branchId: 'br-accra',
  branchName: 'Accra HQ',
  requiredDate: '2026-11-24',
  scheduledDate: null,
  startHour: null,
  durationHours: 2,
  assignedTechId: null,
  partsStatus: 'IN_STOCK',
  partsSummary: 'Seal kit ready',
  estimatedCostGhs: 1500,
};

const mockWo2: WorkOrderItem = {
  id: 'wo-002',
  number: 'WO-2026-002',
  title: 'PM-104: Chiller quarterly service',
  description: 'Log pressures and clean tubes',
  priority: 'MEDIUM',
  status: 'ASSIGNED',
  type: 'PREVENTIVE',
  assetName: 'York Chiller #2',
  assetTag: 'HVAC-CHL-002',
  location: 'Plant B',
  branchId: 'br-accra',
  branchName: 'Accra HQ',
  requiredDate: getTodayIsoDate(),
  scheduledDate: getTodayIsoDate(),
  startHour: 9,
  durationHours: 3,
  assignedTechId: 'tech-01',
  partsStatus: 'IN_STOCK',
  partsSummary: 'Filter kit ready',
  estimatedCostGhs: 1800,
};

const mockTech: TechnicianProfile = {
  id: 'tech-01',
  name: 'Kofi Mensah',
  initials: 'KM',
  email: 'k.mensah@demo.com',
  trade: 'HVAC Specialist',
  branchId: 'br-accra',
  branchName: 'Accra HQ',
  shiftWindow: '07:00 – 16:00',
  shiftCapacityHours: 8,
  weeklyCapacityHours: 40,
  weeklyBookedHours: 25,
  onShift: true,
  certifications: ['F-Gas Level II'],
  phone: '+233 24 100 2000',
};

const mockPm: PreventivePlan = {
  id: 'pm-01',
  code: 'PM-0104',
  title: 'Centrifugal Chiller Service',
  assetName: 'York Chiller #2',
  assetTag: 'HVAC-CHL-002',
  branchId: 'br-accra',
  branchName: 'Accra HQ',
  frequency: 'Quarterly',
  lastServicedDate: '2026-08-24',
  nextServicingDate: '2026-11-24',
  assignedTechId: 'tech-01',
  complianceStatus: 'ON_TRACK',
  complianceRate: 96,
  estimatedHours: 3,
  checklist: ['Record superheat', 'Brush condenser tubes'],
};

const mockReq: MaintenanceRequestItem = {
  id: 'req-01',
  reference: 'REQ-2026-0894',
  description: 'Electrical burning smell near MCC panel',
  location: 'Packing Hall Line 2',
  assetName: 'Line 2 MCC Panel',
  assetTag: 'ELEC-MCC-002',
  branchId: 'br-accra',
  branchName: 'Accra HQ',
  priority: 'EMERGENCY',
  submittedAt: '2026-11-24T08:00:00Z',
  submittedBy: 'Daniel Tetteh',
  source: 'QR Scan',
  reviewStatus: 'SUBMITTED',
};

describe('1. Dispatch Workbench Integration', () => {
  it('renders queue tabs, table rows, and enables batch selection', () => {
    const onAssignMock = vi.fn();
    const onInspectMock = vi.fn();
    const onBulkAssignMock = vi.fn();

    render(
      <DispatchWorkbench
        workOrders={[mockWo1, mockWo2]}
        technicians={[mockTech]}
        onAssignWorkOrder={onAssignMock}
        onInspectWorkOrder={onInspectMock}
        onBulkAssign={onBulkAssignMock}
      />
    );

    expect(screen.getByText('All Open')).toBeInTheDocument();
    expect(screen.getAllByText('Unassigned').length).toBeGreaterThan(0);
    expect(screen.getAllByText('WO-2026-001').length).toBeGreaterThan(0);
    expect(screen.getAllByText('WO-2026-002').length).toBeGreaterThan(0);

    // Select row checkbox
    const checkboxes = screen.getAllByRole('checkbox');
    fireEvent.click(checkboxes[1]);

    // Batch action bar appears
    expect(screen.getAllByText(/selected for batch dispatch/i).length).toBeGreaterThan(0);
  });
});

describe('2. Planning Calendar Integration', () => {
  it('renders calendar controls, day/week/month view switches, and unscheduled sidebar', () => {
    const onInspectMock = vi.fn();
    const onAssignMock = vi.fn();

    render(
      <CalendarWorkbench
        workOrders={[mockWo1, mockWo2]}
        technicians={[mockTech]}
        conflicts={[]}
        onInspectWorkOrder={onInspectMock}
        onAssignWorkOrder={onAssignMock}
      />
    );

    expect(screen.getByText('Ready to Schedule (1)')).toBeInTheDocument();
    expect(screen.getAllByText('WO-2026-002').length).toBeGreaterThan(0);

    // Switch to Day View
    fireEvent.click(screen.getByRole('button', { name: 'day' }));
    expect(screen.getByText('Technician Lane')).toBeInTheDocument();

    // Switch to Month View
    fireEvent.click(screen.getByRole('button', { name: 'month' }));
    expect(screen.getByText('Mon')).toBeInTheDocument();
  });
});

describe('3. Technician Workload Integration', () => {
  it('renders technician capacity roster, load progress bars, and table layout switcher', () => {
    const onInspectTechMock = vi.fn();

    render(
      <TechnicianWorkloadWorkbench
        technicians={[mockTech]}
        workOrders={[mockWo1, mockWo2]}
        onInspectTechnician={onInspectTechMock}
      />
    );

    expect(screen.getByText('On-Shift Roster')).toBeInTheDocument();
    expect(screen.getByText('Kofi Mensah')).toBeInTheDocument();
    expect(screen.getByText('HVAC Specialist')).toBeInTheDocument();

    // Switch to Table view
    fireEvent.click(screen.getByRole('button', { name: /Table/i }));
    expect(screen.getByText('Capacity Load')).toBeInTheDocument();
  });
});

describe('4. Preventive Maintenance Integration', () => {
  it('renders PM plans compliance summary, frequency filter, and Generate WO CTA', () => {
    const onGenerateWoMock = vi.fn();
    const onInspectPlanMock = vi.fn();

    render(
      <PreventiveWorkbench
        pmPlans={[mockPm]}
        technicians={[mockTech]}
        onGenerateWorkOrder={onGenerateWoMock}
        onInspectPlan={onInspectPlanMock}
      />
    );

    expect(screen.getByText('Active PM Plans')).toBeInTheDocument();
    expect(screen.getAllByText('PM-0104').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Centrifugal Chiller Service').length).toBeGreaterThan(0);

    // Click Generate WO
    fireEvent.click(screen.getAllByText('Generate WO')[0]);
    expect(onGenerateWoMock).toHaveBeenCalledWith(mockPm);
  });
});

describe('5. Request Triage Integration', () => {
  it('renders triage status tabs, QR request details, and Review & Convert CTA', () => {
    const onOpenTriageMock = vi.fn();
    const onQuickStatusChangeMock = vi.fn();

    render(
      <RequestTriageWorkbench
        requests={[mockReq]}
        onOpenTriageModal={onOpenTriageMock}
        onQuickStatusChange={onQuickStatusChangeMock}
      />
    );

    expect(screen.getAllByText('REQ-2026-0894').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Electrical burning smell near MCC panel').length).toBeGreaterThan(0);

    // Click Review & Convert
    fireEvent.click(screen.getAllByText('Review & Convert')[0]);
    expect(onOpenTriageMock).toHaveBeenCalledWith(mockReq);
  });
});

describe('6. Contractor Mode Planner Workbenches', () => {
  const contractorWo: WorkOrderItem = {
    ...mockWo1,
    id: 'wo-c01',
    number: 'WO-CST-001',
    title: 'Data center AC unit repair',
    customerId: 'cust-100',
    customerName: 'MTN Ghana Ltd',
    customerCode: 'CUST-001',
    siteName: 'Ridge Data Center',
    contractNumber: 'CNT-2026-001',
  };

  it('renders Customer Name and Site badges on Dispatch Workbench', () => {
    render(
      <DispatchWorkbench
        workOrders={[contractorWo]}
        technicians={[mockTech]}
        onAssignWorkOrder={vi.fn()}
        onInspectWorkOrder={vi.fn()}
        onBulkAssign={vi.fn()}
      />
    );

    expect(screen.getAllByText(/MTN Ghana Ltd/i).length).toBeGreaterThan(0);
  });
});
