export type OperatingModeName = 'facility' | 'contractor' | 'combined' | 'none';

export interface CompanyOperatingMode {
  facility: boolean;
  contractor: boolean;
  activeMode: OperatingModeName;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * Resolves the structured operating mode configuration from raw company modes JSON.
 * A mode is enabled ONLY when its corresponding JSON property is explicitly boolean `true`.
 * Fails closed (returns facility: false, contractor: false, activeMode: 'none') if input is invalid or missing.
 */
export function resolveCompanyOperatingMode(rawModes: unknown): CompanyOperatingMode {
  if (!isRecord(rawModes)) {
    return {
      facility: false,
      contractor: false,
      activeMode: 'none',
    };
  }

  const facility = rawModes.facility === true;
  const contractor = rawModes.contractor === true;

  let activeMode: OperatingModeName = 'none';
  if (facility && contractor) {
    activeMode = 'combined';
  } else if (contractor) {
    activeMode = 'contractor';
  } else if (facility) {
    activeMode = 'facility';
  }

  return {
    facility,
    contractor,
    activeMode,
  };
}

/**
 * Helper to check whether Facility Mode is enabled for an authenticated user.
 */
export function isFacilityEnabled(user: { operatingMode?: CompanyOperatingMode } | null | undefined): boolean {
  return user?.operatingMode?.facility === true;
}

/**
 * Helper to check whether Contractor Mode is enabled for an authenticated user.
 */
export function isContractorEnabled(user: { operatingMode?: CompanyOperatingMode } | null | undefined): boolean {
  return user?.operatingMode?.contractor === true;
}

/**
 * Helper to check whether Combined Mode (both Facility and Contractor) is enabled for an authenticated user.
 */
export function isCombinedMode(user: { operatingMode?: CompanyOperatingMode } | null | undefined): boolean {
  return user?.operatingMode?.activeMode === 'combined';
}
