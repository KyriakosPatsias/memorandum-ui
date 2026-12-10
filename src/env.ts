export interface RuntimeEnv {
  VITE_API_URL?: string;
  VITE_COGNITO_AUTHORITY?: string;
  VITE_COGNITO_CLIENT_ID?: string;
  VITE_COGNITO_REDIRECT_URI?: string;
  VITE_GEMINI_API_KEY?: string;
}

declare global {
  interface Window {
    __ENV__?: RuntimeEnv;
  }
}

export function getRuntimeEnv<K extends keyof RuntimeEnv>(key: K): string | undefined {
  const runtimeValue = typeof window !== 'undefined' ? window.__ENV__?.[key] : undefined;
  if (runtimeValue !== undefined && runtimeValue !== '') {
    return runtimeValue;
  }

  const buildValue = (import.meta.env as Record<string, string | undefined> | undefined)?.[key];
  if (buildValue !== undefined && buildValue !== '') {
    return buildValue;
  }

  return undefined;
}
