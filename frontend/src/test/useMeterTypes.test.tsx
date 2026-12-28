import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderHook, screen, waitFor } from '@testing-library/react';
import { renderWithProviders } from './utils';

const METER_TYPES = [
  { value: 'gas' as const, label: 'Gas', unit: 'm³' },
  { value: 'water_cold' as const, label: 'Kaltwasser', unit: 'm³' },
];

async function importHook(getTypes: ReturnType<typeof vi.fn>) {
  vi.doMock('../api/client', () => ({
    metersApi: { getTypes },
  }));
  return (await import('../hooks/useMeterTypes')).useMeterTypes;
}

describe('useMeterTypes', () => {
  beforeEach(() => {
    // The production hook intentionally caches static types at module level.
    // Reset only the test module registry so each case starts with an empty cache.
    vi.resetModules();
  });

  it('exposes a string API detail as its error state', async () => {
    const getTypes = vi.fn().mockRejectedValue({
      response: { data: { detail: 'Zählertypen sind derzeit nicht verfügbar' } },
    });
    const useMeterTypes = await importHook(getTypes);
    const { result } = renderHook(() => useMeterTypes());

    await waitFor(() =>
      expect(result.current.error).toBe('Zählertypen sind derzeit nicht verfügbar'),
    );
    expect(result.current.meterTypes).toEqual([]);
  });

  it('uses the German fallback for a FastAPI validation array', async () => {
    const getTypes = vi.fn().mockRejectedValue({
      response: {
        data: { detail: [{ loc: ['query'], msg: 'Invalid request' }] },
      },
    });
    const useMeterTypes = await importHook(getTypes);
    const { result } = renderHook(() => useMeterTypes());

    await waitFor(() =>
      expect(result.current.error).toBe('Fehler beim Laden der Zählertypen.'),
    );
    expect(result.current.error).not.toContain('Invalid request');
  });

  it('reuses successfully loaded types without another request', async () => {
    const getTypes = vi.fn().mockResolvedValue(METER_TYPES);
    const useMeterTypes = await importHook(getTypes);
    const first = renderHook(() => useMeterTypes());

    await waitFor(() => expect(first.result.current.meterTypes).toEqual(METER_TYPES));
    first.unmount();

    const second = renderHook(() => useMeterTypes());
    expect(second.result.current.meterTypes).toEqual(METER_TYPES);
    expect(second.result.current.error).toBeNull();
    expect(getTypes).toHaveBeenCalledTimes(1);
  });

  it('displays the validation-array fallback in a meter form consumer', async () => {
    const getTypes = vi.fn().mockRejectedValue({
      response: {
        data: { detail: [{ loc: ['body'], msg: 'Invalid request' }] },
      },
    });
    const getAll = vi.fn().mockResolvedValue([]);
    vi.doMock('../api/client', () => ({
      metersApi: { getTypes, getAll },
    }));
    const { default: MeterForm } = await import('../pages/MeterForm');

    renderWithProviders(<MeterForm />);

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Fehler beim Laden der Zählertypen.',
    );
    expect(screen.queryByText(/Invalid request/)).not.toBeInTheDocument();
  });
});
