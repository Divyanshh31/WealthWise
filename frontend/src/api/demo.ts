import {login} from './client';
import {create} from './resources';
/** A unique, disposable demo account with fictional records only. */
export async function createSampleWorkspace(){
 const id=crypto.randomUUID();await login({email:'sample-'+id.slice(0,12)+'@example.test',password:id,demo:true},true);
 const month=new Date().toISOString().slice(0,7);
 const nextDue=new Date(Date.now()+7*86400000).toISOString().slice(0,10);const seed:Promise<unknown>[]=[];
 for(let i=5;i>=0;i--){const date=new Date(Date.UTC(+month.slice(0,4),+month.slice(5)-1-i,2)).toISOString().slice(0,7);
  seed.push(create('transactions','personal',{description:'Salary',amount:125000,currency:'INR',kind:'INCOME',date:date+'-01',category:'Income'}),create('transactions','personal',{description:'Groceries',amount:13515+i*100,currency:'INR',kind:'EXPENSE',date:date+'-10',category:'Food'}),create('transactions','personal',{description:'Apartment rent',amount:21000,currency:'INR',kind:'EXPENSE',date:date+'-05',category:'Housing'}))}
 await Promise.all(seed);
 await Promise.all([create('goals','personal',{name:'Emergency fund',amount:250000,saved:180000,extra:10000}),create('goals','personal',{name:'New car',amount:800000,saved:320000,extra:15000}),create('budgets','personal',{name:'Food',amount:14000,threshold:80,date:month}),create('loans','personal',{name:'Home loan',amount:1500000,rate:8,months:120,date:nextDue}),create('trades','personal',{name:'Index fund',amount:1200,qty:100,side:'Buy',date:month+'-01'})])
}
