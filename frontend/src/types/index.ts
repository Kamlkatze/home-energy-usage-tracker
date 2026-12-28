export type MeterType =
  | 'gas'
  | 'water_cold'
  | 'water_garden'
  | 'electricity_import'
  | 'electricity_export'
  | 'electricity_production';

export type UserRole = 'admin' | 'user';

// Response of POST /api/auth/login and GET /api/auth/me
export interface AuthUser {
  id: number;
  username: string;
  role: UserRole;
  totp_enabled: boolean;
}

// Response of GET /api/auth/totp, POST /api/auth/totp/enable and
// POST /api/auth/totp/disable
export interface TotpStatus {
  enabled: boolean;
  pending_setup: boolean;
}

// Admin user management (GET/POST/PATCH /api/admin/users)
export interface AdminUser {
  id: number;
  username: string;
  role: UserRole;
  is_active: boolean;
  totp_enabled: boolean;
  created_at: string;
}

export interface AdminUserUpdateData {
  role?: UserRole;
  is_active?: boolean;
  new_password?: string;
  reset_totp?: boolean;
}

export type TariffKind = 'consumption' | 'feed_in' | 'self_consumption' | 'wastewater' | 'feed_in_eeg2009';

// One entry of GET /api/meters/types: the unit is server-derived from
// the meter type and not configurable by the client.
export interface MeterTypeInfo {
  value: MeterType;
  label: string;
  unit: string;
}

export interface MeterCreateData {
  meter_type: MeterType;
  label: string;
  meter_number?: string | null;
  replaces_meter_id?: number | null;
}

export interface MeterUpdateData {
  meter_type?: MeterType;
  label?: string;
  meter_number?: string | null;
  replaces_meter_id?: number | null;
}

export interface Meter {
  id: number;
  meter_type: MeterType;
  label: string;
  meter_number: string | null;
  unit: string;
  created_at: string;
  // ID des Vorgänger-Zählers, den dieser Zähler ersetzt (null = kein Vorgänger)
  replaces_meter_id: number | null;
}

export interface ReadingCreateData {
  meter_id: number;
  value: string;
  reading_date: string;
  note?: string | null;
}

export interface ReadingUpdateData {
  value?: string;
  reading_date?: string;
  note?: string | null;
}

export interface Reading {
  id: number;
  meter_id: number;
  value: string;
  reading_date: string;
  note: string | null;
  created_at: string;
}

export interface TariffPeriodCreateData {
  meter_id: number;
  tariff_kind?: TariffKind;
  valid_from: string;
  valid_to?: string | null;
  price_per_unit: string;
  base_fee_monthly?: string | null;
  metering_fee_monthly?: string | null;
  gas_z_zahl?: string | null;
  gas_brennwert?: string | null;
  eeg_tier1_rate?: string | null;
  eeg_tier2_rate?: string | null;
  metering_point_fee_yearly?: string | null;
  comment?: string | null;
}

export interface TariffPeriodUpdateData {
  tariff_kind?: TariffKind;
  valid_from?: string;
  valid_to?: string | null;
  price_per_unit?: string;
  base_fee_monthly?: string | null;
  metering_fee_monthly?: string | null;
  gas_z_zahl?: string | null;
  gas_brennwert?: string | null;
  eeg_tier1_rate?: string | null;
  eeg_tier2_rate?: string | null;
  metering_point_fee_yearly?: string | null;
  comment?: string | null;
}

export interface TariffPeriod {
  id: number;
  meter_id: number;
  tariff_kind: TariffKind;
  valid_from: string;
  valid_to: string | null;
  price_per_unit: string;
  base_fee_monthly: string | null;
  metering_fee_monthly: string | null;
  gas_z_zahl: string | null;
  gas_brennwert: string | null;
  eeg_tier1_rate: string | null;
  eeg_tier2_rate: string | null;
  metering_point_fee_yearly: string | null;
  comment: string | null;
  created_at: string;
}

export interface TariffUsage {
  tariff_id: number;
  meter_id: number;
  reading_count: number;
  first_reading_date: string | null;
  last_reading_date: string | null;
  in_use: boolean;
}

export interface YearEntry {
  year: number;
  consumption: string | null;
  cost: string | null;
  cost_basis: 'actual' | 'projected' | null;
}

export interface YearsOverviewItem {
  meter_id: number;
  meter_label: string;
  meter_type: string;
  unit: string;
  years: YearEntry[];
}

export interface ConsumptionTimeseriesPoint {
  date: string;
  value: string;
  consumption_since_previous: string | null;
  cost_since_previous: string | null;
  base_fee_since_previous: string | null;
  metering_fee_since_previous: string | null;
  energy_cost_since_previous: string | null;
}

export interface ConsumptionTimeseriesItem {
  meter_id: number;
  meter_label: string;
  meter_type: MeterType;
  unit: string;
  points: ConsumptionTimeseriesPoint[];
}

