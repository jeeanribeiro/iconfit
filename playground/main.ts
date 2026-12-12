import './style.css';
import {
  createIcons,
  BookOpen,
  Upload,
  Download,
  ChevronDown,
  Trash2,
  Search,
  CloudUpload,
  Clipboard,
  Pencil,
  Columns2,
  Layers,
  LayoutGrid,
  Minus,
  Plus,
  Grid3x3,
  Scan,
  CodeXml,
  Copy,
  RotateCcw,
  BookmarkPlus,
  ShieldCheck,
} from 'lucide';
import { zipSync, strToU8 } from 'fflate';
import {
  area,
  clean,
  component,
  defaults,
  encode,
  labelSize,
  png,
  processIcon,
  url,
  type Settings,
} from './convert';
import clock from '../docs/demo/clock.svg?raw';
import bolt from '../docs/demo/bolt.svg?raw';
import compass from '../docs/demo/compass.svg?raw';

createIcons({
  icons: {
    BookOpen,
    Upload,
    Download,
    ChevronDown,
    Trash2,
    Search,
    CloudUpload,
    Clipboard,
    Pencil,
    Columns2,
    Layers,
    LayoutGrid,
    Minus,
    Plus,
    Grid3x3,
    Scan,
    CodeXml,
    Copy,
    RotateCcw,
    BookmarkPlus,
    ShieldCheck,
  },
});
const $ = (id: string) => {
  const el = document.getElementById(id);
  if (!el) throw Error('Missing ' + id);
  return el;
};
const input = (id: string) => $(id) as HTMLInputElement;
const all = (s: string) => document.querySelectorAll<HTMLElement>(s);
const pick = (id: string) => $(id) as HTMLSelectElement;
const msg = (e: unknown) => (e instanceof Error ? e.message : 'Unexpected error.');
const svg = (d: string, color: string, box = '0 0 32 32') =>
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="' +
  box +
  '" fill="none" stroke="' +
  color +
  '" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.9"><path d="' +
  d +
  '"/></svg>';
const samples: Record<string, string> = {
  'send.svg': svg('M3 10.7 22 3l-7.6 19.2-3-8.6L3 10.7ZM11.4 13.6 22 3', '#4058ec'),
  'compass.svg': compass,
  'heart.svg': svg(
    'M12 21C10 19 2 14 2 8a5 5 0 0 1 10-1 5 5 0 0 1 10 1c0 6-8 11-10 13Z',
    '#e55075',
    '-2 -1 30 28',
  ),
  'bolt.svg': bolt,
  'camera.svg': svg(
    'M3 6h4l2-3h6l2 3h4a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2Zm13 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0',
    '#8057d4',
    '-4 -1 30 26',
  ),
  'clock.svg': clock,
  'cloud.svg': svg('M6 19a5 5 0 0 1-.8-9.9 7 7 0 0 1 13.5 1.5A4.2 4.2 0 0 1 19 19Z', '#1786c8'),
  'bookmark.svg': svg('M5 21V5q0-2 2-2h10q2 0 2 2v16l-7-5Z', '#16a07e', '0 0 28 25'),
};
interface IconFile {
  name: string;
  source: string;
  box: string;
  settings: Settings;
  output: string;
  error: string;
  notes: string[];
  ink: number;
  padding: number;
  sample: boolean;
}
let icons: IconFile[] = [];
let index = 0,
  mode = 'compare',
  scope = 'all',
  background = 'white',
  zoom = 1;
let grid = true,
  guides = true,
  shared = { ...defaults },
  revision = 0,
  notice = 0,
  busy = false;
