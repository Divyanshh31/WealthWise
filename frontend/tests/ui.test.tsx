import {describe,it,expect} from 'vitest';
import {render,screen} from '@testing-library/react';
import {fmt,Card,ErrorText} from '../src/components/ui';
import {params} from '../src/api/resources';
describe('finance presentation',()=>{
 it('never renders unavailable currency as zero',()=>expect(fmt(null)).toBe('\u2014'));
 it('formats INR and JPY',()=>{expect(fmt(1234,'INR')).toContain('1,234');expect(fmt(12.34,'JPY')).not.toContain('.34')});
 it('includes scope and correctly encodes search',()=>{const q=new URLSearchParams(params('family',{q:'rent & bills',size:50,category:''}));expect(q.get('scope')).toBe('family');expect(q.get('q')).toBe('rent & bills');expect(q.has('category')).toBe(false)});
 it('renders meaningful headings and alerts',()=>{render(<Card title="Budget"><ErrorText error={new Error('Missing rate')}/></Card>);expect(screen.getByRole('heading',{name:'Budget'})).toBeTruthy();expect(screen.getByRole('alert').textContent).toBe('Missing rate')});
});

