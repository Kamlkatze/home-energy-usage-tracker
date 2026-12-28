import { describe, expect, it, vi } from 'vitest';
import { AxiosError } from 'axios';
import type { AxiosResponse } from 'axios';
import type {
  AdvancePaymentDiffByCategory,
  CategorySummary,
  ConsumptionTimeseriesItem,
  FeedInCompensation,
  FeedInCompensationProjection,
  MessageResponse,
  Meter,
  MeterCreateData,
  Reading,
  ReadingCreateData,
  TariffPeriod,
  TariffPeriodCreateData,
  TariffUsage,
  WastewaterCosts,
  YearlyProjection,
  YearsOverviewItem,
} from '../types';
import {
  costsApi,
  electricityApi,
  metersApi,
  metaApi,
  readingsApi,
  tariffsApi,
} from '../api/client';

// setup.ts globally mocks ../api/client so route components never hit the
// network. These unit tests exercise the REAL client implementation instead,
// so the global mock is disabled for this file and only the axios module is
// mocked (its create() factory returns a shared instance whose HTTP verbs are
// vi.fn()s the tests can drive).
vi.unmock('../api/client');

const { mockAxiosInstance } = vi.hoisted(() => ({
  mockAxiosInstance: {
    get: vi.fn(),
    post: vi.fn(),
    put: vi.fn(),
    delete: vi.fn(),
    // The real client registers response interceptors (401 handling) on
    // module load; the tests only need the registration to be a no-op.
    interceptors: {
      request: { use: vi.fn() },
      response: { use: vi.fn() },
    },
  },
}));

vi.mock('axios', async () => {
  const actual = await vi.importActual<typeof import('axios')>('axios');
  return {
    ...actual,
    default: {
      ...actual.default,
      create: vi.fn(() => mockAxiosInstance),
    },
  };
});

// Helper to build a realistic AxiosError for a given HTTP status code.
const httpError = (status: number): AxiosError =>
  new AxiosError(
    `Request failed with status code ${status}`,
    AxiosError.ERR_BAD_RESPONSE,
    undefined,
    undefined,
    {
      data: { detail: 'boom' },
      status,
      statusText: 'Error',
      headers: {},
      config: { headers: {} },
    } as unknown as AxiosResponse,
  );

const MOCK_METER: Meter = {
  id: 1,
  meter_type: 'gas',
  label: 'Gas-Hauptzähler',
  meter_number: '123456789',
  unit: 'm³',
  created_at: '2024-01-01T00:00:00Z',
  replaces_meter_id: null,
};

const MOCK_READING: Reading = {
  id: 3,
  meter_id: 1,
  value: '123.400',
  reading_date: '2024-01-01',
  note: null,
  created_at: '2024-01-01T00:00:00Z',
};

