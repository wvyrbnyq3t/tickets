import assert from 'node:assert/strict';
import test from 'node:test';
import { availableHours } from '../src/features/orders/hourGroups.ts';
test('groups by start hour and removes only fully unavailable hours',()=>{
  const slot=(start,disabled)=>({id:start,start,name:start,desc:'',disabled});
  const mixed=[slot('14:10',true),slot('13:50',false),slot('13:00',true),slot('15:00',false)];
  const groups=availableHours(mixed);
  assert.deepEqual(groups.map(([hour,slots])=>[hour,slots.map(s=>s.start)]),[['13:00',['13:00','13:50']],['15:00',['15:00']]]);
  assert.deepEqual(availableHours(mixed.map(s=>({...s,disabled:true}))),[]);
  assert.deepEqual(availableHours([]),[]);
});
