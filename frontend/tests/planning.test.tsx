import {describe,it,expect} from 'vitest';
import {projection,emi,future,parseEntry,type Plan} from '../src/components/planning';

const plan:Plan={balance:1000,expenses:300,income:1500,payments:200,invest:100,years:2,rate:0,
 loan:1200,apr:0,term:12,cost:100,loss:100,duration:3,raise:0};
describe('Planning tools',()=>{
 it('stops loan payments and income loss on their boundaries',()=>{
  const r=projection(plan);
  expect(r.payment).toBe(100);
  expect(r.points[1].scenario).toBe(11400);
  expect(r.end.scenario).toBe(23400);
  expect(r.end.cash).toBe(21000);
  expect(r.end.assets).toBe(2400);
  expect(r.end.baseline).toBe(25000);
 });
 it('detects cash shortfalls even if investments are positive',()=>{
  expect(projection({...plan,cost:5000}).low).toBe(-4000);
 });
 it('supports zero rates and end-of-month deposits',()=>{
  expect(emi(1200,0,12)).toBe(100);
  expect(future(1000,100,0,10)).toBe(2000);
  expect(future(1000,100,12,2)).toBeCloseTo(1221.1);
 });
 it('prepares INR entries without changing the ledger',()=>{
  expect(parseEntry('Add ₹450 expense for Swiggy','2026-12')?.data).toMatchObject({description:'Swiggy',amount:450});
  expect(parseEntry('Create a monthly food budget of ₹8,000','2026-12')?.data).toMatchObject({name:'Food',amount:8000});
  expect(parseEntry('Create a goal for holiday worth ₹2 lakh','2026-12')?.data.amount).toBe(200000);
  expect(parseEntry('Add $300 expense for travel','2026-12')).toBeUndefined();
 });
});
