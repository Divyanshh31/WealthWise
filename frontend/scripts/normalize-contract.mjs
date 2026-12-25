import fs from 'node:fs';
const spec=JSON.parse(fs.readFileSync('../openapi.json','utf8'));
function visit(x){if(!x||typeof x!=='object')return;
if(x.type==='object'&&Array.isArray(x.enum)&&x.enum.every(v=>typeof v==='string'))x.type='string';
if(x.type==='object'&&x.format==='date')x.type='string';
if(x.type==='object'&&x.format==='int32')x.type='integer';
for(const v of Object.values(x))visit(v)}
visit(spec);fs.writeFileSync('openapi.normalized.json',JSON.stringify(spec));
