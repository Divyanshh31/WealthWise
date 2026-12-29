import { useEffect, useState } from 'react';
import TechText from './tech-text/TechText';
import './brand-wordmark.css';

const name = 'WealthWise AI';

export function BrandWordmark() {
  const [interactive, setInteractive] = useState(false);

  useEffect(() => {
    const query = matchMedia('(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)');
    const update = () => setInteractive(query.matches);
    update();
    query.addEventListener('change', update);
    return () => query.removeEventListener('change', update);
  }, []);

  return (
    <span className="brand-wordmark">
      <span className="brand-wordmark-label">{name}</span>
      {interactive && (
        <span className="brand-wordmark-effect" aria-hidden="true">
          <TechText
            text={name}
            fontFamily="Manrope, system-ui, sans-serif"
            fontSize={21}
            fontWeight={800}
            letterSpacing={-0.02}
            align="left"
            reveal="area"
            reach={23}
            softness={0.5}
            dashLength={2}
            dashGap={1.4}
            strokeWidth={1}
            labels={false}
            guides={false}
            draggable={false}
            selection={false}
            clickKick={false}
            sweep={false}
            specks={0}
          />
        </span>
      )}
    </span>
  );
}
