import i18next from 'i18next';import {initReactI18next} from 'react-i18next';import ICU from 'i18next-icu';
import en from './locales/en-IN.json';import hi from './locales/hi-IN.json';import bn from './locales/bn-IN.json';import mr from './locales/mr-IN.json';import ta from './locales/ta-IN.json';import te from './locales/te-IN.json';
export const locales=['en-IN','hi-IN','bn-IN','mr-IN','ta-IN','te-IN'];
export const languageNames=['English','\u0939\u093f\u0928\u094d\u0926\u0940','\u09ac\u09be\u0982\u09b2\u09be','\u092e\u0930\u093e\u0920\u0940','\u0ba4\u0bae\u0bbf\u0bb4\u0bcd','\u0c24\u0c46\u0c32\u0c41\u0c17\u0c41'];
i18next.on('languageChanged',language=>{document.documentElement.lang=language});
void i18next.use(ICU).use(initReactI18next).init({resources:{'en-IN':{translation:en},'hi-IN':{translation:hi},'bn-IN':{translation:bn},'mr-IN':{translation:mr},'ta-IN':{translation:ta},'te-IN':{translation:te}},lng:localStorage.getItem('lang')||'en-IN',fallbackLng:'en-IN',keySeparator:false,interpolation:{escapeValue:false}});
export default i18next;


