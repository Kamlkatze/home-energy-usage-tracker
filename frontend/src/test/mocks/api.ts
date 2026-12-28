import { vi } from 'vitest';
import type * as clientApi from '../../api/client';
import type * as advancePaymentsApiModule from '../../api/advancePaymentsApi';
import type {
  AdminUser,
  AdvancePayment,
  AppMeta,
  AuthUser,
  BackupInfo,
  CategorySummary,
  FeedInCompensation,
  FeedInCompensationProjection,
  MessageResponse,
  Meter,
  MeterTypeInfo,
  Reading,
  TariffPeriod,
  WastewaterCosts,
  YearlyProjection,
} from '../../types';

// Module-level API mocks used by the smoke tests. Every function that a route
// component can call is mocked here so that no network request is ever
// attempted during tests. The default implementations resolve to empty or
// minimal data, which lets the route components render their "empty" state.
// Tests can override a specific function via `vi.mocked(...)` before rendering.

export const METER_TYPE_INFO: MeterTypeInfo[] = [
  { value: 'gas', label: 'Gas', unit: 'm³' },
  { value: 'water_cold', label: 'Kaltwasser', unit: 'm³' },
  { value: 'water_garden', label: 'Gartenwasser', unit: 'm³' },
  { value: 'electricity_import', label: 'Strom Bezug', unit: 'kWh' },
  { value: 'electricity_export', label: 'Strom Einspeisung', unit: 'kWh' },
  { value: 'electricity_production', label: 'Strom Erzeugung', unit: 'kWh' },
];

export const metersApi = {
  getTypes: vi.fn<typeof clientApi.metersApi.getTypes>(),
  getAll: vi.fn<typeof clientApi.metersApi.getAll>(),
  getCurrent: vi.fn<typeof clientApi.metersApi.getCurrent>(),
  getById: vi.fn<typeof clientApi.metersApi.getById>(),
  create: vi.fn<typeof clientApi.metersApi.create>(),
  update: vi.fn<typeof clientApi.metersApi.update>(),
  delete: vi.fn<typeof clientApi.metersApi.delete>(),
  getReadings: vi.fn<typeof clientApi.metersApi.getReadings>(),
  getLastReading: vi.fn<typeof clientApi.metersApi.getLastReading>(),
};

export const readingsApi = {
  getAll: vi.fn<typeof clientApi.readingsApi.getAll>(),
  getById: vi.fn<typeof clientApi.readingsApi.getById>(),
  create: vi.fn<typeof clientApi.readingsApi.create>(),
  update: vi.fn<typeof clientApi.readingsApi.update>(),
  delete: vi.fn<typeof clientApi.readingsApi.delete>(),
};

export const tariffsApi = {
  getAll: vi.fn<typeof clientApi.tariffsApi.getAll>(),
  getById: vi.fn<typeof clientApi.tariffsApi.getById>(),
  create: vi.fn<typeof clientApi.tariffsApi.create>(),
  update: vi.fn<typeof clientApi.tariffsApi.update>(),
  delete: vi.fn<typeof clientApi.tariffsApi.delete>(),
  getUsage: vi.fn<typeof clientApi.tariffsApi.getUsage>(),
};

export const costsApi = {
  getYearsOverview: vi.fn<typeof clientApi.costsApi.getYearsOverview>(),
  getYearlyProjection: vi.fn<typeof clientApi.costsApi.getYearlyProjection>(),
  getWastewaterCosts: vi.fn<typeof clientApi.costsApi.getWastewaterCosts>(),
  getAdvancePaymentDiffByCategory: vi.fn<typeof clientApi.costsApi.getAdvancePaymentDiffByCategory>(),
  getConsumptionTimeseries: vi.fn<typeof clientApi.costsApi.getConsumptionTimeseries>(),
  getCategorySummary: vi.fn<typeof clientApi.costsApi.getCategorySummary>(),
};

export const electricityApi = {
  getFeedInCompensation: vi.fn<typeof clientApi.electricityApi.getFeedInCompensation>(),
  getFeedInCompensationProjection: vi.fn<typeof clientApi.electricityApi.getFeedInCompensationProjection>(),
};

export const advancePaymentsApi = {
  getAll: vi.fn<typeof advancePaymentsApiModule.advancePaymentsApi.getAll>(),
  getById: vi.fn<typeof advancePaymentsApiModule.advancePaymentsApi.getById>(),
  create: vi.fn<typeof advancePaymentsApiModule.advancePaymentsApi.create>(),
  update: vi.fn<typeof advancePaymentsApiModule.advancePaymentsApi.update>(),
  delete: vi.fn<typeof advancePaymentsApiModule.advancePaymentsApi.delete>(),
};

export const backupApi = {
  getInfo: vi.fn<typeof clientApi.backupApi.getInfo>(),
  downloadDump: vi.fn<typeof clientApi.backupApi.downloadDump>(),
  restore: vi.fn<typeof clientApi.backupApi.restore>(),
};

export const metaApi = {
  getMeta: vi.fn<typeof clientApi.metaApi.getMeta>(),
};

