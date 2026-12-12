import { normalizeIcon } from '../src/index.js';
import { optimize } from 'svgo/browser';

export const defaults = {
  size: 24,
  padding: 2,
  precision: 3,
  paint: 'preserve',
  color: '#4058ed',
  weight: 1.75,
  auto: true,
  optical: false,
  optimize: false,
  policy: 'accurate' as 'accurate' | 'half' | 'ignore',
};
export type Settings = typeof defaults;
export const xml = (source: string) =>
  new DOMParser().parseFromString(source, 'image/svg+xml').documentElement;
export const encode = (s: string) =>
  s
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
export function clean(source: string) {
  if (source.length > 2_000_000) throw Error('The SVG exceeds 2 MB.');
  if (/<!DOCTYPE[^>]*\[|<!ENTITY/i.test(source))
    throw Error('Embedded entities are not supported.');
  const svg = xml(source);
  if (svg.localName !== 'svg' || svg.querySelector('parsererror'))
    throw Error('Use a valid SVG document.');
  if (svg.querySelectorAll('*').length > 5000) throw Error('Please simplify this SVG first.');
  if (
    svg.querySelector(
      'script, foreignObject, iframe, animate, animateTransform, set, audio, video, image',
    )
  )
    throw Error('Remove scripts, animations or embedded media first.');
  for (const n of [svg, ...svg.querySelectorAll('*')]) {
    if (n.localName === 'style' && /@import|url\(\s*['"]?[^#'"\s]/i.test(n.textContent))
      throw Error('External styles are not supported.');
    for (const attr of [...n.attributes]) {
      if (
        /^on/i.test(attr.localName) ||
        (/^(href|src)$/i.test(attr.localName) && !attr.value.startsWith('#')) ||
        /url\(\s*['"]?[^#'"\s]/i.test(attr.value)
      )
        throw Error('Use self-contained SVGs with local references.');
    }
  }
  if (!svg.hasAttribute('xmlns')) svg.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  return svg.outerHTML;
}
export function labelSize(source: string) {
  const node = xml(source);
  const view = node
    .getAttribute('viewBox')
    ?.trim()
    .split(/[\s,]+/);
  return (
    (view?.[2] ?? node.getAttribute('width') ?? '?') +
    ' × ' +
    (view?.[3] ?? node.getAttribute('height') ?? '?')
  );
}
export function processIcon(source: string, o: Settings, padding = o.padding) {
  const r = normalizeIcon(source, {
    size: o.size,
    precision: o.precision,
    padding,
    strokePolicy: o.policy,
    colorMode: o.paint === 'currentColor' ? 'currentColor' : 'preserve',
    color: o.paint === 'custom' ? o.color : undefined,
    strokeWidth: o.auto ? undefined : o.weight,
  });
  if (o.paint === 'currentColor') {
    const svg = xml(r.svg);
    if (!svg.hasAttribute('fill')) svg.setAttribute('fill', 'currentColor');
    r.svg = svg.outerHTML;
  }
  if (o.optimize)
    r.svg = optimize(r.svg, {
      multipass: true,
      plugins: [{ name: 'preset-default', params: { floatPrecision: o.precision } }],
    }).data;
  return r;
}
export function url(source: string, dark = false) {
  return (
    'data:image/svg+xml;charset=utf-8,' +
    encodeURIComponent(source.replace(/currentColor/gi, dark ? '#f0f3ff' : '#151a2a'))
  );
}
export async function raster(svg: string, size: number) {
  if (size > 4096 || size < 1) throw Error('Choose a PNG size between 1 and 4096 px.');
  const image = new Image();
  // Rasterize at the requested resolution, not the SVG's intrinsic pixel size.
  const doc = xml(svg);
  doc.setAttribute('width', String(size));
  doc.setAttribute('height', String(size));
  image.src = url(doc.outerHTML);
  await image.decode();
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw Error('Canvas is unavailable.');
  ctx.drawImage(image, 0, 0, size, size);
  return ctx;
}
export async function area(svg: string) {
  const pixels = (await raster(svg, 72)).getImageData(0, 0, 72, 72).data;
  let sum = 0;
  for (let i = 3; i < pixels.length; i += 4) sum += pixels[i] ?? 0;
  return sum / (255 * 72 * 72);
}
export async function png(svg: string, px: number) {
  const canvas = (await raster(svg, px)).canvas;
  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((b) => {
      if (b) resolve(b);
      else reject(Error('PNG export failed.'));
    });
  });
  return new Uint8Array(await blob.arrayBuffer());
}
export function component(svg: string, name: string, format: string) {
  if (format === 'SVG' || !svg) return svg;
  const id =
    'Icon' +
    name
      .replace(/\.svg$/i, '')
      .replace(/(^|[^a-z0-9]+)([a-z0-9])/gi, (_, a: string, b: string) => b.toUpperCase())
      .replace(/[^a-z0-9]/gi, '');
  const root = xml(svg);
  const react = format === 'React';
  function print(n: Element): string {
    if (!/^[a-z][a-zA-Z0-9]*$/.test(n.tagName)) throw Error('Unsupported SVG element.');
    const attrs = [...n.attributes]
      .map((a) => {
        let key = a.name;
        if (!/^[a-zA-Z][a-zA-Z0-9-:._]*$/.test(key) || /^v-|^on/i.test(key))
          throw Error('Unsupported component attribute.');
        if (react && !/^(aria|data)-/.test(key))
          key =
            key === 'class'
              ? 'className'
              : key.replace(/[-:]([a-z])/g, (_, c: string) => c.toUpperCase());
        if (react && key === 'style') throw Error('Convert remaining CSS to SVG attributes first.');
        return (
          ' ' +
          key +
          '="' +
          encode(a.value).replaceAll('{', '&#123;').replaceAll('}', '&#125;') +
          '"'
        );
      })
      .join('');
    const spread =
      n === root ? (react ? ' {...props}' : format === 'Svelte' ? ' {...$$restProps}' : '') : '';
    const body = [...n.childNodes]
      .map((c) =>
        c instanceof Element
          ? print(c)
          : c.nodeType === Node.TEXT_NODE
            ? encode(c.textContent ?? '')
                .replaceAll('{', '&#123;')
                .replaceAll('}', '&#125;')
            : '',
      )
      .join('');
    return '<' + n.tagName + attrs + spread + (body ? '>' + body + '</' + n.tagName + '>' : ' />');
  }
  const markup = print(root);
  if (react)
    return 'export default function ' + id + '(props) {\n  return (\n    ' + markup + '\n  );\n}\n';
  return format === 'Vue' ? '<template>\n  ' + markup + '\n</template>\n' : markup + '\n';
}
