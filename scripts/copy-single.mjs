import { copyFileSync, mkdirSync } from 'node:fs';

mkdirSync('artifacts', { recursive: true });
copyFileSync('dist-single/index.html', 'artifacts/tiefenfang.html');
console.log('Wrote artifacts/tiefenfang.html');
