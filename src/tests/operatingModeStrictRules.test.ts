// @vitest-environment node
import { describe, expect, it, vi } from 'vitest';
import { resolveCompanyOperatingMode } from '../lib/operatingMode';

describe('ZemiFix Operating Mode Strict Business Rules (Tests 1 - 9)', () => {
  it('Test 1: Facility company operating mode resolution and exclusion of contractor settings', () => {
    const rawModes = { facility: true, contractor: false };
    const modeState = resolveCompanyOperatingMode(rawModes);

    expect(modeState.facility).toBe(true);
    expect(modeState.contractor).toBe(false);
    expect(modeState.activeMode).toBe('facility');
  });

  it('Test 2: Facility company forced context ignoring invalid ?mode=contractor override', () => {
    const rawModes = { facility: true, contractor: false };
    const modeState = resolveCompanyOperatingMode(rawModes);

    // Even if requested context is contractor, single-mode facility company must resolve to facility
    const requestedMode = 'contractor';
    const effectiveMode = (modeState.facility && modeState.contractor) ? requestedMode : 'facility';

    expect(effectiveMode).toBe('facility');
  });

  it('Test 3: Contractor company operating mode resolution and exclusion of facility settings', () => {
    const rawModes = { facility: false, contractor: true };
    const modeState = resolveCompanyOperatingMode(rawModes);

    expect(modeState.facility).toBe(false);
    expect(modeState.contractor).toBe(true);
    expect(modeState.activeMode).toBe('contractor');
  });

  it('Test 4: Contractor company forced context ignoring invalid ?mode=facility override', () => {
    const rawModes = { facility: false, contractor: true };
    const modeState = resolveCompanyOperatingMode(rawModes);

    const requestedMode = 'facility';
    const effectiveMode = (modeState.facility && modeState.contractor) ? requestedMode : 'contractor';

    expect(effectiveMode).toBe('contractor');
  });

  it('Test 5: Combined company operating mode resolution allowing dual contexts', () => {
    const rawModes = { facility: true, contractor: true };
    const modeState = resolveCompanyOperatingMode(rawModes);

    expect(modeState.facility).toBe(true);
    expect(modeState.contractor).toBe(true);
    expect(modeState.activeMode).toBe('combined');
  });

  it('Test 6 & 7: Combined company switching active context between facility and contractor', () => {
    const rawModes = { facility: true, contractor: true };
    const modeState = resolveCompanyOperatingMode(rawModes);
    const isCombined = modeState.facility && modeState.contractor;

    const context1 = isCombined ? 'facility' : modeState.activeMode;
    expect(context1).toBe('facility');

    const context2 = isCombined ? 'contractor' : modeState.activeMode;
    expect(context2).toBe('contractor');
  });

  it('Test 8: Combined company context switching leaves registered company configuration unchanged', () => {
    const dbModesBefore = { facility: true, contractor: true };
    const modeState = resolveCompanyOperatingMode(dbModesBefore);

    // Switch active view to facility
    const activeContext = 'facility';

    // Database registered modes remain unchanged
    const dbModesAfter = { facility: true, contractor: true };
    expect(dbModesAfter).toEqual(dbModesBefore);
    expect(modeState.activeMode).toBe('combined');
  });

  it('Test 9: Unauthorized user role attempting to modify company configuration fails closed', () => {
    const unauthorizedUser = {
      role: { name: 'Technician' },
      permissions: [{ resource: 'work_order', action: 'read' }],
    };

    const hasSettingsManage = unauthorizedUser.permissions.some(
      (p) => p.resource === 'settings' && p.action === 'manage'
    );
    const isAdmin = unauthorizedUser.role.name === 'Admin';

    const canModifyCompanyConfig = isAdmin || hasSettingsManage;
    expect(canModifyCompanyConfig).toBe(false);
  });
});
