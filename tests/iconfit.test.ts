import { it, expect } from 'vitest';
import { normalizeIcon } from '../src/index.js';
import { runCli } from './helpers.js';

const line =
  '<svg><path d="M0 5h12" fill="none" stroke="red" stroke-width="5" stroke-linecap="round"/></svg>';
it('fixes stroke weight in output space and preserves padding', () => {
  const result = normalizeIcon(line, { size: 24, padding: 2, strokeWidth: 2, color: '#abc' });
  expect(result.svg).toContain('stroke-width="2"');
  expect(result.svg).toContain('M3 12h18');
  expect(result.svg).toContain('stroke="#abc"');
  expect(result.svg).toContain('fill="none"');
});
it('resolves style selectors and declarations before measurement', () => {
  const result = normalizeIcon(
    '<svg><style>.paint{fill:none;stroke:red}</style><path class="paint" style="stroke-width:2" d="M0 0h10"/></svg>',
    { colorMode: 'preserve' },
  );
  expect(result.svg).toContain('stroke="red"');
  expect(result.svg).toContain('stroke-width="4"');
});
it('expands local symbols with positions and inherited styles', () => {
  const r = normalizeIcon(
    '<svg><defs><symbol id="box" viewBox="0 0 10 10"><rect width="10" height="10"/></symbol></defs><use href="#box" width="20" height="20"/><use x="30" href="#box"/></svg>',
    { size: 40 },
  );
  expect(r.svg).not.toContain('<use');
  expect(r.svg).toContain('M30 10');
  expect(r.warnings).toEqual([]);
});
it('rejects circular references without recursion', () => {
  expect(() =>
    normalizeIcon(
      '<svg><defs><g id="loop"><use href="#loop"/></g></defs><use href="#loop"/></svg>',
    ),
  ).toThrow(/circular/);
});
it('keeps zero precision', () => {
  const r = normalizeIcon('<svg><path d="M1 2l12 7-6 8Z"/></svg>', { precision: 0 });
  expect(r.svg).not.toMatch(/\d\.\d/);
});
it('exposes fixed widths and color through the CLI', () => {
  const r = runCli(['-', '-', '--stroke-width', '2', '--color', '#abc'], { input: line });
  expect(r.status).toBe(0);
  expect(r.stdout).toContain('stroke="#abc"');
  expect(r.stdout).toContain('stroke-width="2"');
});
it('rejects widths that cannot fit', () => {
  expect(() => normalizeIcon(line, { size: 10, strokeWidth: 8, padding: 1 })).toThrow(
    /Stroke width/,
  );
});
