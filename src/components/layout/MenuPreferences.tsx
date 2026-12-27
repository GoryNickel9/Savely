import { useEffect, useRef, useState, type PointerEvent } from 'react';
import BackPageHeading from '@/components/layout/BackPageHeading';
import { useTranslation } from 'react-i18next';
import {
  ChevronUp, ChevronDown, GripVertical, LockKeyhole, Menu,
  RotateCcw, Smartphone, type LucideIcon,
} from 'lucide-react';

export type Item = [string, string, LucideIcon];
export type MenuState = { order:string[]; hidden:string[] };
type Props = {
  fixed:Item[];
  items:Item[];
  menu:MenuState;
  onChange:(next:MenuState)=>void;
  reset:()=>void;
  storageError:boolean;
};
type Drag = { from:number; to:number; offset:number };

function move<T>(items:T[], from:number, to:number) {
  const next = [...items];
  next.splice(to,0,...next.splice(from,1));
  return next;
}

export function MenuPreferences({ fixed, items, menu, onChange, reset, storageError }:Props) {
  const {t} = useTranslation();
  const [drag,setDrag] = useState<Drag | null>(null);
  const list = useRef<HTMLOListElement>(null);
  const stop = useRef<(() => void) | null>(null);
  useEffect(() => () => stop.current?.(),[]);

  function reorder(from:number,to:number) {
    if (from === to) return;
    // Reorder only authorized entries. Retain the positions of unavailable modules.
    const sequence = move(items, from, to).map(([id]) => id);
    const available = new Set(sequence);
    let index = 0;
    onChange({ ...menu, order: menu.order.map(id => available.has(id) ? sequence[index++] : id) });
  }
  function toggle(id:string) {
    const hidden = menu.hidden.includes(id)
      ? menu.hidden.filter(path => path !== id)
      : [...menu.hidden,id];
    onChange({...menu,hidden});
  }

  function begin(event:PointerEvent<HTMLSpanElement>, from:number) {
    if (!event.isPrimary || event.button !== 0 || !list.current || stop.current) return;
    event.preventDefault();
    const handle = event.currentTarget;
    const pointer = event.pointerId;
    const rowHeight = list.current.children[from].getBoundingClientRect().height;
    const origin = event.clientY + window.scrollY;
    let y = event.clientY;
    let frame = 0;
    const track = () => {
      const offset = Math.min((items.length-1-from)*rowHeight, Math.max(-from*rowHeight, y+window.scrollY-origin));
      return {from, to:from+Math.round(offset/rowHeight), offset};
    };
    const follow = () => {
      // Scroll even when a finger stays still near the edge of a small screen.
      const bottom = document.querySelector('.sv-mobile')?.getBoundingClientRect().height || 0;
      const edge = window.innerHeight-bottom-38;
      const speed = y < 72 ? y-72 : Math.max(0,y-edge);
      if (speed) window.scrollBy(0,Math.max(-12,Math.min(12,speed/3)));
      const next = track();
      setDrag(previous => previous?.offset === next.offset ? previous : next);
      frame = requestAnimationFrame(follow);
    };
    const update = (e:globalThis.PointerEvent) => { if (e.pointerId === pointer) y = e.clientY; };
    const finish = (e:globalThis.PointerEvent) => {
      if (e.pointerId !== pointer) return;
      stop.current?.();
      setDrag(null);
      if (e.type === 'pointerup') {
        y = e.clientY;
        reorder(from,track().to);
      }
    };
    stop.current = () => {
      cancelAnimationFrame(frame);
      handle.removeEventListener('pointermove',update);
      handle.removeEventListener('pointerup',finish);
      handle.removeEventListener('lostpointercapture',finish);
      stop.current = null;
    };
    handle.setPointerCapture(pointer);
    handle.addEventListener('pointermove',update);
    handle.addEventListener('pointerup',finish);
    handle.addEventListener('lostpointercapture',finish);
    follow();
  }

  const preview = drag ? move(items,drag.from,drag.to) : items;
  const visible = preview.filter(([id]) => !menu.hidden.includes(id));
  const mobile:Item[] = [...fixed,...visible.slice(0,2),['more','Altro',Menu]];
  return <section className="sv-prefs">
    <header>
      <BackPageHeading
        to="/settings#menu"
        backLabel={t('Torna alle opzioni')}
        title={t('Personalizza menu')}
        subtitle={t('Trascina le voci o usa le frecce. Le modifiche si salvano automaticamente.')}
      />
      <button type="button" onClick={reset}><RotateCcw size={15}/>{t('Ripristina menu')}</button>
    </header>
    {storageError && <p role="alert">{t('Il browser non consente di salvare il menu su questo dispositivo.')}</p>}
    <div className="sv-pref-grid">
      <div className="sv-panel">
        <div className="sv-pins" aria-label={t('Voci fisse')}>
          {fixed.map(([id,label,Icon]) => <span key={id}><Icon size={16}/>{t(label)}<LockKeyhole size={13}/></span>)}
        </div>
        <ol ref={list} aria-label={t('Voci del menu')}>
          {items.map(([id,label,Icon],index) => {
            const enabled = !menu.hidden.includes(id);
            const active = drag?.from === index;
            const shift = preview.indexOf(items[index])-index;
            return <li key={id} data-id={id} data-moving={active} data-enabled={enabled}
              style={{transform:active ? 'translateY('+drag.offset+'px)' : 'translateY('+shift*100+'%)'}}>
              <span className="sv-grip" title={t('Trascina')} onPointerDown={e => begin(e,index)}><GripVertical size={19}/></span>
              <Icon size={18}/><span className="sv-row-label">{t(label)}</span>
              <button type="button" aria-label={t('Sposta su')+' '+t(label)} disabled={index===0}
                onClick={() => reorder(index,index-1)}><ChevronUp size={18}/></button>
              <button type="button" aria-label={t('Sposta giù')+' '+t(label)} disabled={index===items.length-1}
                onClick={() => reorder(index,index+1)}><ChevronDown size={18}/></button>
              <input aria-label={t(label)} role="switch" type="checkbox" checked={enabled} onChange={() => toggle(id)}/>
            </li>;
          })}
        </ol>
      </div>
      <aside className="sv-panel sv-phone-preview">
        <h2><Smartphone size={18}/>{t('Barra mobile')}</h2>
        <div aria-live="polite">{mobile.map(([id,label,Icon]) =>
          <span key={id}><Icon size={19}/><small>{t(label)}</small></span>)}</div>
        <p>{t('Le prime due voci visibili affiancano Dashboard e Transazioni. Le altre sono in Altro.')}</p>
      </aside>
    </div>
  </section>;
}
