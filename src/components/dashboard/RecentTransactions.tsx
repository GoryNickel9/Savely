import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { ArrowRight, ChevronRight } from 'lucide-react';
import { format, parseISO } from 'date-fns';
import { it, enGB } from 'date-fns/locale';
import { type DateRange, filterByRange } from '@/lib/statistics/dashboardStats';
import type { Transaction } from '@/lib/types';
import CategoryTile from './CategoryTile';
import { formatEUR } from './format';

const filters = [['all', 'Tutte'], ['income', 'Entrate'], ['expense', 'Uscite']] as const;

export default function RecentTransactions({ transactions, range }: { transactions: Transaction[]; range: DateRange }) {
  const { t, i18n } = useTranslation();
  const [type, setType] = useState('all');
  const recent = useMemo(() => filterByRange(transactions, range)
    .filter(tx => type === 'all' || type === tx.type)
    .sort((a,b) => b.date.localeCompare(a.date)).slice(0, 5), [transactions, range, type]);

  return <section className="sv-panel sv-ledger">
    <header>
      <h2>{t('Transazioni recenti')}</h2>
      <Link to="/transactions">{t('Vedi tutte')}<ArrowRight size={14}/></Link>
    </header>
    <div className="sv-filters">{filters.map(([value, name]) =>
      <button key={value} onClick={() => setType(value)} aria-pressed={type === value}>{t(name)}</button>
    )}</div>
    {!recent.length && <p>{t('Nessuna transazione nel periodo selezionato')}</p>}
    {recent.map(row => <Link className="sv-movement" key={row.id} to="/transactions">
      <CategoryTile category={row.category}/>
      <div>
        <b>{row.description || row.category?.name || t('Transazione')}</b>
        {row.description && <small>{row.category?.name || t('Nessuna categoria')}</small>}
      </div>
      <time dateTime={row.date} title={row.date}>
        {format(parseISO(row.date), 'd MMM', {locale: i18n.language === 'en' ? enGB : it})}
      </time>
      <strong className={row.type === 'income' ? 'positive' : ''}>
        {row.type === 'income' ? '+' : '−'}{formatEUR(row.amount)}
      </strong>
      <ChevronRight size={15}/>
    </Link>)}
  </section>;
}
