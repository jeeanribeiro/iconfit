import { optimize } from 'svgo';
import type { INode } from 'svgson';

// Evaluate presentation rules while the original ids and selectors still exist.
export function inlineStyles(source: string): string {
  if (!/<style\b|\sstyle\s*=/i.test(source)) return source;
  return optimize(source, {
    plugins: [
      { name: 'inlineStyles', params: { onlyMatchedOnce: false, removeMatchedSelectors: true } },
      'convertStyleToAttrs',
    ],
  }).data;
}

function viewTransform(source: INode, use: INode): string {
  const view = source.attributes.viewBox
    ?.trim()
    .split(/[,\s]+/)
    .map(Number);
  if (view?.length !== 4 || !view.every(Number.isFinite)) return '';
  const [left = 0, top = 0, width = 0, height = 0] = view;
  if (width <= 0 || height <= 0) return '';
  const w = Number(use.attributes.width) || width;
  const h = Number(use.attributes.height) || height;
  const mode = source.attributes.preserveAspectRatio ?? 'xMidYMid meet';
  let sx = w / width,
    sy = h / height;
  if (mode !== 'none') sx = sy = mode.includes('slice') ? Math.max(sx, sy) : Math.min(sx, sy);
  const x = (w - width * sx) * (mode.includes('xMin') ? 0 : mode.includes('xMax') ? 1 : 0.5);
  const y = (h - height * sy) * (mode.includes('YMin') ? 0 : mode.includes('YMax') ? 1 : 0.5);
  return (
    'translate(' +
    String(x) +
    ' ' +
    String(y) +
    ') scale(' +
    String(sx) +
    ' ' +
    String(sy) +
    ') translate(' +
    String(-left) +
    ' ' +
    String(-top) +
    ')'
  );
}

export function expandReferences(root: INode, warnings: string[]): void {
  const ids = new Map<string, INode>();
  let count = 0;
  function index(n: INode, depth: number) {
    if (++count > 50000 || depth > 128) throw new Error('SVG is too complex');
    if (n.attributes.id) ids.set(n.attributes.id, n);
    n.children.forEach((child) => {
      index(child, depth + 1);
    });
  }
  index(root, 0);
  let visits = 0;
  function expand(n: INode, stack: string[], copy: boolean, depth: number): INode {
    if (++visits > 50000 || depth > 128 || stack.length > 32)
      throw new Error('SVG reference limit exceeded');
    const a = { ...n.attributes };
    if (copy) delete a.id;
    if (n.name === 'defs' || n.name === 'symbol') return n;
    if (n.name === 'use') {
      const href = a.href ?? a['xlink:href'] ?? '';
      const id = href.slice(1);
      const ref = ids.get(id);
      if (!ref || !href.startsWith('#') || stack.includes(id)) {
        warnings.push('<use>: unresolved, external or circular reference ' + href);
        return { ...n, name: 'g', attributes: {}, children: [] };
      }
      const x = parseFloat(a.x ?? '0') || 0,
        y = parseFloat(a.y ?? '0') || 0;
      const transform = [
        a.transform,
        'translate(' + String(x) + ' ' + String(y) + ')',
        ref.name === 'symbol' ? viewTransform(ref, n) : '',
      ]
        .filter(Boolean)
        .join(' ');
      delete a.x;
      delete a.y;
      delete a.href;
      delete a['xlink:href'];
      delete a.width;
      delete a.height;
      const target = { ...ref, attributes: { ...ref.attributes } };
      if (ref.name === 'symbol') {
        target.name = 'g';
        delete target.attributes.viewBox;
        delete target.attributes.preserveAspectRatio;
      }
      return {
        ...n,
        name: 'g',
        attributes: { ...a, transform },
        children: [expand(target, [...stack, id], true, depth + 1)],
      };
    }
    return {
      ...n,
      attributes: a,
      children: n.children.map((child) => expand(child, stack, copy, depth + 1)),
    };
  }
  root.children = root.children.map((n) => expand(n, [], false, 0));
}
