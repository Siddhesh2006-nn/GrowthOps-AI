import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {formActionId} from '../public/forms.js';
test('form routing uses the markup identifier even if an input named id shadows it',()=>{
  for(const route of ['sendForm','editCreative','leadStatus','changeForm']){
    const form={id:{name:'id',value:'fake-record-id'},getAttribute:key=>key==='id'?route:null};
    assert.equal(formActionId(form),route);
  }
  assert.equal(formActionId(null),null);
});
test('dashboard submit handler uses the safe route instead of the clobberable property',()=>{
  const source=readFileSync(new URL('../public/app.js',import.meta.url),'utf8');
  assert.match(source,/const f=e\.target,formId=formActionId\(f\)/);
  assert.match(source,/switch\(formId\)/);
  assert.doesNotMatch(source,/switch\(f\.id\)/);
});
