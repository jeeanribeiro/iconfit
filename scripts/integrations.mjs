import { build } from 'esbuild';
import { readFileSync, writeFileSync, mkdirSync, copyFileSync } from 'node:fs';
import { zipSync } from 'fflate';
const root = 'integrations/build/';
for (const target of ['figma', 'vscode']) {
  mkdirSync(root + target, { recursive: true });
  for (const name of [target === 'figma' ? 'manifest.json' : 'package.json', 'README.md']) {
    copyFileSync('integrations/' + target + '/' + name, root + target + '/' + name);
  }
  copyFileSync('LICENSE', root + target + '/LICENSE');
}
const common = {
  bundle: true,
  minify: true,
  legalComments: 'inline',
  alias: { svgo: 'svgo/browser' },
};
await build({
  ...common,
  entryPoints: ['integrations/vscode/activate.mjs'],
  format: 'cjs',
  platform: 'node',
  target: 'node18',
  external: ['vscode'],
  outfile: root + 'vscode/extension.cjs',
});
await build({
  entryPoints: ['integrations/figma/code.js'],
  target: 'es2017',
  outfile: root + 'figma/code.js',
});
const result = await build({
  ...common,
  entryPoints: ['integrations/figma/panel.mjs'],
  write: false,
  format: 'iife',
  platform: 'browser',
  target: 'es2020',
});
const panel = readFileSync('integrations/figma/ui.html', 'utf8').replace(
  '<!-- bundle -->',
  () => '<script>' + result.outputFiles[0].text.replaceAll('</script', '<\\/script') + '</script>',
);
writeFileSync(root + 'figma/ui.html', panel);
const files = Object.fromEntries(
  ['manifest.json', 'code.js', 'ui.html', 'README.md', 'LICENSE'].map((file) => [
    file,
    readFileSync(root + 'figma/' + file),
  ]),
);
writeFileSync(root + 'iconfit-figma.zip', zipSync(files));
