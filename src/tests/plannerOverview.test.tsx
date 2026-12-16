import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import {
  mapWorkOrderToItem,
  mapTechnicianToProfile,
  mapPmPlanToPreventivePlan,
  mapRequestToMaintenanceRequestItem,
  getSlaDeltaText,
  detectScheduleConflicts,
  getTechnicianMetrics,
} from '@/src/lib/utils/plannerHelpers';
import { OverviewWorkbench } from '@/src/components/planner/OverviewWorkbench';
import type {
  WorkOrderItem,
  TechnicianProfile,
  PreventivePlan,
  MaintenanceRequestItem,
  ScheduleConflict,
} from '@/src/types/planner';

describe('Planner Overview Data Adapters & Helpers', () => {
  it('correctly maps raw API work order object to WorkOrderItem including contractor fields', () => {
    const rawWo = {
      id: 'wo-101',
      workOrderNumber: 'WO-2026-000101',
      title: 'Chiller fan fault',
      description: 'Thermal overload',
      priority: 'HIGH',
      status: 'OPEN',
      type: 'CORRECTIVE',
      plannedEnd: '2026-11-25T17:00:00Z',
      plannedStart: '2026-11-25T09:00:00Z',
      estimatedHours: 3.5,
      estimatedCost: 4500,
      asset: { name: 'Chiller #1', assetTag: 'HVAC-CHL-001' },
      branch: { id: 'br-accra', name: 'Accra HQ' },
      location: { name: 'Plant B' },
      customer: { id: 'c-100', name: 'MTN Ghana Ltd', customerNumber: 'CUST-001' },
      site: { id: 's-200', name: 'Ridge Data Center' },
      contract: { id: 'cnt-300', contractNumber: 'CNT-2026-001' },
      slaPolicy: { id: 'sla-400', name: '24/7 Critical SLA' },
      slaResponseTargetMinutes: 60,
      slaResolutionTargetMinutes: 240,
    };

    const mapped = mapWorkOrderToItem(rawWo);
    expect(mapped.id).toBe('wo-101');
    expect(mapped.number).toBe('WO-2026-000101');
    expect(mapped.title).toBe('Chiller fan fault');
    expect(mapped.priority).toBe('HIGH');
    expect(mapped.status).toBe('OPEN');
    expect(mapped.assetName).toBe('Chiller #1');
    expect(mapped.durationHours).toBe(3.5);
    expect(mapped.estimatedCostGhs).toBe(4500);
    expect(mapped.customerId).toBe('c-100');
    expect(mapped.customerName).toBe('MTN Ghana Ltd');
    expect(mapped.customerCode).toBe('CUST-001');
    expect(mapped.siteName).toBe('Ridge Data Center');
    expect(mapped.contractNumber).toBe('CNT-2026-001');
    expect(mapped.slaPolicyName).toBe('24/7 Critical SLA');
  });

  it('correctly calculates SLA delta text', () => {
    const today = '2026-11-24';
    expect(getSlaDeltaText('2026-11-20', today).text).toBe('4d overdue');
    expect(getSlaDeltaText('2026-11-20', today).tone).toBe('overdue');
    expect(getSlaDeltaText('2026-11-24', today).text).toBe('Due today');
    expect(getSlaDeltaText('2026-11-26', today).text).toBe('Due in 2d');
    expect(getSlaDeltaText('2026-11-30', today).text).toBe('In 6d');
  });

  it('detects schedule conflicts when two work orders overlap for the same technician', () => {
    const tech: TechnicianProfile = {
      id: 'tech-1',
      name: 'Kofi Mensah',
      initials: 'KM',
      email: 'kofi@demo.com',
      trade: 'HVAC',
      branchId: 'br-accra',
      branchName: 'Accra HQ',
      shiftWindow: '07:00 - 16:00',
      shiftCapacityHours: 8,
      weeklyCapacityHours: 40,
      weeklyBookedHours: 20,
      onShift: true,
      certifications: [],
      phone: '+233 240000000',
    };

    const wo1: WorkOrderItem = {
      id: 'w1',
      number: 'WO-001',
      title: 'Job 1',
      description: '',
      priority: 'HIGH',
      status: 'ASSIGNED',
      type: 'CORRECTIVE',
      assetName: 'Asset 1',
      assetTag: 'A1',
      location: 'Loc',
      branchId: 'br-accra',
      branchName: 'Accra HQ',
      requiredDate: '2026-11-24',
      scheduledDate: '2026-11-24',
      startHour: 9,
      durationHours: 3, // 09:00 - 12:00
      assignedTechId: 'tech-1',
      partsStatus: 'IN_STOCK',
      partsSummary: '',
      estimatedCostGhs: 1000,
    };

    const wo2: WorkOrderItem = {
      id: 'w2',
      number: 'WO-002',
      title: 'Job 2',
      description: '',
      priority: 'MEDIUM',
      status: 'ASSIGNED',
      type: 'PREVENTIVE',
      assetName: 'Asset 2',
      assetTag: 'A2',
      location: 'Loc',
      branchId: 'br-accra',
      branchName: 'Accra HQ',
      requiredDate: '2026-11-24',
      scheduledDate: '2026-11-24',
      startHour: 10, // 10:00 - 12:00 -> OVERLAPS WITH WO-001!
      durationHours: 2,
      assignedTechId: 'tech-1',
      partsStatus: 'NOT_REQUIRED',
      partsSummary: '',
      estimatedCostGhs: 500,
    };

    const conflicts = detectScheduleConflicts([wo1, wo2], [tech]);
    expect(conflicts.length).toBe(1);
    expect(conflicts[0].technicianName).toBe('Kofi Mensah');
    expect(conflicts[0].woA.number).toBe('WO-001');
    expect(conflicts[0].woB.number).toBe('WO-002');
  });
});

