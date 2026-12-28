import { describe, expect, it } from 'vitest';
import { AxiosError } from 'axios';
import type { AxiosResponse } from 'axios';
import {
  getApiErrorDetail,
  getApiErrorMessage,
  hasApiStatus,
} from '../api/errors';

const FALLBACK = 'Deutsche Fallback-Meldung';

function axiosErrorWithDetail(detail: unknown, status = 422): AxiosError {
  return new AxiosError(
    `Request failed with status code ${status}`,
    AxiosError.ERR_BAD_RESPONSE,
    undefined,
    undefined,
    {
      data: { detail },
      status,
      statusText: 'Error',
      headers: {},
      config: { headers: {} },
    } as unknown as AxiosResponse,
  );
}

describe('API error helpers', () => {
  it('returns a nonempty string detail from Axios and Axios-like errors', () => {
    const axiosError = axiosErrorWithDetail('Serverdetails', 400);
    const plainError = { response: { data: { detail: 'Mock-Details' } } };

    expect(getApiErrorDetail(axiosError)).toBe('Serverdetails');
    expect(getApiErrorMessage(axiosError, FALLBACK)).toBe('Serverdetails');
    expect(getApiErrorMessage(plainError, FALLBACK)).toBe('Mock-Details');
  });

  it('keeps an ordinary network Error message when no HTTP response exists', () => {
    expect(getApiErrorMessage(new Error('Network Error'), FALLBACK)).toBe('Network Error');
  });

  it('uses the fallback for an empty string detail', () => {
    expect(getApiErrorMessage(axiosErrorWithDetail(''), FALLBACK)).toBe(FALLBACK);
  });

  it('does not render FastAPI validation arrays or a generic Axios message', () => {
    const error = axiosErrorWithDetail([{ loc: ['body', 'value'], msg: 'Invalid' }]);

    expect(getApiErrorDetail(error)).toBeNull();
    expect(getApiErrorMessage(error, FALLBACK)).toBe(FALLBACK);
  });

  it('does not render object details as text', () => {
    const error = axiosErrorWithDetail({ message: 'Nur intern strukturiert' });

    expect(getApiErrorDetail(error)).toBeNull();
    expect(getApiErrorMessage(error, FALLBACK)).toBe(FALLBACK);
  });

  it('uses the fallback for unexpected rejection values', () => {
    expect(getApiErrorMessage(null, FALLBACK)).toBe(FALLBACK);
    expect(getApiErrorMessage('failed', FALLBACK)).toBe(FALLBACK);
    expect(getApiErrorMessage({ response: { data: null } }, FALLBACK)).toBe(FALLBACK);
  });

  it('matches HTTP status codes without unsafe property access', () => {
    const error = axiosErrorWithDetail('Not found', 404);

    expect(hasApiStatus(error, 404)).toBe(true);
    expect(hasApiStatus(error, 500)).toBe(false);
    expect(hasApiStatus({ response: { status: 404 } }, 404)).toBe(true);
    expect(hasApiStatus(null, 404)).toBe(false);
    expect(hasApiStatus(new Error('Network Error'), 404)).toBe(false);
  });
});
