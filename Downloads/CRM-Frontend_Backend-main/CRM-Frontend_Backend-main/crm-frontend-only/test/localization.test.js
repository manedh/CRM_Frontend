import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {dictionaries,translate} from '../src/i18n/catalog.js';

test('both language catalogs cover navigation for all roles',()=>{
  const navigation=readFileSync(new URL('../src/components/layout/navConfig.js',import.meta.url),'utf8');
  const labels=[...navigation.matchAll(/(?:label:|group:)\s*'([^']+)'|employeeItem\('([^']+)'/g)].map(match=>match[1]||match[2]);
  for(const language of ['hi','mr'])for(const label of labels){assert.ok(dictionaries[language][label],`${language}: ${label}`);assert.notEqual(translate(language,label),label);}
});
test('translations preserve identifiers, unknown customer text and interpolation values',()=>{
  for(const language of ['en','hi','mr']){
    assert.equal(translate(language,'Asha Patil'), 'Asha Patil');
    assert.equal(translate(language,123),123);
    assert.ok(translate(language,'Edit lead LD-123').endsWith('LD-123'));
    const label=translate(language,'Page {page} of {total}',{page:2,total:10});
    assert.ok(label.includes('2')&&label.includes('10'));assert.ok(!label.includes('{page}'));
  }
});
test('stored status codes are translated for display without modifying source values',()=>{
  const status='DOCUMENTS_PENDING';assert.equal(translate('hi',status),'दस्तावेज़ लंबित');assert.equal(status,'DOCUMENTS_PENDING');
  assert.equal(translate('en','Save changes'),'Save changes');
  assert.equal(translate('hi','Archive '),'संग्रहित करें ');
});
