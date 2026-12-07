const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const target = path.join(root, 'dist', 'bili-tidy');
fs.mkdirSync(target, {recursive: true});
fs.cpSync(path.join(root, 'extension'), target, {recursive: true});
fs.copyFileSync(path.join(root, 'README.md'), path.join(target, 'README.md'));
fs.copyFileSync(path.join(root, 'VALIDATION.md'), path.join(target, 'VALIDATION.md'));
console.log(`Load unpacked extension from: ${target}`);
