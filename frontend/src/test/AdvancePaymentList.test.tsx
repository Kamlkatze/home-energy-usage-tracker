import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { renderWithProviders } from './utils';
import AdvancePaymentList from '../pages/AdvancePaymentList';
import { advancePaymentsApi, metersApi } from './mocks/api';
import type { AdvancePayment, Meter } from '../types';

const GAS_METER: Meter = {
  id: 1,
  meter_type: 'gas',
  label: 'Gas-Hauptzähler',
  meter_number: null,
  unit: 'm³',
  created_at: '2024-01-01T00:00:00Z',
  replaces_meter_id: null,
};

const GAS_PAYMENT: AdvancePayment = {
  id: 7,
  category: 'gas',
  meter_id: 1,
  water_cold_meter_id: null,
  water_garden_meter_id: null,
  valid_from: '2026-01-01',
  valid_to: '2026-12-31',
  monthly_amount: '80.25',
  comment: 'Stadtwerke Musterstadt',
  created_at: '2025-12-01T00:00:00Z',
};

describe('AdvancePaymentList payload construction', () => {
  beforeEach(() => {
    vi.mocked(advancePaymentsApi.getAll).mockResolvedValue([GAS_PAYMENT]);
    vi.mocked(metersApi.getAll).mockResolvedValue([GAS_METER]);
  });

  it('sends Decimal strings and null when optional edit fields are cleared', async () => {
    renderWithProviders(<AdvancePaymentList />);

    const amountCell = await screen.findByText('80.25 €');
    const row = amountCell.closest('tr');
    expect(row).not.toBeNull();
    fireEvent.click(within(row!).getByRole('button'));

    expect(
      await screen.findByRole('heading', { name: 'Abschlagszahlung bearbeiten' }),
    ).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Gültig ab *'), {
      target: { value: '2026-02-01' },
    });
    fireEvent.change(screen.getByLabelText('Gültig bis'), {
      target: { value: '' },
    });
    fireEvent.change(screen.getByLabelText('Monatlicher Betrag (€) *'), {
      target: { value: '91.35' },
    });
    fireEvent.change(screen.getByLabelText('Anbieter / Kommentar'), {
      target: { value: '' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Speichern' }));

    await waitFor(() => expect(advancePaymentsApi.update).toHaveBeenCalledTimes(1));
    expect(advancePaymentsApi.update).toHaveBeenCalledWith(7, {
      valid_from: '2026-02-01',
      valid_to: null,
      monthly_amount: '91.35',
      comment: null,
    });
    await waitFor(() =>
      expect(
        screen.queryByRole('heading', { name: 'Abschlagszahlung bearbeiten' }),
      ).not.toBeInTheDocument(),
    );
  });
});
