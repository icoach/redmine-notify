import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import { RedmineApiClient, RedmineApiError } from '@/src/shared/api/redmine-client';

describe('RedmineApiClient', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('validates connection via my/account.json', async () => {
    vi.mocked(fetch).mockResolvedValueOnce(
      new Response(JSON.stringify({ user: { id: 42, firstname: 'Jan', lastname: 'Novak', login: 'jan' } }), {
        status: 200,
      }),
    );

    const client = new RedmineApiClient({ url: 'https://redmine.test', apiKey: 'secret' });
    const result = await client.validateConnection();
    expect(result.ok).toBe(true);
    expect(result.userName).toBe('Jan Novak');
    expect(result.userId).toBe(42);

    const [url, init] = vi.mocked(fetch).mock.calls[0];
    expect(String(url)).not.toContain('key=');
    expect(init?.headers).toMatchObject({ 'X-Redmine-API-Key': 'secret' });
  });

  it('throws unauthorized on 401', async () => {
    vi.mocked(fetch).mockResolvedValueOnce(new Response('', { status: 401 }));
    const client = new RedmineApiClient({ url: 'https://redmine.test', apiKey: 'bad' });
    await expect(client.validateConnection()).rejects.toMatchObject({ code: 'UNAUTHORIZED' });
  });

  it('normalizes issues list', async () => {
    vi.mocked(fetch).mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          issues: [
            {
              id: 1,
              subject: 'Test',
              project: { id: 1, name: 'P' },
              status: { id: 1, name: 'New' },
              priority: { id: 2, name: 'Normal' },
              tracker: { id: 3, name: 'Bug' },
              author: { id: 4, name: 'Author' },
              created_on: '2026-01-01T00:00:00Z',
              updated_on: '2026-01-02T00:00:00Z',
            },
          ],
        }),
        { status: 200 },
      ),
    );

    const client = new RedmineApiClient({ url: 'https://redmine.test/', apiKey: 'secret' });
    const issues = await client.fetchIssues('assigned', { statusIds: [], trackerIds: [], limit: 50 });
    expect(issues).toHaveLength(1);
    expect(issues[0].updatedOn).toBe('2026-01-02T00:00:00Z');
  });

  it('maps timeout to RedmineApiError', async () => {
    vi.mocked(fetch).mockImplementation((_url, init) => {
      return new Promise((_resolve, reject) => {
        init?.signal?.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')));
      });
    });

    const client = new RedmineApiClient({ url: 'https://redmine.test', apiKey: 'secret', timeoutMs: 5 });
    await expect(client.validateConnection()).rejects.toBeInstanceOf(RedmineApiError);
  });
});
