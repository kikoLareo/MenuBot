#!/usr/bin/env node
import fs from 'node:fs/promises';
import path from 'node:path';
import Ajv from 'ajv';

const ajv = new Ajv({ allErrors: true, strict: false });

async function validateFile(schema, file) {
  const data = JSON.parse(await fs.readFile(file, 'utf8'));
  const validate = ajv.compile(schema);
  const ok = validate(data);
  const rel = path.relative(process.cwd(), file);
  if (!ok) {
    console.error(`Invalid: ${rel}`);
    for (const err of validate.errors) console.error(`  - ${err.instancePath} ${err.message}`);
    return false;
  }
  // i18n minimal check
  const locales = ['es','gl','en'];
  const missing = [];
  for (const s of data.sections||[]) {
    for (const loc of locales) if (!s.title?.[loc]) missing.push(`${rel} section:${s.id}.title.${loc}`);
    for (const it of s.items||[]) for (const loc of locales) if (!it.name?.[loc]) missing.push(`${rel} item:${it.id}.name.${loc}`);
  }
  if (missing.length) {
    console.error(`i18n missing in ${rel}`);
    for (const m of missing) console.error('  -', m);
    return false;
  }
  console.log('OK:', rel);
  return true;
}

async function main(){
  const schemaPath = path.resolve(process.cwd(), 'schemas', 'menu.schema.json');
  const schema = JSON.parse(await fs.readFile(schemaPath, 'utf8'));
  const dir = path.resolve(process.cwd(), 'data', 'menus');
  const entries = await fs.readdir(dir);
  let ok = true;
  for (const name of entries) {
    if (!name.endsWith('.json')) continue;
    const file = path.join(dir, name);
    const passed = await validateFile(schema, file);
    ok = ok && passed;
  }
  process.exit(ok ? 0 : 1);
}

main().catch((e)=>{ console.error(e); process.exit(1); });

