import { copyFileSync, mkdirSync, writeFileSync } from 'node:fs';

mkdirSync('docs', { recursive: true });
copyFileSync('dist-single/index.html', 'docs/index.html');
writeFileSync('docs/.nojekyll', '');
console.log('Wrote docs/index.html and docs/.nojekyll');
