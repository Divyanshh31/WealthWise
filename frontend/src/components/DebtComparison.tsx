import {useState} from 'react';
import {useTranslation} from 'react-i18next';
import {fmt} from './ui';
import {emi} from './planning';

export function DebtComparison({principal,apr,months,locale}:{principal:number;apr:number;months:number;locale:string}){
 const {t}=useTranslation();
 const [input,setInput]=useState(5000);
 if(!(principal>0&&apr>=0&&months>=1&&months<=1200))return null;
 const extra=Math.min(principal,Math.max(0,input));
 const payment=emi(principal,apr,months);
 const rate=apr/1200;
 const remaining=principal-extra;
 const rawTerm=rate===0?remaining/payment:-Math.log1p(-remaining*rate/payment)/Math.log1p(rate);
 const newTerm=Math.min(months,Math.max(0,Math.ceil(rawTerm-1e-8)));
 const fullPayments=Math.max(0,newTerm-1);
 const growth=Math.pow(1+rate,fullPayments);
 const tail=newTerm===0?0:Math.max(0,(remaining*growth-payment*(rate?(growth-1)/rate:fullPayments))*(1+rate));
 const interest=Math.max(0,payment*months-principal);
 const changedInterest=Math.max(0,fullPayments*payment+tail-remaining);
 const money=(value:number)=>fmt(value,'INR',locale);
 return <details className="record-details">
  <summary>{t('Compare a prepayment')}</summary>
  <label>{t('One-time prepayment')} (INR) <input type="number" min={0} max={principal} value={input} onChange={e=>setInput(Number(e.target.value))}/></label>
  <p>{t('Fixed rate, same monthly payment, and no fees. The estimate starts from the recorded balance and term.')}</p>
  <div className="table-scroll"><table>
   <thead><tr><th scope="col">{t('Measure')}</th><th scope="col">{t('Current plan')}</th><th scope="col">{t('With prepayment')}</th></tr></thead>
   <tbody><tr><th scope="row">{t('Total interest')}</th><td>{money(interest)}</td><td>{money(changedInterest)}</td></tr>
    <tr><th scope="row">{t('Months')}</th><td>{months}</td><td>{newTerm}</td></tr></tbody>
  </table></div>
  <p>{t('Interest saved')} <strong>{money(Math.max(0,interest-changedInterest))}</strong></p>
 </details>;
}
