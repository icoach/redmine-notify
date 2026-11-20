import { describe, expect, it } from 'vitest';
import {
  decodeHtmlEntities,
  formatAbsoluteTimestamp,
  formatShortRelativeTime,
  stripHtml,
} from '@/src/lib/utils';

describe('decodeHtmlEntities', () => {
  it('decodes named latin-1 entities used in Redmine notes', () => {
    expect(decodeHtmlEntities('Test syst&eacute;mov&eacute; notifikace')).toBe(
      'Test systémové notifikace',
    );
  });

  it('decodes latin extended entities used in Czech Redmine notes', () => {
    expect(decodeHtmlEntities('Má&scaron; tady je&scaron;tě nějaký nápad')).toBe(
      'Máš tady ještě nějaký nápad',
    );
    expect(decodeHtmlEntities('zav&rcaron;eme')).toBe('zavřeme');
  });

  it('decodes decimal and hex numeric entities', () => {
    expect(decodeHtmlEntities('&#233; &#xE9;')).toBe('é é');
  });
});

describe('stripHtml', () => {
  it('removes tags and decodes basic entities', () => {
    expect(stripHtml('<p>Hello <strong>world</strong></p>')).toBe('Hello world');
    expect(stripHtml('Tom &amp; Jerry')).toBe('Tom & Jerry');
  });

  it('decodes named entities without relying on DOMParser alone', () => {
    expect(stripHtml('<p>Test syst&eacute;mov&eacute; notifikace</p>')).toBe(
      'Test systémové notifikace',
    );
    expect(
      stripHtml('<p>Má&scaron; tady je&scaron;tě nějaký nápad nebo to zav&rcaron;eme?</p>'),
    ).toBe('Máš tady ještě nějaký nápad nebo to zavřeme?');
  });

  it('preserves line breaks from block elements', () => {
    expect(stripHtml('<p>Line one</p><p>Line two</p>')).toBe('Line one\nLine two');
    expect(stripHtml('First<br>Second')).toBe('First\nSecond');
  });
});

describe('formatShortRelativeTime', () => {
  const now = new Date('2026-07-28T12:00:00Z');

  it('formats seconds and minutes', () => {
    expect(formatShortRelativeTime(new Date('2026-07-28T11:59:30Z'), now)).toBe('30s ago');
    expect(formatShortRelativeTime(new Date('2026-07-28T11:45:00Z'), now)).toBe('15m ago');
  });

  it('formats hours and days', () => {
    expect(formatShortRelativeTime(new Date('2026-07-27T22:00:00Z'), now)).toBe('14h ago');
    expect(formatShortRelativeTime(new Date('2026-07-27T12:00:00Z'), now)).toBe('24h ago');
    expect(formatShortRelativeTime(new Date('2026-07-26T12:00:00Z'), now)).toBe('2d ago');
  });

  it('formats months and years', () => {
    expect(formatShortRelativeTime(new Date('2026-05-28T12:00:00Z'), now)).toBe('2mo ago');
    expect(formatShortRelativeTime(new Date('2024-07-28T12:00:00Z'), now)).toBe('2y ago');
  });
});

describe('formatAbsoluteTimestamp', () => {
  it('returns a non-empty localized string', () => {
    const label = formatAbsoluteTimestamp(new Date('2026-07-27T22:05:00Z'));
    expect(label.length).toBeGreaterThan(5);
    expect(label).toMatch(/2026/);
  });
});