const current = () => icons[index];
const options = () => (scope === 'single' ? (current()?.settings ?? shared) : shared);
function tell(s: string) {
  $('toast').textContent = s;
  $('toast').hidden = false;
  window.clearTimeout(notice);
  notice = window.setTimeout(() => {
    $('toast').hidden = true;
  }, 3500);
}
function add(name: string, raw: string, sample = false) {
  name =
    name
      .replace(/[^\p{L}\p{N}._ -]/gu, '-')
      .replace(/\.svg$/i, '')
      .trim()
      .slice(0, 90) || 'icon';
  let final = name + '.svg',
    n = 2;
  while (icons.some((i) => i.name.toLowerCase() === final.toLowerCase()))
    final = name + '-' + String(n++) + '.svg';
  let source = '',
    box = '',
    error = '';
  try {
    source = clean(raw);
    box = labelSize(source);
  } catch (e) {
    error = msg(e);
  }
  icons.push({
    name: final,
    source,
    box,
    error,
    output: '',
    notes: [],
    settings: { ...shared },
    ink: 0,
    padding: 0,
    sample,
  });
}
function clearSamples() {
  if (icons.every((i) => i.sample)) {
    icons = [];
    index = 0;
  }
}
function sampleSet() {
  icons = [];
  index = 0;
  for (const [name, source] of Object.entries(samples)) add(name, source, true);
  select(0);
}
async function load(files: FileList) {
  const incoming = [...files].filter((file) => /\.svg$/i.test(file.name));
  if (!incoming.length) {
    tell('Choose one or more SVG files.');
    return;
  }
  clearSamples();
  const start = icons.length;
  for (const file of incoming) {
    if (file.size > 2_000_000) {
      tell('Skipped a file larger than 2 MB.');
      continue;
    }
    try {
      add(file.name, await file.text());
    } catch {
      tell('Could not read ' + file.name);
    }
  }
  select(Math.min(start, icons.length - 1));
}
function select(i: number) {
  index = Math.max(0, i);
  input('search').value = '';
  if (!current()) scope = 'all';
  controls();
  void render();
}
function list() {
  const term = input('search').value.toLowerCase();
  $('count').textContent = String(icons.length);
  $('strip').innerHTML =
    icons
      .map((f, i) =>
        !f.name.toLowerCase().includes(term)
          ? ''
          : '<div class="item ' +
            (index === i ? 'active' : '') +
            '"><button class="pick" data-pick="' +
            String(i) +
            '" title="' +
            encode(f.name) +
            '"><div class="thumb">' +
            (f.output ? '<img alt="" src="' + url(f.output) + '">' : '!') +
            '</div><span>' +
            encode(f.name) +
            '</span></button>' +
            (f.notes.length || f.error ? '<em title="Review this icon"></em>' : '') +
            '<button class="remove" aria-label="Remove ' +
            encode(f.name) +
            '" data-remove="' +
            String(i) +
            '">×</button></div>',
      )
      .join('') || '<p class="empty">' + (term ? 'No matches' : 'No icons yet') + '</p>';
}
const units = (n: number) => String(100 / Math.min(n, 64)) + '%';
function tile(f: IconFile, after: boolean, overlay = false) {
  const source = after ? f.output : f.source;
  const label = overlay ? 'Overlay' : after ? '<strong>After</strong>' : 'Before';
  const size = f.settings.size;
  const dim = after ? String(size) + ' × ' + String(size) : f.box;
  return (
    '<figure><figcaption>' +
    label +
    '</figcaption><div class="tile ' +
    (after ? 'after' : '') +
    '"><div class="zoomed" style="--unit:' +
    units(size) +
    ';--pad:' +
    String((f.padding / size) * 100) +
    '%">' +
    (after ? '<div class="margin"></div>' : '') +
    '<img alt="' +
    (after ? 'Normalized' : 'Original') +
    ' icon" src="' +
    url(source, background === 'dark') +
    '">' +
    (overlay
      ? '<img alt="Original silhouette" src="' + url(f.source, background === 'dark') + '">'
      : '') +
    '</div></div><span class="dim">' +
    (overlay ? 'Original in pink' : encode(dim)) +
    '</span></figure>'
  );
}
function display() {
  const f = current();
  $('filename').textContent = f?.name ?? 'Workspace';
  $('zoom').textContent = String(Math.round(zoom * 100)) + '%';
  const stage = $('stage');
  stage.className = [mode, background, grid ? 'grid' : '', guides ? 'guides' : ''].join(' ');
  stage.style.setProperty('--zoom', String(zoom));
  if (!f)
    stage.innerHTML =
      '<div class="empty">Import SVGs or paste source code.<button data-action="samples" class="border">Try sample icons</button></div>';
  else if (mode === 'set')
    stage.innerHTML = icons
      .map(
        (file, i) =>
          '<button data-card="' +
          String(i) +
          '" class="art ' +
          (i === index ? 'active' : '') +
          '">' +
          (file.output
            ? '<img alt="" src="' + url(file.output, background === 'dark') + '">'
            : '!') +
          '<span>' +
          encode(file.name) +
          '</span><small class="' +
          (file.notes.length || file.error ? 'attention' : '') +
          '">' +
          (file.error
            ? 'Review file'
            : String(Math.round(file.ink * 100)) +
              '% ink' +
              (file.notes.length ? ' · Check' : '')) +
          '</small></button>',
      )
      .join('');
  else if (f.error) stage.innerHTML = '<div class="empty">' + encode(f.error) + '</div>';
  else stage.innerHTML = mode === 'overlay' ? tile(f, true, true) : tile(f, false) + tile(f, true);
  $('alerts').textContent = f?.notes.join(' ') ?? '';
  for (const b of all('[data-mode]')) b.classList.toggle('active', b.dataset.mode === mode);
  for (const b of all('[data-bg]'))
    b.setAttribute('aria-pressed', String(background === b.dataset.bg));
  for (const b of all('[data-toggle]'))
    b.setAttribute('aria-pressed', String(b.dataset.toggle === 'grid' ? grid : guides));
  for (const b of all('[data-action^="zoom"],[data-toggle]'))
    (b as HTMLButtonElement).disabled = mode === 'set';
  code();
}
function code() {
  const f = current();
  let result = '';
  try {
    if (f?.output) result = component(f.output, f.name, pick('format').value);
  } catch (e) {
    result = msg(e);
  }
  $('code').innerHTML = encode(result).replace(
    /(&quot;.*?&quot;)|(&lt;\/?[\w-]+)/g,
    (s: string, a: string) => (a ? '<span>' + s + '</span>' : '<b>' + s + '</b>'),
  );
  for (const b of all('[data-action="copy"]'))
    (b as HTMLButtonElement).disabled = !f?.output || busy;
  for (const b of all('[data-action="export"]'))
    (b as HTMLButtonElement).disabled = !icons.some((file) => file.output) || busy;
}
const cache = new Map<string, Promise<number>>();
function ink(source: string) {
  let value = cache.get(source);
  if (!value) {
    if (cache.size >= 500) cache.clear();
    value = area(source);
    cache.set(source, value);
  }
  return value;
}
async function render() {
  const stamp = ++revision;
  busy = true;
  code();
  const snapshot = icons.map((f) => ({
    ...f,
    settings: { ...f.settings },
    notes: [] as string[],
    padding: f.settings.padding,
  }));
  const measure = async (f: IconFile) => {
    if (!f.source) return;
    f.error = '';
    f.output = '';
    try {
      const r = processIcon(f.source, f.settings, f.padding);
      f.output = r.svg;
      f.notes = r.warnings;
      f.ink = await ink(f.output);
    } catch (e) {
      f.error = msg(e);
      f.output = '';
      f.ink = 0;
    }
  };
  for (let i = 0; i < snapshot.length; i += 10) {
    await Promise.all(snapshot.slice(i, i + 10).map(measure));
    if (stamp !== revision) return;
  }
  const coverage = snapshot
    .map((f) => f.ink)
    .filter((n) => n > 0)
    .sort((a, b) => a - b);
  const median = coverage[Math.floor((coverage.length - 1) / 2)] ?? 0;
  for (const f of snapshot) {
    if (stamp !== revision) return;
    if (!median || !f.output) continue;
    const size = f.settings.size;
    if (f.settings.optical && f.ink > median) {
      const scale = Math.max(0.8, Math.pow(median / f.ink, 0.32));
      f.padding = (size - (size - 2 * f.padding) * scale) / 2;
      await measure(f);
    }
    if (f.ink > median * 1.6 || f.ink < median * 0.55)
      f.notes.push('Visual weight differs from the set. Check this icon in Set view.');
  }
  if (stamp !== revision) return;
  icons = snapshot;
  busy = false;
  list();
  display();
}
let presets: Record<string, Settings> = {};
try {
  presets = JSON.parse(localStorage.getItem('iconfit.presets') ?? '{}') as Record<string, Settings>;
} catch {
  /* Storage is optional. */
}
function controls() {
  const s = options();
  for (const id of ['size', 'padding', 'precision', 'color', 'weight'] as const)
    input(id).value = String(s[id]);
  for (const id of ['auto', 'optical', 'optimize'] as const) input(id).checked = s[id];
  input('weight').disabled = s.auto;
  pick('paint').value = s.paint;
  pick('policy').value = s.policy;
  input('range').max = input('padding').max = String(s.size / 2 - 0.25);
  input('range').value = String(s.padding);
  $('sizes').innerHTML = [16, 20, 24, 32, 48, 64]
    .map(
      (n) =>
        '<button class="' +
        (s.size === n ? 'active' : '') +
        '" data-size="' +
        String(n) +
        '">' +
        String(n) +
        '</button>',
    )
    .join('');
  for (const b of all('[data-scope]')) b.classList.toggle('active', b.dataset.scope === scope);
  const names = Object.keys(presets);
  const isSame = (p: Settings) => JSON.stringify(p) === JSON.stringify(s);
  const matched =
    names.find((name) => isSame(presets[name] ?? defaults)) ??
    (isSame(defaults) ? 'Default' : 'Custom');
  pick('preset').replaceChildren(...['Default', ...names, 'Custom'].map((n) => new Option(n, n)));
  pick('preset').value = matched;
  const custom = pick('preset').options[names.length + 1];
  if (custom) custom.disabled = true;
  $('forget').hidden = !names.includes(matched);
}
function update(patch: Partial<Settings>) {
  const next = { ...options(), ...patch };
  if (patch.size) next.padding = Math.min(next.padding, next.size / 2 - 0.25);
  const selected = current();
  if (scope === 'single' && selected) selected.settings = next;
  else {
    shared = next;
    for (const f of icons) f.settings = { ...next };
  }
  controls();
  void render();
}
$('inspector').addEventListener('change', (e) => {
  const el = e.target as HTMLInputElement;
  if (el.id === 'preset') {
    update(presets[el.value] ?? defaults);
    return;
  }
  if (!el.checkValidity() || (el.type === 'number' && el.value === '')) {
    tell('Please enter a valid value.');
    controls();
    return;
  }
  if (el.id === 'range' || el.id === 'color') return;
  update({
    [el.id]:
      el.type === 'checkbox' ? el.checked : el.type === 'number' ? Number(el.value) : el.value,
  });
});
input('range').oninput = () => {
  update({ padding: Number(input('range').value) });
};
input('color').oninput = () => {
  update({ paint: 'custom', color: input('color').value });
};
input('search').oninput = list;
pick('format').onchange = code;

