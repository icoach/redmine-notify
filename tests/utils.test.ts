import { describe, expect, it } from 'vitest';
import { stripHtml } from '@/src/lib/utils';

describe('stripHtml', () => {
  it('removes tags and decodes basic entities', () => {
    expect(stripHtml('<p>Hello <strong>world</strong></p>')).toBe('Hello world');
    expect(stripHtml('Tom &amp; Jerry')).toBe('Tom & Jerry');
  });

  it('preserves line breaks from block elements', () => {
    expect(stripHtml('<p>Line one</p><p>Line two</p>')).toBe('Line one\nLine two');
    expect(stripHtml('First<br>Second')).toBe('First\nSecond');
  });
});
