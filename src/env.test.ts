import { afterEach, describe, expect, it, vi } from 'vitest';
import { getRuntimeEnv } from './env';

describe('getRuntimeEnv', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    delete window.__ENV__;
  });

  it('prefers non-empty window.__ENV__ values over import.meta.env', () => {
    vi.stubEnv('VITE_API_URL', 'https://build.example.com');
    window.__ENV__ = {
      VITE_API_URL: 'https://runtime.example.com',
    };

    expect(getRuntimeEnv('VITE_API_URL')).toBe('https://runtime.example.com');
  });

  it('falls back to import.meta.env when window.__ENV__ value is empty or missing', () => {
    vi.stubEnv('VITE_COGNITO_AUTHORITY', 'https://cognito.example.com');
    window.__ENV__ = {
      VITE_COGNITO_AUTHORITY: '',
    };

    expect(getRuntimeEnv('VITE_COGNITO_AUTHORITY')).toBe('https://cognito.example.com');
  });

  it('returns undefined when neither runtime nor build-time value is set', () => {
    vi.stubEnv('VITE_COGNITO_CLIENT_ID', '');
    window.__ENV__ = {};
    expect(getRuntimeEnv('VITE_COGNITO_CLIENT_ID')).toBeUndefined();
  });
});