function modal(title: string, body: string, submit: string, action: (data: FormData) => void) {
  const dialog = $('modal') as HTMLDialogElement;
  dialog.innerHTML =
    '<form><h2>' +
    title +
    '</h2>' +
    body +
    '<div class="actions"><button type="button" class="border" id="cancel">Close</button>' +
    (submit ? '<button class="primary">' + submit + '</button>' : '') +
    '</div></form>';
  $('cancel').onclick = () => {
    dialog.close();
  };
  const form = dialog.querySelector('form');
  if (!form) throw Error('Missing form');
  form.onsubmit = (e) => {
    e.preventDefault();
    const data = new FormData(form);
    dialog.close();
    action(data);
  };
  dialog.showModal();
}
function saveFile(data: Uint8Array, name: string) {
  const link = document.createElement('a');
  const href = URL.createObjectURL(
    new Blob([new Uint8Array(data)], {
      type: name.endsWith('.png')
        ? 'image/png'
        : name.endsWith('.svg')
          ? 'image/svg+xml'
          : 'application/octet-stream',
    }),
  );
  link.href = href;
  link.download = name;
  link.click();
  setTimeout(() => {
    URL.revokeObjectURL(href);
  }, 3000);
}
function valueOfField(form: FormData, key: string) {
  const v = form.get(key);
  return typeof v === 'string' ? v : '';
}
async function download(data: FormData) {
  const format = valueOfField(data, 'type');
  const batch = data.get('scope') === 'all';
  const targets = (batch ? icons : icons.slice(index, index + 1)).filter((f) => f.output);
  if (!targets.length) throw Error('Select a valid icon.');
  const files: Record<string, Uint8Array> = {};
  const scales = data.get('scale') === 'all' ? [1, 2, 3] : [Number(data.get('scale'))];
  const ext: Record<string, string> = { SVG: 'svg', React: 'jsx', Vue: 'vue', Svelte: 'svelte' };
  for (const f of targets) {
    const name = f.name.slice(0, -4);
    if (format === 'PNG') {
      for (const scale of scales)
        files[name + '@' + String(scale) + 'x.png'] = await png(f.output, f.settings.size * scale);
    } else {
      files[name + '.' + (ext[format] ?? 'svg')] = strToU8(component(f.output, f.name, format));
    }
  }
  if (batch || Object.keys(files).length > 1)
    saveFile(zipSync(files), 'iconfit-' + format.toLowerCase() + '.zip');
  else {
    const entry = Object.entries(files)[0];
    if (!entry) throw Error('Missing export');
    saveFile(entry[1], entry[0]);
  }
  tell('Exported ' + String(Object.keys(files).length) + ' file(s).');
}
function exportDialog() {
  const count = icons.filter((f) => f.output).length;
  modal(
    'Export icons',
    '<label>Export<select name="scope"><option value="all">All valid icons (' +
      String(count) +
      ') · ZIP</option><option value="single" ' +
      (!current()?.output ? 'disabled' : '') +
      '>Selected icon</option></select></label><label>Format<select id="fileFormat" name="type">' +
      ['SVG', 'PNG', 'React', 'Vue', 'Svelte'].map((x) => '<option>' + x + '</option>').join('') +
      '</select></label><label hidden id="scales">PNG scale<select name="scale"><option value="1">1×</option><option value="2">2×</option><option value="3">3×</option><option value="all">1×, 2× and 3×</option></select></label><p>' +
      (count < icons.length
        ? String(icons.length - count) + ' invalid file(s) will be skipped. '
        : '') +
      'Files are generated in your browser.</p>',
    'Download',
    (d) => {
      void download(d).catch((e: unknown) => {
        tell(msg(e));
      });
    },
  );
  pick('fileFormat').onchange = () => {
    $('scales').hidden = pick('fileFormat').value !== 'PNG';
  };
}
function persist() {
  try {
    localStorage.setItem('iconfit.presets', JSON.stringify(presets));
  } catch {
    tell('Storage blocked. This preset will last for this session.');
  }
  controls();
}
function pasted(raw: string) {
  clearSamples();
  add('pasted.svg', raw);
  select(icons.length - 1);
}
function action(key: string) {
  const f = current();
  switch (key) {
    case 'samples':
      sampleSet();
      break;
    case 'import':
      input('files').click();
      break;
    case 'clear':
      if (icons.length)
        modal(
          'Clear collection?',
          '<p>Remove these icons from the workspace? Your original files will stay on your device.</p>',
          'Clear',
          () => {
            icons = [];
            select(0);
          },
        );
      break;
    case 'paste':
      modal(
        'Paste SVG',
        '<label>Source<textarea name="svg" required placeholder="&lt;svg …&gt;" autofocus></textarea></label>',
        'Add icon',
        (d) => {
          pasted(valueOfField(d, 'svg'));
        },
      );
      break;
    case 'export':
      exportDialog();
      break;
    case 'copy':
      if (f?.output) {
        try {
          const text = component(f.output, f.name, pick('format').value);
          void navigator.clipboard
            .writeText(text)
            .then(() => {
              tell('Copied ' + pick('format').value + ' to clipboard.');
            })
            .catch(() => {
              tell('Select and copy the code manually.');
            });
        } catch (e) {
          tell(msg(e));
        }
      }
      break;
    case 'toggleCode':
      $('code').hidden = !$('code').hidden;
      break;
    case 'rename':
      if (f)
        modal(
          'Rename icon',
          '<label>File name<input required name="name" maxlength="90" autofocus value="' +
            encode(f.name.slice(0, -4)) +
            '"></label>',
          'Rename',
          (d) => {
            const name =
              valueOfField(d, 'name')
                .trim()
                .replace(/\.svg$/i, '')
                .replace(/[^\p{L}\p{N}._ -]/gu, '-') + '.svg';
            if (
              name === '.svg' ||
              icons.some((x) => x !== f && x.name.toLowerCase() === name.toLowerCase())
            ) {
              tell('Choose a unique name.');
              return;
            }
            f.name = name;
            list();
            display();
          },
        );
      break;
    case 'reset':
      update(defaults);
      break;
    case 'save':
      modal(
        'Save preset',
        '<label>Preset name<input required name="name" maxlength="40" autofocus></label><p>Settings are saved in this browser.</p>',
        'Save',
        (d) => {
          const name = valueOfField(d, 'name').trim();
          if (!name || name in presets || ['Default', 'Custom'].includes(name)) {
            tell('Choose a unique preset name.');
            return;
          }
          presets = { ...presets, [name]: { ...options() } };
          persist();
        },
      );
      break;
    case 'forget':
      presets = Object.fromEntries(
        Object.entries(presets).filter(([name]) => name !== pick('preset').value),
      );
      persist();
      break;
    case 'zoomIn':
      zoom = Math.min(3, zoom + 0.25);
      display();
      break;
    case 'zoomOut':
      zoom = Math.max(0.5, zoom - 0.25);
      display();
      break;
    case 'zoomReset':
      zoom = 1;
      display();
      break;
    case 'help':
      modal(
        'Make every SVG fit',
        '<p>Drop multiple SVGs or paste source with Ctrl / ⌘ V. The first import replaces the examples. Your files stay in this tab.</p><p><b>Compare</b> fits both view boxes to the same frame. <b>Overlay</b> shows the original in pink. <b>Set</b> measures how much of each square is painted.</p><p><b>All icons</b> applies one preset to the whole collection. Use <b>Selected</b> for individual changes. Disable Auto to set the final width of existing strokes.</p><p><b>Optical sizing</b> slightly shrinks heavier silhouettes toward the median ink coverage. Check fine strokes and intentional differences manually.</p><p>Use self-contained SVGs. Convert text to paths. Export components or images, or use the CLI for repeatable builds.</p>',
        '',
        () => undefined,
      );
      break;
  }
}
document.addEventListener('click', (e) => {
  const b = e.target instanceof Element ? e.target.closest('button') : null;
  if (!b) return;
  const d = b.dataset;
  if (d.action) action(d.action);
  if (d.scope) {
    scope = d.scope;
    controls();
  }
  if (d.mode) {
    mode = d.mode;
    display();
  }
  if (d.bg) {
    background = d.bg;
    display();
  }
  if (d.toggle) {
    if (d.toggle === 'grid') grid = !grid;
    else guides = !guides;
    display();
  }
  if (d.size) update({ size: Number(d.size) });
  if (d.pick || d.card) {
    index = Number(d.pick ?? d.card);
    controls();
    list();
    display();
  }
  if (d.remove) {
    const gone = Number(d.remove);
    icons.splice(gone, 1);
    select(Math.min(index - (gone < index ? 1 : 0), icons.length - 1));
  }
});
input('files').onchange = () => {
  const files = input('files').files;
  if (files) void load(files);
  input('files').value = '';
};
window.addEventListener('dragover', (e) => {
  e.preventDefault();
  $('drag').hidden = false;
});
window.addEventListener('dragleave', (e) => {
  if (!e.relatedTarget) $('drag').hidden = true;
});
window.addEventListener('drop', (e) => {
  e.preventDefault();
  $('drag').hidden = true;
  if (e.dataTransfer) void load(e.dataTransfer.files);
});
window.addEventListener('paste', (e) => {
  if (($('modal') as HTMLDialogElement).open || e.target instanceof HTMLInputElement) return;
  const value = e.clipboardData?.getData('text/plain');
  if (value && /<svg\b/i.test(value)) {
    e.preventDefault();
    pasted(value);
  }
});
sampleSet();
