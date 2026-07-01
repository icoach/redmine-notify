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

  it('accepts http localhost with port', () => {
    const result = parseWorkspaceUrl('http://localhost:3000');
    expect(result).toEqual({
      ok: true,
      url: 'http://localhost:3000',
      originPattern: 'http://localhost:3000/*',
    });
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
