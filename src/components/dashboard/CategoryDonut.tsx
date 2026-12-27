import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  categoryBreakdown,
  DateRange,
} from '@/lib/statistics/dashboardStats';
import { Transaction } from '@/lib/types';
import { formatEUR, formatPercent } from './format';

interface CategoryDonutProps {
  transactions: Transaction[];
  range: DateRange;
}

const palette = ['var(--sv-in)', 'var(--sv-out)', '#b79bff', '#54b7ee', '#f08ca9', '#06b6d4', '#a3a348', '#c482ca'];

export default function CategoryDonut({transactions,range}: CategoryDonutProps) {
  const { t } = useTranslation();
  const [selection,select] = useState<string>();
  const slices = useMemo(() => categoryBreakdown(transactions, range), [transactions, range]);
  const total = slices.reduce((sum,d) => sum+d.total,0);
  const active = slices.find(s => s.categoryId === selection);
  const color = (i:number) => palette[i % palette.length];
  const toggle = (id:string) => select(id === selection ? undefined : id);
  let offset = 0;
  return <section className="sv-panel sv-cats">
    <header><h2>{t('Spese per categoria')}</h2></header>
    {!total ? <p>{t('Nessuna transazione nel periodo selezionato')}</p> : <div className="sv-parts">
      <div className="sv-ring">
        <svg viewBox="0 0 120 120" aria-hidden>{slices.map((s,i) => {
            const start = offset;
            offset += s.percent;
            const gap = slices.length === 1 ? 0 : Math.min(.95,s.percent/4);
            return <circle key={s.categoryId} cx="60" cy="60" r="50" fill="none" stroke={color(i)}
              pathLength="100" strokeDasharray={(s.percent-gap)+' 100'} strokeDashoffset={-start} transform="rotate(-90 60 60)"
              strokeWidth={active === s ? 16 : 12} opacity={active && active !== s ? .35 : 1}
              onClick={() => toggle(s.categoryId)}>
              <title>{s.name || t("Nessuna categoria")} · {formatEUR(s.total)} · {formatPercent(s.percent)}</title>
            </circle>;
          })}</svg>
        <div><small>{active?.name || t('Uscite')}</small><strong>{formatEUR(active?.total ?? total)}</strong></div>
      </div>
      <ul tabIndex={0} aria-label={t('Spese per categoria')}>{slices.map((s,i) => <li key={s.categoryId}>
        <button title={(s.name || t("Nessuna categoria"))+" · "+formatEUR(s.total)+" · "+formatPercent(s.percent)} aria-pressed={active === s} onClick={() => toggle(s.categoryId)}>
          <i style={{background:color(i)}}/><span>{s.name || t('Nessuna categoria')}</span>
          <b>{active === s ? formatEUR(s.total) : formatPercent(s.percent,1)}</b>
        </button>
      </li>)}</ul>
    </div>}
  </section>;
}