export interface CategorySummaryReading {
  meter_id: number;
  meter_label: string;
  start_date: string;
  start_value: string;
  end_date: string;
  end_value: string;
  consumption: string;
  garden_meter_label: string | null;
  garden_start_date: string | null;
  garden_start_value: string | null;
  garden_end_date: string | null;
  garden_end_value: string | null;
  garden_consumption: string | null;
}

export interface CategorySummaryCategory {
  consumption: string | null;
  unit: string | null;
  energy_cost: string | null;
  base_fee_total: string | null;
  metering_fee_total: string | null;
  total_cost: string | null;
  message: string | null;
  readings: CategorySummaryReading[];
}

export interface CategorySummary {
  from_date: string;
  to_date: string;
  electricity: CategorySummaryCategory | null;
  water: CategorySummaryCategory | null;
  wastewater: CategorySummaryCategory | null;
  gas: CategorySummaryCategory | null;
}

export interface YearlyProjection {
  meter_id: number;
  year: number;
  unit: string;
  as_of_date: string;
  actual_consumption_to_date: string | null;
  projected_annual_consumption: string | null;
  projected_meter_reading_end_of_year: string | null;
  start_reading_value: string | null;
  start_reading_date: string | null;
  basis: 'linear_from_prev_year_end' | 'linear_from_first_reading_of_year' | 'actual_full_year' | 'insufficient_data';
  actual_cost_to_date: string | null;
  projected_annual_cost: string | null;
  message: string | null;
}

export interface FeedInCompensation {
  production_meter_id: number;
  export_meter_id: number;
  from_date: string;
  to_date: string;
  production_consumption: string;
  export_consumption: string;
  self_consumption: string;
  tier1_kwh: string;
  tier2_kwh: string;
  total_compensation: string;
  gross_compensation: string;
  metering_point_fee_deducted: string;
}

export interface FeedInCompensationProjection {
  production_meter_id: number;
  export_meter_id: number;
  year: number;
  production_consumption: string | null;
  export_consumption: string | null;
  self_consumption: string | null;
  tier1_kwh: string | null;
  tier2_kwh: string | null;
  total_compensation: string | null;
  basis: string;
  message: string | null;
}

export type AdvancePaymentCategory = 'gas' | 'cold_water' | 'wastewater' | 'power_import';

interface AdvancePaymentCreateBase {
  valid_from: string;
  valid_to?: string | null;
  monthly_amount: string;
  comment?: string | null;
}

export type AdvancePaymentCreateData = AdvancePaymentCreateBase &
  (
    | {
        category: 'wastewater';
        meter_id?: null;
        water_cold_meter_id: number;
        water_garden_meter_id?: number | null;
      }
    | {
        category: Exclude<AdvancePaymentCategory, 'wastewater'>;
        meter_id: number;
        water_cold_meter_id?: null;
        water_garden_meter_id?: null;
      }
  );

interface AdvancePaymentUpdateBase {
  valid_from?: string;
  valid_to?: string | null;
  monthly_amount?: string;
  comment?: string | null;
}

export type AdvancePaymentUpdateData = AdvancePaymentUpdateBase &
  (
    | {
        // Cross-field validation depends on the stored payment without a category.
        category?: undefined;
        meter_id?: number | null;
        water_cold_meter_id?: number | null;
        water_garden_meter_id?: number | null;
      }
    | {
        category: 'wastewater';
        meter_id?: null;
        water_cold_meter_id?: number;
        water_garden_meter_id?: number | null;
      }
    | {
        category: Exclude<AdvancePaymentCategory, 'wastewater'>;
        meter_id?: number;
        water_cold_meter_id?: null;
        water_garden_meter_id?: null;
      }
  );

export interface AdvancePayment {
  id: number;
  category: AdvancePaymentCategory;
  meter_id: number | null;
  water_cold_meter_id: number | null;
  water_garden_meter_id: number | null;
  valid_from: string;
  valid_to: string | null;
  monthly_amount: string;
  comment: string | null;
  created_at: string;
}

export interface WastewaterCosts {
  water_cold_meter_id: number;
  water_garden_meter_id: number | null;
  from_date: string;
  to_date: string;
  cold_consumption: string;
  garden_consumption: string;
  wastewater_consumption: string;
  unit: string;
  price_per_unit: string;
  base_fee_total: string;
  total_cost: string;
}

export interface AdvancePaymentDiffByCategory {
  meter_id: number;
  year: number;
  category: AdvancePaymentCategory;
  estimated_or_actual_cost: string | null;
  cost_basis: 'actual' | 'projected' | null;
  total_advance_payments: string | null;
  difference: string | null;
  message: string | null;
}
export interface BackupInfo {
  db_revision: string;
  head_revision: string;
  pg_version: string;
  app_version: string;
}

export interface AppMeta {
  app_version: string;
  git_commit: string;
}

export interface MessageResponse {
  message: string;
}

export interface BackupRestoreResult {
  message: string;
  dump_revision: string;
  upgraded_to: string;
}
