import { afterEach, describe, expect, it, vi } from 'vitest';
vi.mock('@/integrations/supabase/client', () => ({
  supabase: { auth: { getSession: vi.fn() } },
}));
import { supabase } from '@/integrations/supabase/client';

afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); vi.resetModules(); });

describe('deployed API requests', () => {
  it('uses the deployed backend URL and attaches the signed-in session', async () => {
    vi.stubEnv('VITE_API_BASE_URL', 'https://backend.example.com/');
    vi.mocked(supabase.auth.getSession).mockResolvedValue({ data: { session: { access_token: 'session-token' } }, error: null } as any);
    const fetch = vi.fn().mockResolvedValue(new Response('{}'));
    vi.stubGlobal('fetch', fetch);
    const { apiFetch } = await import('./api');
    await apiFetch('/assessment/generate', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' });
    const [url, options] = fetch.mock.calls[0];
    expect(url).toBe('https://backend.example.com/assessment/generate');
    expect(options.headers.get('Authorization')).toBe('Bearer session-token');
    expect(options.headers.get('Content-Type')).toBe('application/json');
    expect(options.body).toBe('{}');
  });

  it('does not send an invalid bearer token when signed out', async () => {
    vi.mocked(supabase.auth.getSession).mockResolvedValue({ data: { session: null }, error: null });
    const fetch = vi.fn().mockResolvedValue(new Response('{}'));
    vi.stubGlobal('fetch', fetch);
    const { apiFetch } = await import('./api');
    await apiFetch('/chat');
    expect(fetch.mock.calls[0][1].headers.has('Authorization')).toBe(false);
  });
});