describe('Planner Overview Workbench UI', () => {
  const sampleWo: WorkOrderItem = {
    id: 'wo-01',
    number: 'WO-2026-001',
    title: 'Repair chilled water pump leak',
    description: 'Chilled water pump leaking at flange',
    priority: 'EMERGENCY',
    status: 'OPEN',
    type: 'CORRECTIVE',
    assetName: 'Chilled Water Pump #1',
    assetTag: 'PMP-CHW-001',
    location: 'Utility Room B',
    branchId: 'br-accra',
    branchName: 'Accra HQ',
    requiredDate: '2026-11-24',
    scheduledDate: null,
    startHour: null,
    durationHours: 2.5,
    assignedTechId: null,
    partsStatus: 'IN_STOCK',
    partsSummary: 'Gasket kit ready',
    estimatedCostGhs: 2500,
  };

  const sampleTech: TechnicianProfile = {
    id: 'tech-01',
    name: 'Ama Osei-Bonsu',
    initials: 'AO',
    email: 'ama@demo.com',
    trade: 'HV Electrical',
    branchId: 'br-accra',
    branchName: 'Accra HQ',
    shiftWindow: '07:00 – 16:00',
    shiftCapacityHours: 8,
    weeklyCapacityHours: 40,
    weeklyBookedHours: 25,
    onShift: true,
    certifications: ['High Voltage'],
    phone: '+233 24 111 2222',
  };

  const samplePm: PreventivePlan = {
    id: 'pm-01',
    code: 'PM-0104',
    title: 'Chiller Quarterly Inspection',
    assetName: 'York Chiller #2',
    assetTag: 'HVAC-CHL-002',
    branchId: 'br-accra',
    branchName: 'Accra HQ',
    frequency: 'Quarterly',
    lastServicedDate: '2026-08-24',
    nextServicingDate: '2026-11-24',
    assignedTechId: 'tech-01',
    complianceStatus: 'ON_TRACK',
    complianceRate: 98,
    estimatedHours: 3,
    checklist: ['Check oil pressure', 'Clean tubes'],
  };

  const sampleReq: MaintenanceRequestItem = {
    id: 'req-01',
    reference: 'REQ-2026-001',
    description: 'Electrical burning smell near MCC panel',
    location: 'Packing Hall Line 2',
    assetName: 'Line 2 MCC Panel',
    assetTag: 'ELEC-MCC-002',
    branchId: 'br-accra',
    branchName: 'Accra HQ',
    priority: 'HIGH',
    submittedAt: '2026-11-24T08:00:00Z',
    submittedBy: 'Daniel Tetteh',
    source: 'QR Scan',
    reviewStatus: 'SUBMITTED',
  };

  it('renders command header strip, 8 KPI cards, and operational snapshot sections', () => {
    const onNavigateMock = vi.fn();
    const onAssignMock = vi.fn();
    const onInspectWoMock = vi.fn();
    const onInspectReqMock = vi.fn();
    const onInspectTechMock = vi.fn();
    const onExportCsvMock = vi.fn();

    render(
      <OverviewWorkbench
        branchLabel="Accra HQ — Main Plant"
        workOrders={[sampleWo]}
        technicians={[sampleTech]}
        pmPlans={[samplePm]}
        requests={[sampleReq]}
        conflicts={[]}
        onNavigate={onNavigateMock}
        onAssignWorkOrder={onAssignMock}
        onInspectWorkOrder={onInspectWoMock}
        onInspectRequest={onInspectReqMock}
        onInspectTechnician={onInspectTechMock}
        onExportCsv={onExportCsvMock}
      />
    );

    // Header title
    expect(
      screen.getByText('Maintenance Planning & Dispatch Command')
    ).toBeInTheDocument();
    expect(screen.getByText('Accra HQ — Main Plant')).toBeInTheDocument();

    // KPI cards
    expect(screen.getByText('Maintenance Backlog')).toBeInTheDocument();
    expect(screen.getByText('Unassigned Work Orders')).toBeInTheDocument();
    expect(screen.getByText('Overdue Work Orders')).toBeInTheDocument();
    expect(screen.getByText('Due Soon (48h)')).toBeInTheDocument();
    expect(screen.getByText('Scheduled Today')).toBeInTheDocument();
    expect(screen.getByText('Pending Requests')).toBeInTheDocument();
    expect(screen.getByText('Active PM Plans')).toBeInTheDocument();
    expect(screen.getByText('Available Technicians')).toBeInTheDocument();

    // Priority Dispatch Queue item
    expect(screen.getByText('WO-2026-001')).toBeInTheDocument();
    expect(
      screen.getByText('Repair chilled water pump leak')
    ).toBeInTheDocument();

    // Technician Load item
    expect(screen.getByText('Ama Osei-Bonsu')).toBeInTheDocument();

    // Triage & PM Attention item
    expect(screen.getByText('REQ-2026-001')).toBeInTheDocument();

    // Trigger KPI card click navigation
    fireEvent.click(screen.getByText('Unassigned Work Orders'));
    expect(onNavigateMock).toHaveBeenCalledWith('dispatch', 'UNASSIGNED');

    // Trigger Export CSV button
    fireEvent.click(screen.getByText('Export Dispatch CSV'));
    expect(onExportCsvMock).toHaveBeenCalled();
  });
});
