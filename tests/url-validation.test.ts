import { describe, expect, it } from 'vitest';
import { parseWorkspaceUrl } from '@/src/lib/url-validation';

describe('parseWorkspaceUrl', () => {
  it('accepts https URL and strips trailing slash', () => {
    const result = parseWorkspaceUrl('https://redmine.example.com/');
    expect(result).toEqual({
      ok: true,
      url: 'https://redmine.example.com',
      originPattern: 'https://redmine.example.com/*',
    });
  });

  it('preserves subpath for subdirectory Redmine installs', () => {
    const result = parseWorkspaceUrl('https://example.com/redmine/');
    expect(result).toEqual({
      ok: true,
      url: 'https://example.com/redmine',
      originPattern: 'https://example.com/*',
    });
  });

  it('rejects http URLs', () => {
    expect(parseWorkspaceUrl('http://localhost:3000')).toEqual({ ok: false, reason: 'https_required' });
    expect(parseWorkspaceUrl('http://redmine.example.com/')).toEqual({ ok: false, reason: 'https_required' });
  });

  it('rejects empty input', () => {
    expect(parseWorkspaceUrl('   ')).toEqual({ ok: false, reason: 'empty' });
  });

  it('rejects invalid URL', () => {
    expect(parseWorkspaceUrl('not-a-url')).toEqual({ ok: false, reason: 'invalid' });
  });

  it('rejects non-http schemes', () => {
    expect(parseWorkspaceUrl('javascript:alert(1)')).toEqual({ ok: false, reason: 'unsupported_scheme' });
    expect(parseWorkspaceUrl('file:///etc/passwd')).toEqual({ ok: false, reason: 'unsupported_scheme' });
  });
});