export const AUTH_USER: AuthUser = {
  id: 1,
  username: 'testadmin',
  role: 'admin',
  totp_enabled: false,
};

export const authApi = {
  login: vi.fn<typeof clientApi.authApi.login>(),
  logout: vi.fn<typeof clientApi.authApi.logout>(),
  me: vi.fn<typeof clientApi.authApi.me>(),
  changePassword: vi.fn<typeof clientApi.authApi.changePassword>(),
  getTotpStatus: vi.fn<typeof clientApi.authApi.getTotpStatus>(),
  startTotpSetup: vi.fn<typeof clientApi.authApi.startTotpSetup>(),
  enableTotp: vi.fn<typeof clientApi.authApi.enableTotp>(),
  disableTotp: vi.fn<typeof clientApi.authApi.disableTotp>(),
};

export const ADMIN_USER_SELF: AdminUser = {
  id: 1,
  username: 'testadmin',
  role: 'admin',
  is_active: true,
  totp_enabled: false,
  created_at: '2024-01-01T00:00:00Z',
};

export const ADMIN_USER_OTHER: AdminUser = {
  id: 2,
  username: 'bob',
  role: 'user',
  is_active: true,
  totp_enabled: true,
  created_at: '2024-02-01T00:00:00Z',
};

export const adminApi = {
  listUsers: vi.fn<typeof clientApi.adminApi.listUsers>(),
  createUser: vi.fn<typeof clientApi.adminApi.createUser>(),
  updateUser: vi.fn<typeof clientApi.adminApi.updateUser>(),
};

export const BACKUP_INFO: BackupInfo = {
  db_revision: '3d6f19fc27d2',
  head_revision: '3d6f19fc27d2',
  pg_version: '16.4',
  app_version: '0.1.0',
};

export const APP_META: AppMeta = {
  app_version: '0.2.0',
  git_commit: '3d6f19fc27d2',
};

const DEFAULT_METER: Meter = {
  id: 1,
  meter_type: 'gas',
  label: 'Test Zähler',
  meter_number: null,
  unit: 'm³',
  created_at: '2024-01-01T00:00:00Z',
  replaces_meter_id: null,
};

const DEFAULT_READING: Reading = {
  id: 1,
  meter_id: 1,
  value: '0',
  reading_date: '2024-01-01',
  note: null,
  created_at: '2024-01-01T00:00:00Z',
};

const DEFAULT_TARIFF: TariffPeriod = {
  id: 1,
  meter_id: 1,
  tariff_kind: 'consumption',
  valid_from: '2024-01-01',
  valid_to: null,
  price_per_unit: '0',
  base_fee_monthly: null,
  metering_fee_monthly: null,
  gas_z_zahl: null,
  gas_brennwert: null,
  eeg_tier1_rate: null,
  eeg_tier2_rate: null,
  metering_point_fee_yearly: null,
  comment: null,
  created_at: '2024-01-01T00:00:00Z',
};

const DEFAULT_PROJECTION: YearlyProjection = {
  meter_id: 1,
  year: 2024,
  unit: 'm³',
  as_of_date: '2024-12-31',
  actual_consumption_to_date: null,
  projected_annual_consumption: null,
  projected_meter_reading_end_of_year: null,
  start_reading_value: null,
  start_reading_date: null,
  basis: 'insufficient_data',
  actual_cost_to_date: null,
  projected_annual_cost: null,
  message: null,
};

const DEFAULT_WASTEWATER: WastewaterCosts = {
  water_cold_meter_id: 1,
  water_garden_meter_id: null,
  from_date: '2024-01-01',
  to_date: '2024-12-31',
  cold_consumption: '0',
  garden_consumption: '0',
  wastewater_consumption: '0',
  unit: 'm³',
  price_per_unit: '0',
  base_fee_total: '0',
  total_cost: '0',
};

const DEFAULT_CATEGORY_SUMMARY: CategorySummary = {
  from_date: '2024-01-01',
  to_date: '2024-12-31',
  electricity: null,
  water: null,
  wastewater: null,
  gas: null,
};

const DEFAULT_FEED_IN: FeedInCompensation = {
  production_meter_id: 1,
  export_meter_id: 2,
  from_date: '2024-01-01',
  to_date: '2024-12-31',
  production_consumption: '0',
  export_consumption: '0',
  self_consumption: '0',
  tier1_kwh: '0',
  tier2_kwh: '0',
  total_compensation: '0',
  gross_compensation: '0',
  metering_point_fee_deducted: '0',
};

const DEFAULT_FEED_IN_PROJECTION: FeedInCompensationProjection = {
  production_meter_id: 1,
  export_meter_id: 2,
  year: 2024,
  production_consumption: null,
  export_consumption: null,
  self_consumption: null,
  tier1_kwh: null,
  tier2_kwh: null,
  total_compensation: null,
  basis: 'insufficient_data',
  message: null,
};

