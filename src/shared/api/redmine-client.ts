import { normalizeUrl } from '@/src/lib/utils';
import type { IssueRole, RedmineStatus, RedmineTracker } from '../domain/types';
import { normalizeIssueDetail, normalizeIssues } from '../domain/issue-normalizer';
import type { IssueDetail, NormalizedIssue } from '../domain/types';

export class RedmineApiError extends Error {
  constructor(
    message: string,
    public status?: number,
    public code?: 'UNAUTHORIZED' | 'TIMEOUT' | 'NETWORK' | 'UNKNOWN',
  ) {
    super(message);
    this.name = 'RedmineApiError';
  }
}

export interface RedmineClientOptions {
  url: string;
  apiKey: string;
  timeoutMs?: number;
}

export interface IssueFilters {
  statusIds: number[];
  trackerIds: number[];
  limit: number;
}

export class RedmineApiClient {
  private baseUrl: string;
  private apiKey: string;
  private timeoutMs: number;

  constructor(options: RedmineClientOptions) {
    this.baseUrl = normalizeUrl(options.url);
    this.apiKey = options.apiKey;
    this.timeoutMs = options.timeoutMs ?? 30_000;
  }

  async validateConnection(): Promise<{ ok: true; userName?: string; userId?: number }> {
    const data = await this.request<{
      user?: { id?: number; login?: string; firstname?: string; lastname?: string };
    }>('my/account.json');
    const user = data.user;
    const userName = user
      ? [user.firstname, user.lastname].filter(Boolean).join(' ') || user.login
      : undefined;
    const userId = typeof user?.id === 'number' && Number.isFinite(user.id) ? user.id : undefined;
    return { ok: true, userName, userId };
  }

  async fetchMetadata(): Promise<{ statuses: RedmineStatus[]; trackers: RedmineTracker[] }> {
    const [statusesRes, trackersRes] = await Promise.all([
      this.request<{ issue_statuses: Array<{ id: number; name: string; is_closed: boolean }> }>(
        'issue_statuses.json',
      ),
      this.request<{ trackers: Array<{ id: number; name: string }> }>('trackers.json'),
    ]);

    return {
      statuses: statusesRes.issue_statuses.map((s) => ({
        id: s.id,
        name: s.name,
        isClosed: s.is_closed,
      })),
      trackers: trackersRes.trackers,
    };
  }

  async fetchIssues(role: IssueRole, filters: IssueFilters): Promise<NormalizedIssue[]> {
    const params: Record<string, string | number> = {
      set_filter: 1,
      sort: 'updated_on:desc',
      limit: filters.limit,
    };

    if (role === 'assigned') params.assigned_to_id = 'me';
    if (role === 'reported') params.author_id = 'me';
    if (role === 'watched') params.watcher_id = 'me';

    if (filters.statusIds.length > 0) {
      params.status_id = filters.statusIds.join('|');
    }

    if (filters.trackerIds.length > 0) {
      params.tracker_id = filters.trackerIds.join('|');
    }

    const data = await this.request<{ issues: Parameters<typeof normalizeIssues>[0] }>(
      'issues.json',
      params,
    );

    return normalizeIssues(data.issues ?? []);
  }

  async fetchIssueDetail(issueId: number): Promise<IssueDetail> {
    const data = await this.request<{ issue: Parameters<typeof normalizeIssueDetail>[0] }>(
      `issues/${issueId}.json`,
      { include: 'journals' },
    );
    return normalizeIssueDetail(data.issue);
  }

  private async request<T>(endpoint: string, params: Record<string, string | number> = {}): Promise<T> {
    const url = new URL(`${this.baseUrl}/${endpoint.replace(/^\//, '')}`);
    for (const [key, value] of Object.entries(params)) {
      url.searchParams.set(key, String(value));
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), this.timeoutMs);

    try {
      const response = await fetch(url.toString(), {
        signal: controller.signal,
        headers: {
          Accept: 'application/json',
          'X-Redmine-API-Key': this.apiKey,
        },
      });

      if (response.status === 401) {
        throw new RedmineApiError('Invalid API key', 401, 'UNAUTHORIZED');
      }

      if (!response.ok) {
        throw new RedmineApiError(`Redmine API error: ${response.status}`, response.status, 'UNKNOWN');
      }

      return (await response.json()) as T;
    } catch (error) {
      if (error instanceof RedmineApiError) throw error;
      if (error instanceof DOMException && error.name === 'AbortError') {
        throw new RedmineApiError('Request timed out', undefined, 'TIMEOUT');
      }
      throw new RedmineApiError(
        error instanceof Error ? error.message : 'Network error',
        undefined,
        'NETWORK',
      );
    } finally {
      clearTimeout(timeout);
    }
  }
}