const MOCK_TARIFF: TariffPeriod = {
  id: 5,
  meter_id: 1,
  tariff_kind: 'consumption',
  valid_from: '2024-01-01',
  valid_to: null,
  price_per_unit: '0.30',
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

const MOCK_PROJECTION: YearlyProjection = {
  meter_id: 3,
  year: 2024,
  unit: 'kWh',
  as_of_date: '2024-12-31',
  actual_consumption_to_date: '100.000',
  projected_annual_consumption: '1200.000',
  projected_meter_reading_end_of_year: '1300.000',
  start_reading_value: '100.000',
  start_reading_date: '2024-01-01',
  basis: 'linear_from_first_reading_of_year',
  actual_cost_to_date: '30.00',
  projected_annual_cost: '360.00',
  message: null,
};

const MOCK_WASTEWATER: WastewaterCosts = {
  water_cold_meter_id: 1,
  water_garden_meter_id: null,
  from_date: '2024-01-01',
  to_date: '2024-12-31',
  cold_consumption: '10.000',
  garden_consumption: '0.000',
  wastewater_consumption: '10.000',
  unit: 'm³',
  price_per_unit: '2.00',
  base_fee_total: '12.00',
  total_cost: '32.00',
};

const MOCK_DIFF: AdvancePaymentDiffByCategory = {
  meter_id: 3,
  year: 2024,
  category: 'gas',
  estimated_or_actual_cost: '1200.00',
  cost_basis: 'actual',
  total_advance_payments: '1000.00',
  difference: '200.00',
  message: null,
};

const MOCK_FEED_IN: FeedInCompensation = {
  production_meter_id: 1,
  export_meter_id: 2,
  from_date: '2024-01-01',
  to_date: '2024-12-31',
  production_consumption: '5000.000',
  export_consumption: '3000.000',
  self_consumption: '2000.000',
  tier1_kwh: '1500.000',
  tier2_kwh: '500.000',
  total_compensation: '1000.00',
  gross_compensation: '1010.00',
  metering_point_fee_deducted: '10.00',
};

const MOCK_FEED_IN_PROJECTION: FeedInCompensationProjection = {
  production_meter_id: 1,
  export_meter_id: 2,
  year: 2024,
  production_consumption: '5000.000',
  export_consumption: '3000.000',
  self_consumption: '2000.000',
  tier1_kwh: '1500.000',
  tier2_kwh: '500.000',
  total_compensation: '1000.00',
  basis: 'linear_from_first_reading_of_year',
  message: null,
};

const DELETE_MESSAGE: MessageResponse = { message: 'Deleted successfully' };

describe('metersApi', () => {
  it('getTypes returns the response data on success', async () => {
    const types = [{ value: 'gas', label: 'Gas', unit: 'm³' }];
    mockAxiosInstance.get.mockResolvedValue({ data: types });

    await expect(metersApi.getTypes()).resolves.toEqual(types);
    expect(mockAxiosInstance.get).toHaveBeenCalledWith('/api/meters/types');
  });

  it('getAll returns the response data on success', async () => {
    mockAxiosInstance.get.mockResolvedValue({ data: [MOCK_METER] });

    await expect(metersApi.getAll()).resolves.toEqual([MOCK_METER]);
    expect(mockAxiosInstance.get).toHaveBeenCalledWith('/api/meters/');
  });

  it('getCurrent returns the response data on success', async () => {
    mockAxiosInstance.get.mockResolvedValue({ data: [MOCK_METER] });

    await expect(metersApi.getCurrent()).resolves.toEqual([MOCK_METER]);
    expect(mockAxiosInstance.get).toHaveBeenCalledWith('/api/meters/current');
  });

  it('getById requests the meter-specific endpoint', async () => {
    mockAxiosInstance.get.mockResolvedValue({ data: MOCK_METER });

    await expect(metersApi.getById(7)).resolves.toEqual(MOCK_METER);
    expect(mockAxiosInstance.get).toHaveBeenCalledWith('/api/meters/7');
  });

  it('create posts the payload and resolves with the created meter', async () => {
    mockAxiosInstance.post.mockResolvedValue({ data: MOCK_METER });
    const payload: MeterCreateData = { meter_type: 'gas', label: 'Neuer Zähler' };

    await expect(metersApi.create(payload)).resolves.toEqual(MOCK_METER);
    expect(mockAxiosInstance.post).toHaveBeenCalledWith(
      '/api/meters/',
      payload,
    );
  });

  it('update puts the payload to the meter-specific endpoint', async () => {
    mockAxiosInstance.put.mockResolvedValue({ data: MOCK_METER });
    const payload = { label: 'Umbenannt' };

    await expect(metersApi.update(7, payload)).resolves.toEqual(MOCK_METER);
    expect(mockAxiosInstance.put).toHaveBeenCalledWith(
      '/api/meters/7',
      payload,
    );
  });

  it('delete calls the meter-specific endpoint', async () => {
    mockAxiosInstance.delete.mockResolvedValue({ data: DELETE_MESSAGE });

    await expect(metersApi.delete(7)).resolves.toEqual(DELETE_MESSAGE);
    expect(mockAxiosInstance.delete).toHaveBeenCalledWith('/api/meters/7');
  });

  it('getReadings requests the readings endpoint for the meter', async () => {
    const readings: Reading[] = [{ ...MOCK_READING, id: 1, meter_id: 7 }];
    mockAxiosInstance.get.mockResolvedValue({ data: readings });

    await expect(metersApi.getReadings(7)).resolves.toEqual(readings);
    expect(mockAxiosInstance.get).toHaveBeenCalledWith('/api/meters/7/readings');
  });

  it('getLastReading returns the last reading when readings exist', async () => {
    const readings = [
      { id: 1, meter_id: 7, value: '100', reading_date: '2024-01-01', note: null, created_at: '2024-01-01T00:00:00Z' },
      { id: 2, meter_id: 7, value: '150', reading_date: '2024-02-01', note: null, created_at: '2024-02-01T00:00:00Z' },
    ];
    mockAxiosInstance.get.mockResolvedValue({ data: readings });

    await expect(metersApi.getLastReading(7)).resolves.toEqual(readings[1]);
  });

  it('getLastReading returns null when no readings exist', async () => {
    mockAxiosInstance.get.mockResolvedValue({ data: [] });

    await expect(metersApi.getLastReading(7)).resolves.toBeNull();
  });

  it('propagates a 500 HTTP error from the server', async () => {
    mockAxiosInstance.get.mockRejectedValue(httpError(500));

    await expect(metersApi.getAll()).rejects.toMatchObject({
      response: { status: 500 },
    });
  });

  it('propagates a network error (non-Axios error)', async () => {
    mockAxiosInstance.get.mockRejectedValue(new Error('Network Error'));

    await expect(metersApi.getAll()).rejects.toThrow('Network Error');
  });
});

describe('readingsApi', () => {
  it('getAll returns the response data on success', async () => {
    const readings: Reading[] = [MOCK_READING];
    mockAxiosInstance.get.mockResolvedValue({ data: readings });

    await expect(readingsApi.getAll()).resolves.toEqual(readings);
    expect(mockAxiosInstance.get).toHaveBeenCalledWith('/api/readings/');
  });

  it('getById requests the reading-specific endpoint', async () => {
    mockAxiosInstance.get.mockResolvedValue({ data: MOCK_READING });

    await expect(readingsApi.getById(3)).resolves.toEqual(MOCK_READING);
    expect(mockAxiosInstance.get).toHaveBeenCalledWith('/api/readings/3');
  });

  it('create posts the payload and resolves with the created reading', async () => {
    const payload: ReadingCreateData = {
      meter_id: 1,
      value: '123.4',
      reading_date: '2024-01-01',
      note: null,
    };
    const created = { ...MOCK_READING, id: 9, ...payload };
    mockAxiosInstance.post.mockResolvedValue({ data: created });

    await expect(readingsApi.create(payload)).resolves.toEqual(created);
    expect(mockAxiosInstance.post).toHaveBeenCalledWith(
      '/api/readings/',
      payload,
    );
  });

  it('update puts the payload to the reading-specific endpoint', async () => {
    const updated = { ...MOCK_READING, value: '200.000' };
    mockAxiosInstance.put.mockResolvedValue({ data: updated });

    await expect(
      readingsApi.update(3, { value: '200.000' }),
    ).resolves.toEqual(updated);
    expect(mockAxiosInstance.put).toHaveBeenCalledWith('/api/readings/3', {
      value: '200.000',
    });
  });

  it('delete calls the reading-specific endpoint', async () => {
    mockAxiosInstance.delete.mockResolvedValue({ data: DELETE_MESSAGE });

    await expect(readingsApi.delete(3)).resolves.toEqual(DELETE_MESSAGE);
    expect(mockAxiosInstance.delete).toHaveBeenCalledWith('/api/readings/3');
  });

  it('propagates a 400 HTTP error from create', async () => {
    mockAxiosInstance.post.mockRejectedValue(httpError(400));

    await expect(readingsApi.create({
      meter_id: 1,
      value: '123.4',
      reading_date: '2024-01-01',
    })).rejects.toMatchObject({
      response: { status: 400 },
    });
  });
});

describe('tariffsApi', () => {
  it('getAll returns the response data on success', async () => {
    mockAxiosInstance.get.mockResolvedValue({ data: [] });

    await expect(tariffsApi.getAll()).resolves.toEqual([]);
    expect(mockAxiosInstance.get).toHaveBeenCalledWith('/api/tariffs/');
  });

  it('getById requests the tariff-specific endpoint', async () => {
    const tariff = { ...MOCK_TARIFF, id: 4 };
    mockAxiosInstance.get.mockResolvedValue({ data: tariff });

    await expect(tariffsApi.getById(4)).resolves.toEqual(tariff);
    expect(mockAxiosInstance.get).toHaveBeenCalledWith('/api/tariffs/4');
  });

  it('create posts the payload and resolves with the created tariff', async () => {
    const payload: TariffPeriodCreateData = {
      meter_id: 1,
      valid_from: '2024-01-01',
      price_per_unit: '0.30',
    };
    const created = { ...MOCK_TARIFF, ...payload };
    mockAxiosInstance.post.mockResolvedValue({ data: created });

    await expect(tariffsApi.create(payload)).resolves.toEqual(created);
    expect(mockAxiosInstance.post).toHaveBeenCalledWith('/api/tariffs/', payload);
  });

  it('update puts the payload to the tariff-specific endpoint', async () => {
    const updated = { ...MOCK_TARIFF, comment: 'neu' };
    mockAxiosInstance.put.mockResolvedValue({ data: updated });

    await expect(tariffsApi.update(5, { comment: 'neu' })).resolves.toEqual(updated);
    expect(mockAxiosInstance.put).toHaveBeenCalledWith('/api/tariffs/5', {
      comment: 'neu',
    });
  });

  it('delete calls the tariff-specific endpoint', async () => {
    mockAxiosInstance.delete.mockResolvedValue({ data: DELETE_MESSAGE });

    await expect(tariffsApi.delete(5)).resolves.toEqual(DELETE_MESSAGE);
    expect(mockAxiosInstance.delete).toHaveBeenCalledWith('/api/tariffs/5');
  });

  it('getUsage requests the usage endpoint for the tariff', async () => {
    const usage: TariffUsage = {
      tariff_id: 5,
      meter_id: 1,
      reading_count: 2,
      first_reading_date: '2024-01-01',
      last_reading_date: '2024-02-01',
      in_use: true,
    };
    mockAxiosInstance.get.mockResolvedValue({ data: usage });

    await expect(tariffsApi.getUsage(5)).resolves.toEqual(usage);
    expect(mockAxiosInstance.get).toHaveBeenCalledWith('/api/tariffs/5/usage');
  });

  it('propagates a 500 HTTP error from delete', async () => {
    mockAxiosInstance.delete.mockRejectedValue(httpError(500));

    await expect(tariffsApi.delete(5)).rejects.toMatchObject({
      response: { status: 500 },
    });
  });
});

describe('costsApi', () => {
  it('getYearsOverview returns the response data on success', async () => {
    const overview: YearsOverviewItem[] = [{
      meter_id: 1,
      meter_label: 'Gas-Hauptzähler',
      meter_type: 'gas',
      unit: 'm³',
      years: [{ year: 2024, consumption: '100.000', cost: '300.00', cost_basis: 'actual' }],
    }];
    mockAxiosInstance.get.mockResolvedValue({ data: overview });

    await expect(costsApi.getYearsOverview()).resolves.toEqual(overview);
    expect(mockAxiosInstance.get).toHaveBeenCalledWith('/api/costs/years-overview');
  });

  it('getYearlyProjection sends meter_id and year as query params', async () => {
    mockAxiosInstance.get.mockResolvedValue({ data: MOCK_PROJECTION });

    await expect(costsApi.getYearlyProjection(3, 2024)).resolves.toEqual(MOCK_PROJECTION);
    expect(mockAxiosInstance.get).toHaveBeenCalledWith(
      '/api/costs/yearly-projection',
      { params: { meter_id: 3, year: 2024 } },
    );
  });

  it('getWastewaterCosts sends the required params without a garden meter', async () => {
    mockAxiosInstance.get.mockResolvedValue({ data: MOCK_WASTEWATER });

    await expect(
      costsApi.getWastewaterCosts(1, '2024-01-01', '2024-12-31'),
    ).resolves.toEqual(MOCK_WASTEWATER);
    expect(mockAxiosInstance.get).toHaveBeenCalledWith('/api/costs/wastewater/', {
      params: {
        water_cold_meter_id: 1,
        from: '2024-01-01',
        to: '2024-12-31',
      },
    });
  });

  it('getWastewaterCosts includes the garden meter param when provided', async () => {
    mockAxiosInstance.get.mockResolvedValue({
      data: { ...MOCK_WASTEWATER, water_garden_meter_id: 2 },
    });

    await costsApi.getWastewaterCosts(1, '2024-01-01', '2024-12-31', 2);
    expect(mockAxiosInstance.get).toHaveBeenCalledWith('/api/costs/wastewater/', {
      params: {
        water_cold_meter_id: 1,
        from: '2024-01-01',
        to: '2024-12-31',
        water_garden_meter_id: 2,
      },
    });
  });

  it('getAdvancePaymentDiffByCategory sends gas params with meter and as-of date', async () => {
    const diff = MOCK_DIFF;
    mockAxiosInstance.get.mockResolvedValue({ data: diff });

    await expect(
      costsApi.getAdvancePaymentDiffByCategory('gas', 2024, 3, undefined, undefined, '2024-12-31'),
    ).resolves.toEqual(diff);
    expect(mockAxiosInstance.get).toHaveBeenCalledWith(
      '/api/costs/advance-payment-diff-by-category',
      { params: { category: 'gas', year: 2024, meter_id: 3, as_of_date: '2024-12-31' } },
    );
  });

  it('getAdvancePaymentDiffByCategory sends both water meter params for wastewater', async () => {
    mockAxiosInstance.get.mockResolvedValue({
      data: { ...MOCK_DIFF, meter_id: 1, category: 'wastewater' },
    });

    await costsApi.getAdvancePaymentDiffByCategory('wastewater', 2024, undefined, 1, 2);
    expect(mockAxiosInstance.get).toHaveBeenCalledWith(
      '/api/costs/advance-payment-diff-by-category',
      {
        params: {
          category: 'wastewater',
          year: 2024,
          water_cold_meter_id: 1,
          water_garden_meter_id: 2,
        },
      },
    );
  });

  it('getAdvancePaymentDiffByCategory returns null on a 404 response', async () => {
    mockAxiosInstance.get.mockRejectedValue(httpError(404));

    await expect(
      costsApi.getAdvancePaymentDiffByCategory('gas', 2024, 3),
    ).resolves.toBeNull();
  });

  it('getAdvancePaymentDiffByCategory propagates non-404 HTTP errors', async () => {
    mockAxiosInstance.get.mockRejectedValue(httpError(500));

    await expect(
      costsApi.getAdvancePaymentDiffByCategory('gas', 2024, 3),
    ).rejects.toMatchObject({ response: { status: 500 } });
  });

  it('getAdvancePaymentDiffByCategory propagates network errors', async () => {
    mockAxiosInstance.get.mockRejectedValue(new Error('Network Error'));

    await expect(
      costsApi.getAdvancePaymentDiffByCategory('gas', 2024, 3),
    ).rejects.toThrow('Network Error');
  });

  it('getConsumptionTimeseries sends from/to params and returns the data', async () => {
    const items: ConsumptionTimeseriesItem[] = [{
      meter_id: 1,
      meter_label: 'Gas-Hauptzähler',
      meter_type: 'gas',
      unit: 'm³',
      points: [],
    }];
    mockAxiosInstance.get.mockResolvedValue({ data: items });

    await expect(
      costsApi.getConsumptionTimeseries('2024-01-01', '2024-12-31'),
    ).resolves.toEqual(items);
    expect(mockAxiosInstance.get).toHaveBeenCalledWith(
      '/api/costs/consumption-timeseries',
      { params: { from: '2024-01-01', to: '2024-12-31' } },
    );
  });

  it('getConsumptionTimeseries includes meter_type when provided', async () => {
    mockAxiosInstance.get.mockResolvedValue({ data: [] });

    await costsApi.getConsumptionTimeseries('2024-01-01', '2024-12-31', 'gas');
    expect(mockAxiosInstance.get).toHaveBeenCalledWith(
      '/api/costs/consumption-timeseries',
      { params: { from: '2024-01-01', to: '2024-12-31', meter_type: 'gas' } },
    );
  });

  it('getConsumptionTimeseries passes through an unexpected response shape unchanged', async () => {
    const unexpected = { not: 'an array' };
    mockAxiosInstance.get.mockResolvedValue({ data: unexpected });

    await expect(
      costsApi.getConsumptionTimeseries('2024-01-01', '2024-12-31'),
    ).resolves.toEqual(unexpected);
  });

  it('getCategorySummary sends from/to params and returns the data', async () => {
    const summary: CategorySummary = {
      from_date: '2024-01-01',
      to_date: '2024-12-31',
      electricity: null,
      water: null,
      wastewater: null,
      gas: null,
    };
    mockAxiosInstance.get.mockResolvedValue({ data: summary });

    await expect(
      costsApi.getCategorySummary('2024-01-01', '2024-12-31'),
    ).resolves.toEqual(summary);
    expect(mockAxiosInstance.get).toHaveBeenCalledWith(
      '/api/costs/category-summary',
      { params: { from: '2024-01-01', to: '2024-12-31' } },
    );
  });

  it('getCategorySummary propagates network errors', async () => {
    mockAxiosInstance.get.mockRejectedValue(new Error('Network Error'));

    await expect(
      costsApi.getCategorySummary('2024-01-01', '2024-12-31'),
    ).rejects.toThrow('Network Error');
  });
});

describe('electricityApi', () => {
  it('getFeedInCompensation sends the production/export meter ids and date range', async () => {
    const compensation = MOCK_FEED_IN;
    mockAxiosInstance.get.mockResolvedValue({ data: compensation });

    await expect(
      electricityApi.getFeedInCompensation(1, 2, '2024-01-01', '2024-12-31'),
    ).resolves.toEqual(compensation);
    expect(mockAxiosInstance.get).toHaveBeenCalledWith(
      '/api/electricity/feed-in-compensation',
      {
        params: {
          production_meter_id: 1,
          export_meter_id: 2,
          from: '2024-01-01',
          to: '2024-12-31',
        },
      },
    );
  });

  it('getFeedInCompensationProjection sends the meter ids and year', async () => {
    mockAxiosInstance.get.mockResolvedValue({ data: MOCK_FEED_IN_PROJECTION });

    await expect(
      electricityApi.getFeedInCompensationProjection(1, 2, 2024),
    ).resolves.toEqual(MOCK_FEED_IN_PROJECTION);
    expect(mockAxiosInstance.get).toHaveBeenCalledWith(
      '/api/electricity/feed-in-compensation-projection',
      {
        params: { production_meter_id: 1, export_meter_id: 2, year: 2024 },
      },
    );
  });

  it('propagates a 500 HTTP error from the server', async () => {
    mockAxiosInstance.get.mockRejectedValue(httpError(500));

    await expect(
      electricityApi.getFeedInCompensation(1, 2, '2024-01-01', '2024-12-31'),
    ).rejects.toMatchObject({ response: { status: 500 } });
  });
});

describe('metaApi', () => {
  it('getMeta returns the response data on success', async () => {
    const meta = { app_version: '0.2.0', git_commit: 'abc123def456' };
    mockAxiosInstance.get.mockResolvedValue({ data: meta });

    await expect(metaApi.getMeta()).resolves.toEqual(meta);
    expect(mockAxiosInstance.get).toHaveBeenCalledWith('/api/meta');
  });
});
