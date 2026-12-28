import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { renderWithProviders } from './utils';
import AdvancePaymentForm from '../pages/AdvancePaymentForm';
import { advancePaymentsApi, metersApi } from './mocks/api';
import type { Meter } from '../types';

const TEST_METERS: Meter[] = [
  {
    id: 1,
    meter_type: 'gas',
    label: 'Gas-Hauptzähler',
    meter_number: null,
    unit: 'm³',
    created_at: '2024-01-01T00:00:00Z',
    replaces_meter_id: null,
  },
  {
    id: 2,
    meter_type: 'water_cold',
    label: 'Kaltwasser-Hauptzähler',
    meter_number: null,
    unit: 'm³',
    created_at: '2024-01-01T00:00:00Z',
    replaces_meter_id: null,
  },
  {
    id: 3,
    meter_type: 'water_garden',
    label: 'Gartenwasserzähler',
    meter_number: null,
    unit: 'm³',
    created_at: '2024-01-01T00:00:00Z',
    replaces_meter_id: null,
  },
];

describe('AdvancePaymentForm payload construction', () => {
  beforeEach(() => {
    vi.mocked(metersApi.getAll).mockResolvedValue(TEST_METERS);
  });

  const renderPage = () => renderWithProviders(<AdvancePaymentForm />);
  const submitButton = () =>
    screen.getByRole('button', { name: 'Abschlagszahlung hinzufügen' });

  it('submits a gas payment with Decimal strings and optional fields', async () => {
    renderPage();
    await waitFor(() => expect(screen.getByLabelText('Gas-Zähler *')).toHaveValue('1'));

    fireEvent.change(screen.getByLabelText('Gültig ab *'), {
      target: { value: '2026-01-01' },
    });
    fireEvent.change(screen.getByLabelText('Gültig bis (optional)'), {
      target: { value: '2026-12-31' },
    });
    fireEvent.change(screen.getByLabelText('Monatlicher Betrag (€) *'), {
      target: { value: '80.25' },
    });
    fireEvent.change(screen.getByLabelText('Anbieter / Kommentar'), {
      target: { value: 'Stadtwerke Musterstadt' },
    });
    fireEvent.click(submitButton());

    await waitFor(() => expect(advancePaymentsApi.create).toHaveBeenCalledTimes(1));
    expect(advancePaymentsApi.create).toHaveBeenCalledWith({
      category: 'gas',
      meter_id: 1,
      water_cold_meter_id: null,
      water_garden_meter_id: null,
      valid_from: '2026-01-01',
      valid_to: '2026-12-31',
      monthly_amount: '80.25',
      comment: 'Stadtwerke Musterstadt',
    });
  });

  it('submits wastewater meter IDs separately and omits an empty valid_to', async () => {
    renderPage();
    await waitFor(() => expect(screen.getByLabelText('Gas-Zähler *')).toHaveValue('1'));

    fireEvent.change(screen.getByLabelText('Kategorie *'), {
      target: { value: 'wastewater' },
    });
    await waitFor(() =>
      expect(screen.getByLabelText('Kaltwasserzähler *')).toHaveValue('2'),
    );
    fireEvent.change(screen.getByLabelText('Gartenwasserzähler'), {
      target: { value: '3' },
    });
    fireEvent.change(screen.getByLabelText('Gültig ab *'), {
      target: { value: '2026-02-01' },
    });
    fireEvent.change(screen.getByLabelText('Monatlicher Betrag (€) *'), {
      target: { value: '45.10' },
    });
    fireEvent.click(submitButton());

    await waitFor(() => expect(advancePaymentsApi.create).toHaveBeenCalledTimes(1));
    expect(advancePaymentsApi.create).toHaveBeenCalledWith({
      category: 'wastewater',
      meter_id: null,
      water_cold_meter_id: 2,
      water_garden_meter_id: 3,
      valid_from: '2026-02-01',
      monthly_amount: '45.10',
      comment: null,
    });
  });
});
