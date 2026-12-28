import { useEffect, useState } from 'react';
import { getApiErrorMessage } from '../api/errors';
import { metersApi } from '../api/client';
import { MeterType, MeterTypeInfo } from '../types';

// Module-level cache: meter types are static, so they are fetched once
// per session and reused across all components.
let cachedTypes: MeterTypeInfo[] | null = null;

export interface UseMeterTypesResult {
  meterTypes: MeterTypeInfo[];
  error: string | null;
}

export const useMeterTypes = (): UseMeterTypesResult => {
  const [meterTypes, setMeterTypes] = useState<MeterTypeInfo[]>(
    cachedTypes ?? []
  );
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (cachedTypes) {
      return;
    }

    let active = true;
    metersApi
      .getTypes()
      .then((data) => {
        cachedTypes = data;
        if (active) {
          setMeterTypes(data);
          setError(null);
        }
      })
      .catch((err: unknown) => {
        if (active) {
          setError(getApiErrorMessage(err, 'Fehler beim Laden der Zählertypen.'));
        }
      });

    return () => {
      active = false;
    };
  }, []);

  return { meterTypes, error };
};

// German display label for a meter type; falls back to the raw value
// while types are still loading or if the request failed.
export const meterTypeLabel = (
  meterTypes: MeterTypeInfo[],
  value: MeterType
): string => meterTypes.find((type) => type.value === value)?.label ?? value;