const DEFAULT_ADVANCE_PAYMENT: AdvancePayment = {
  id: 1,
  category: 'gas',
  meter_id: 1,
  water_cold_meter_id: null,
  water_garden_meter_id: null,
  valid_from: '2024-01-01',
  valid_to: null,
  monthly_amount: '0',
  comment: null,
  created_at: '2024-01-01T00:00:00Z',
};

const DEFAULT_MESSAGE: MessageResponse = { message: 'Erfolgreich gelöscht.' };

// Resets all mocks to their default implementations. Called in a global
// beforeEach (see setup.ts) so tests are isolated from each other.
export function resetApiMocks(): void {
  metersApi.getTypes.mockResolvedValue(METER_TYPE_INFO);
  metersApi.getAll.mockResolvedValue([]);
  metersApi.getCurrent.mockResolvedValue([]);
  metersApi.getById.mockResolvedValue(DEFAULT_METER);
  metersApi.create.mockResolvedValue(DEFAULT_METER);
  metersApi.update.mockResolvedValue(DEFAULT_METER);
  metersApi.delete.mockResolvedValue(DEFAULT_MESSAGE);
  metersApi.getReadings.mockResolvedValue([]);
  metersApi.getLastReading.mockResolvedValue(null);

  readingsApi.getAll.mockResolvedValue([]);
  readingsApi.getById.mockResolvedValue(DEFAULT_READING);
  readingsApi.create.mockResolvedValue(DEFAULT_READING);
  readingsApi.update.mockResolvedValue(DEFAULT_READING);
  readingsApi.delete.mockResolvedValue(DEFAULT_MESSAGE);

  tariffsApi.getAll.mockResolvedValue([]);
  tariffsApi.getById.mockResolvedValue(DEFAULT_TARIFF);
  tariffsApi.create.mockResolvedValue(DEFAULT_TARIFF);
  tariffsApi.update.mockResolvedValue(DEFAULT_TARIFF);
  tariffsApi.delete.mockResolvedValue(DEFAULT_MESSAGE);
  tariffsApi.getUsage.mockResolvedValue({
    tariff_id: 1,
    meter_id: 1,
    reading_count: 0,
    first_reading_date: null,
    last_reading_date: null,
    in_use: false,
  });

  costsApi.getYearsOverview.mockResolvedValue([]);
  costsApi.getYearlyProjection.mockResolvedValue(DEFAULT_PROJECTION);
  costsApi.getWastewaterCosts.mockResolvedValue(DEFAULT_WASTEWATER);
  costsApi.getAdvancePaymentDiffByCategory.mockResolvedValue(null);
  costsApi.getConsumptionTimeseries.mockResolvedValue([]);
  costsApi.getCategorySummary.mockResolvedValue(DEFAULT_CATEGORY_SUMMARY);

  electricityApi.getFeedInCompensation.mockResolvedValue(DEFAULT_FEED_IN);
  electricityApi.getFeedInCompensationProjection.mockResolvedValue(DEFAULT_FEED_IN_PROJECTION);

  advancePaymentsApi.getAll.mockResolvedValue([]);
  advancePaymentsApi.getById.mockResolvedValue(DEFAULT_ADVANCE_PAYMENT);
  advancePaymentsApi.create.mockResolvedValue(DEFAULT_ADVANCE_PAYMENT);
  advancePaymentsApi.update.mockResolvedValue(DEFAULT_ADVANCE_PAYMENT);
  advancePaymentsApi.delete.mockResolvedValue(DEFAULT_MESSAGE);

  backupApi.getInfo.mockResolvedValue(BACKUP_INFO);
  backupApi.downloadDump.mockResolvedValue({
    blob: new Blob(['-- BACKUP-META {}\n'], { type: 'application/sql' }),
    filename: '2026-10-23_3d6f19fc27d2_energy_data_backup.sql',
  });
  backupApi.restore.mockResolvedValue({
    message: 'Datenbank erfolgreich wiederhergestellt.',
    dump_revision: BACKUP_INFO.db_revision,
    upgraded_to: '',
  });

  metaApi.getMeta.mockResolvedValue(APP_META);

  authApi.login.mockResolvedValue(AUTH_USER);
  authApi.logout.mockResolvedValue(undefined);
  authApi.me.mockResolvedValue(AUTH_USER);
  authApi.changePassword.mockResolvedValue(undefined);
  authApi.getTotpStatus.mockResolvedValue({ enabled: false, pending_setup: false });
  authApi.startTotpSetup.mockResolvedValue({ secret: 'JBSWY3DPEHPK3PXP', otpauth_url: 'otpauth://totp/Energy%20Tracker:testadmin' });
  authApi.enableTotp.mockResolvedValue({ enabled: true, pending_setup: false });
  authApi.disableTotp.mockResolvedValue({ enabled: false, pending_setup: false });

  adminApi.listUsers.mockResolvedValue([ADMIN_USER_SELF, ADMIN_USER_OTHER]);
  adminApi.createUser.mockResolvedValue(ADMIN_USER_OTHER);
  adminApi.updateUser.mockResolvedValue(ADMIN_USER_OTHER);
}
