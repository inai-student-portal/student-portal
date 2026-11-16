import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

const src = fileURLToPath(new URL('../src/', import.meta.url));
const locales = ['en', 'ky', 'de'];
const catalogs = Object.fromEntries(locales.map(locale => [
  locale, JSON.parse(readFileSync(resolve(src, `lib/messages/${locale}.json`), 'utf8')),
]));
const placeholders = text => [...text.matchAll(/\{\d+\}/g)].map(match => match[0]).sort();
const reference = Object.keys(catalogs.en).sort();

for (const [locale, catalog] of Object.entries(catalogs)) {
  assert.deepEqual(Object.keys(catalog).sort(), reference, `${locale}: catalog key parity`);
  for (const [key, value] of Object.entries(catalog)) {
    assert(value.trim(), `${locale}: empty translation for ${key}`);
    assert.deepEqual(placeholders(value), placeholders(key), `${locale}: placeholders for ${key}`);
  }
}

for (const path of readdirSync(src, { recursive: true })) {
  if (!/\.tsx?$/.test(path) || path.startsWith('data/')) continue;
  const source = ts.createSourceFile(path, readFileSync(resolve(src, path), 'utf8'), ts.ScriptTarget.Latest, true);
  function walk(node) {
    if (ts.isCallExpression(node) && ts.isIdentifier(node.expression) && node.expression.text === 'msg') {
      const [key, ...values] = node.arguments;
      if (key && ts.isStringLiteral(key)) {
        const text = key.text.trim().replace(/\s+/g, ' ');
        for (const locale of locales) {
          assert(Object.hasOwn(catalogs[locale], text), `${path}: missing ${locale} translation for ${text}`);
        }
        for (const token of placeholders(text)) {
          assert(Number(token.slice(1, -1)) < values.length, `${path}: missing argument for ${text}`);
        }
      }
    }
    ts.forEachChild(node, walk);
  }
  walk(source);
}
console.log(`Localization check passed for ${reference.length} messages in ${locales.length} translated catalogs.`);
