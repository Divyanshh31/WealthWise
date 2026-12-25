import type { components, paths } from './schema';
export type ApiPaths = paths;
export type Currency = 'INR'|'USD'|'EUR'|'GBP'|'JPY'|'AED'|'CAD'|'AUD';
export type Scope='personal'|'family';
export type Grant={accessToken:string;expiresIn:number;sessionId:string};
export type Account={email:string;language:string;currency:Currency;verified:boolean;is_demo:boolean};
export type Family={me:string;label?:string;family?:string;creator?:string;accepted?:boolean;role?:'OWNER'|'ADMIN'|'MEMBER'|'VIEWER';members?:{account:string;email:string;role:string}[];pending?:{id:string;email:string}[]};
export type Money={amount:number|null;displayCurrency:Currency;rateSource:string;rateDate:string|null;combinedAvailable:boolean;subtotals:Partial<Record<Currency,number>>};
export type Row<T>= {id:string;ownerId:string;family:string|null;version:number;createdAt:string;updatedAt:string;data:T};
export type Transaction={description:string;amount:number;currency:Currency;kind:'INCOME'|'EXPENSE';date:string;category:string};
export type Dashboard=components['schemas']['Dashboard'];
export type Page<T>= {items:Row<T>[];nextCursor:string|null};
export type Problem={code?:string;errors?:Record<string,string>;status?:number;detail?:string};
export type Notice={id:string;subject:string;body:string;type:string;created_at:string;read_at:string|null};

