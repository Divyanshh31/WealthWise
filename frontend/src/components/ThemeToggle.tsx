import {useState} from 'react';
import {wipeTheme} from './motion';
export function ThemeToggle(){
 const [dark,setDark]=useState(()=>document.documentElement.dataset.theme==='dark');
 function change(next:boolean){setDark(next);localStorage.setItem('ww-theme',next?'dark':'light')}
 return <button className="icon theme-toggle" aria-label="Toggle dark mode" aria-pressed={dark} onClick={e=>wipeTheme(!dark,change,e.currentTarget)}><span className="nav-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><path d={dark?'M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10 M12 1v3 M12 20v3 M1 12h3 M20 12h3 M4 4l2 2 M18 18l2 2 M20 4l-2 2 M6 18l-2 2':'M20 15A9 9 0 0 1 9 4a9 9 0 1 0 11 11'}/></svg></span></button>
}
