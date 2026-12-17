'use strict';

/**
 * Gera `entrelacos-experiencias.html`: um único arquivo HTML, offline,
 * com a galeria dos 6 modelos e as experiências interativas completas
 * (os mesmos módulos usados no site, sem o backend).
 *
 *   node tools/build-standalone.js
 */

const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

function stripModule(code) {
  return code
    .replace(/^export\s+\{[^}]*\}\s+from\s+['"][^'"]+['"];?\s*$/gm, '')
    .replace(/^import[\s\S]*?from\s+['"][^'"]+['"];\s*$/gm, '')
    .replace(/^export\s+\{[^}]*\};?\s*$/gm, '')
    .replace(/^export\s+/gm, '');
}

const plainModules = [
  'public/js/api.js',
  'public/js/music.js',
  'public/js/effects.js',
  'public/js/templates/shared.js',
];

const templateModules = [
  ['public/js/templates/nossa-historia.js', 'TemplateNossaHistoria'],
  ['public/js/templates/retrospectiva.js', 'TemplateRetrospectiva'],
  ['public/js/templates/carta.js', 'TemplateCarta'],
  ['public/js/templates/nosso-tempo.js', 'TemplateNossoTempo'],
  ['public/js/templates/caixa.js', 'TemplateCaixa'],
  ['public/js/templates/pedido.js', 'TemplatePedido'],
];

const jsChunks = [];
for (const file of plainModules) {
  jsChunks.push(`/* ===== ${file} ===== */\n${stripModule(read(file)).trim()}`);
}
for (const [file, name] of templateModules) {
  jsChunks.push(
    `/* ===== ${file} ===== */\nconst ${name} = (function () {\n${stripModule(read(file)).trim()}\n\nreturn { render };\n})();`
  );
}
jsChunks.push(
  `/* ===== public/js/demo.js ===== */\nconst Demo = (function () {\n${stripModule(read('public/js/demo.js')).trim()}\n\nreturn { demoGift };\n})();`
);
jsChunks.push(`/* ===== controlador ===== */\n${read('tools/standalone-controller.js').trim()}`);
const js = jsChunks.join('\n\n');

const css = ['public/css/base.css', 'public/css/gift.css', 'public/css/standalone.css']
  .map((file) => `/* ===== ${file} ===== */\n${read(file).trim()}`)
  .join('\n\n');

const logoData = `data:image/svg+xml;base64,${Buffer.from(read('public/assets/logo-mark.svg')).toString('base64')}`;
const faviconData = `data:image/svg+xml;base64,${Buffer.from(read('public/assets/favicon.svg')).toString('base64')}`;

const html = read('tools/standalone-shell.html')
  .replace('{{CSS}}', () => css)
  .replace('{{JS}}', () => js)
  .replace('{{LOGO}}', () => logoData)
  .replace('{{FAVICON}}', () => faviconData);

const outputs = [path.join(ROOT, 'index.html'), path.join(ROOT, 'docs', 'index.html')];
fs.mkdirSync(path.join(ROOT, 'docs'), { recursive: true });
for (const out of outputs) {
  fs.writeFileSync(out, html, 'utf8');
  console.log(`Gerado: ${out}`);
}

const notFoundHtml = read('tools/standalone-404.html').replace('{{LOGO}}', () => logoData);
for (const out of [path.join(ROOT, '404.html'), path.join(ROOT, 'docs', '404.html')]) {
  fs.writeFileSync(out, notFoundHtml, 'utf8');
  console.log(`Gerado: ${out}`);
}
console.log(`Tamanho: ${(Buffer.byteLength(html) / 1024).toFixed(0)} KB`);
