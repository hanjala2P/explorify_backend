import fs from 'node:fs';

const targetPath = 'e:/bd calling/explorify/backend/src/app/utils/sslcommerz.ts';
let content = fs.readFileSync(targetPath, 'utf8');


content = content.replace(/data\.length/g, 'data.toString().length');


content = content.replace(/http\.request/gi, 'https.request');

fs.writeFileSync(targetPath, content);
process.stdout.write('File updated successfully\n');
