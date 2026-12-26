// Stamps index.html with a version made from the contents of the site's files.
// Browsers cache each file separately; the version keeps old and new apart.
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const root = new URL('../', import.meta.url);
const read = (file) => readFileSync(new URL(file, root), 'utf8');

export function stamp(html) {
  const modules = readdirSync(new URL('src/', root)).sort().map((f) => `src/${f}`);
  const files = [...modules, 'css/style.css', 'vendor/matter.min.js'];
  const hash = createHash('sha256');
  for (const f of files) hash.update(f).update(read(f));
  const v = hash.digest('hex').slice(0, 10);
  const imports = Object.fromEntries(modules.map((f) => [`./${f}`, `./${f}?v=${v}`]));
  return html
    .replace(/(<script type="importmap">)[\s\S]*?(<\/script>)/, (_, open, close) => `${open}\n${JSON.stringify({ imports }, null, 2)}\n${close}`)
    .replace(/((?:src|href)="(?:src|css|vendor)\/[^"?]+)(?:\?v=\w+)?"/g, (_, url) => `${url}?v=${v}"`);
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  writeFileSync(new URL('index.html', root), stamp(read('index.html')));
}
