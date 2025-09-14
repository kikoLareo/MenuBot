#!/usr/bin/env node
import fs from 'node:fs/promises';
import path from 'node:path';
import Ajv from 'ajv';

const ajv = new Ajv({ allErrors: true, strict: false });

async function main() {
  const file = process.argv[2];
  if (!file) {
    console.error('Usage: validate-menu <path-to-json>');
    process.exit(2);
  }
  const schemaPath = path.resolve(process.cwd(), 'schemas', 'menu.schema.json');
  const schema = JSON.parse(await fs.readFile(schemaPath, 'utf8'));
  const data = JSON.parse(await fs.readFile(path.resolve(process.cwd(), file), 'utf8'));

  const validate = ajv.compile(schema);
  const ok = validate(data);
  if (!ok) {
    console.error('Invalid menu file:');
    for (const err of validate.errors) {
      console.error(`- ${err.instancePath} ${err.message}`);
    }
    process.exit(1);
  }
  // i18n coverage check (names/titles must exist in ES/GL/EN)
  const locales = ['es', 'gl', 'en'];
  const missing = [];
  for (const section of data.sections || []) {
    for (const loc of locales) {
      if (!section.title?.[loc]) missing.push(`section:${section.id}.title.${loc}`);
    }
    for (const item of section.items || []) {
      for (const loc of locales) {
        if (!item.name?.[loc]) missing.push(`item:${item.id}.name.${loc}`);
      }
    }
  }
  if (missing.length) {
    console.error('Missing i18n fields:');
    for (const m of missing) console.error(`- ${m}`);
    process.exit(1);
  }
  console.log('OK: menu is valid and i18n-complete');
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});

