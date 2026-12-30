// Fixed-rate monthly model. All input values in INR, contributions at month end.
export type Plan={income:number;expenses:number;payments:number;balance:number;years:number;rate:number;invest:number;loan:number;apr:number;term:number;cost:number;loss:number;duration:number;raise:number};
export function emi(principal:number,apr:number,months:number){
 const r=apr/1200;
 return r?principal*r/(1-Math.pow(1+r,-months)):principal/months;
}
export function future(lump:number,monthly:number,rate:number,months:number){
 const r=rate/1200;
 if(!r)return lump+monthly*months;
 const factor=Math.pow(1+r,months);
 return lump*factor+monthly*(factor-1)/r;
}
export function projection(p:Plan, baseline=p){
 const payment=emi(p.loan,p.apr,p.term);
 let cash=p.balance-p.cost,assets=0,low=cash;
 const monthly=p.income-p.expenses-p.payments;
 const base=baseline.income-baseline.expenses-baseline.payments;
 const points=[{year:0,baseline:baseline.balance,scenario:cash,cash,assets}];
 for(let i=1;i<=12*p.years;i++){
  cash+=monthly+p.raise-(i<=p.duration?p.loss:0)-(i<=p.term?payment:0)-p.invest;
  assets=assets*(1+p.rate/1200)+p.invest;
  low=Math.min(low,cash);
  if(i%12===0)points.push({year:i/12,baseline:baseline.balance+i*base,scenario:cash+assets,cash,assets});
 }
 return {points,payment,low,end:points[points.length-1]};
}
export const scenarios:Record<string,Partial<Plan>>={
 'Home purchase':{loan:4000000,cost:800000,term:240,apr:8.5},
 'Car purchase':{loan:800000,cost:150000,term:60},
 'Job loss':{duration:6},'Salary increase':{raise:15000},
 'New business':{cost:300000,duration:6,loss:25000},
 Wedding:{cost:500000},Education:{cost:250000,loan:500000,term:84},
 'Early retirement':{duration:360,years:30},
 'Medical emergency':{cost:200000},'Increase SIP':{invest:10000}
};
export function parseEntry(q:string,month:string){
 const text=q.trim().replace(/,/g,'');
 if(/[$£€¥]|\b(USD|GBP|EUR|CAD|AUD|AED|JPY)\b/i.test(text))return;
 const n=text.match(/(?:₹|INR\s*|Rs\.?\s*)?(\d+(?:\.\d+)?)\s*(lakh|crore|k\b)?/i);
 if(!n||!/^\s*(?:add|set|create|log|record|new|make)\b/i.test(text))return;
 const amount=Number(n[1])*({lakh:1e5,crore:1e7,k:1000}[n[2]?.toLowerCase()]??1);
 const name=text.replace(n[0],' ').replace(/\b(add|set|create|log|record|a|an|new|make|monthly|budget|savings?|goal|expense|income|of|for|worth|on|at|to|inr)\b/gi,' ').replace(/\s+/g,' ').trim();
 const category=['Housing','Food','Shopping','Transport','Bills','Other'].find(c=>text.toLowerCase().includes(c.toLowerCase()));
 if(/budget/i.test(text))return {resource:'budgets',data:{name:category||'Other',date:month,threshold:80,amount}};
 if(/goal/i.test(text))return {resource:'goals',data:{name,amount,saved:0,extra:0}};
 if(/expense|income|spent/i.test(text))return {resource:'transactions',data:{description:name,amount,currency:'INR',kind:/income/i.test(text)?'INCOME':'EXPENSE',date:month+'-01',category:/income/i.test(text)?'Income':category||'Auto'}};
}
