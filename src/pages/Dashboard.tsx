import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ArrowDownLeft, ArrowUpRight, CalendarRange, PiggyBank, Plus, Wallet } from 'lucide-react';
import { format, isSameDay, isSameMonth, isSameYear } from 'date-fns';
import { enGB, it } from 'date-fns/locale';
import MainLayout from '@/components/layout/MainLayout';
import { Landscape } from '@/components/dashboard/Landscape';
import PeriodPicker from '@/components/dashboard/PeriodPicker';
import IncomeExpenseChart from '@/components/dashboard/IncomeExpenseChart';
import CategoryDonut from '@/components/dashboard/CategoryDonut';
import RecentTransactions from '@/components/dashboard/RecentTransactions';
import BudgetsWidget from '@/components/dashboard/BudgetsWidget';
import TransactionEditor from '@/components/TransactionEditor';
import { formatEUR, formatPercent } from '@/components/dashboard/format';
import { computePeriodStats, type PeriodSelection, percentChange, previousRange, resolvePeriod } from '@/lib/statistics/dashboardStats';
import { transactionEUR } from '@/lib/spendingForecast';
import { todayLocalISO } from '@/lib/utils';
import { useTransactions } from '@/hooks/useTransactions';
import { useBudgets } from '@/hooks/useBudgets';
import { useProfile } from '@/hooks/useProfile';
import { useTransactionBalance } from '@/hooks/useTransactionBalance';

function comparisonDates(from: Date, to: Date, language: string) {
  const locale = language === 'en' ? enGB : it;
  const end = format(to, 'd MMM yyyy', { locale });
  if (isSameDay(from, to)) return { end, period: end };
  const start = isSameMonth(from, to) ? 'd' : isSameYear(from, to) ? 'd MMM' : 'd MMM yyyy';
  return { end, period: format(from, start, { locale }) + '–' + end };
}

function percentageTone(value: number, lowerIsBetter: boolean) {
  const impact = lowerIsBetter ? -value : value;
  return impact > 0 ? 'positive' : impact < 0 ? 'negative' : undefined;
}

export default function Dashboard() {
  const { t, i18n } = useTranslation();
  const personal = useTransactions('personal');
  const { budgets } = useBudgets();
  const { defaultCurrency } = useProfile();
  const [creating, setCreating] = useState(false);
  const [selection, setSelection] = useState<PeriodSelection>({ preset: 'mese-corrente' });
  const range = useMemo(() => resolvePeriod(selection), [selection]);
  const previous = useMemo(() => previousRange(range, selection.preset), [range, selection.preset]);
  const comparison = comparisonDates(previous.from, previous.to, i18n.language);
  const selectedDates = comparisonDates(range.from, range.to, i18n.language).period;
  const comparisonLabel = selection.preset === 'mese-corrente'
    ? t('Rispetto allo scorso mese')
    : t('Rispetto al periodo precedente');
  const balanceQuery = useTransactionBalance(range.to, previous.to);
  const balance = balanceQuery.isError ? undefined : balanceQuery.data;

  // Period figures use the user's personal share at its recorded EUR rate.
  // Keep the cumulative balance independent of the history loaded by the browser.
  const transactions = useMemo(() => {
    try {
      return personal.transactions.map(tx => ({
        ...tx, amount: transactionEUR(tx), currency: 'EUR' as const, exchange_rate_eur: 1,
      }));
    } catch {
      return null;
    }
  }, [personal.transactions]);
  const stats = useMemo(() => transactions && !personal.isError && !personal.isLoading
    ? computePeriodStats(transactions, range, previous) : null, [transactions, range, previous, personal.isError, personal.isLoading]);
  const unavailable = personal.isLoading ? t('Caricamento...') : t('Impossibile caricare le transazioni');
  const metrics = [
    { kind: 'balance', label: t('Saldo totale'), amount: balance?.balance, icon: Wallet,
      delta: balance ? percentChange(balance.balance, balance.previousBalance) : null },
    { kind: 'income', label: t('Entrate'), amount: stats?.income, delta: stats?.deltaPercent.income, icon: ArrowDownLeft },
    { kind: 'expenses', label: t('Uscite'), amount: stats?.expenses, delta: stats?.deltaPercent.expenses, icon: ArrowUpRight },
    { kind: 'savings', label: t('Risparmio'), amount: stats?.savings, delta: stats?.deltaPercent.savings, icon: PiggyBank },
  ];

  return (
    <MainLayout>
      <header className="sv-heading">
        <h1>{t('Panoramica')}</h1>
        <div>
          <PeriodPicker selection={selection} onChange={setSelection} />
          <button type="button" className="sv-new" aria-label={t('Nuova Transazione')} onClick={() => setCreating(true)}>
            <Plus size={18}/><span>{t('Nuova transazione')}</span>
          </button>
        </div>
      </header>
      {creating && <TransactionEditor editingTransaction={null} defaultCurrency={defaultCurrency}
        defaultDate={todayLocalISO(range.to)} mutations={personal} onClose={() => setCreating(false)} />}
      <div className="sv-board">
        <section className="sv-summary" aria-label={t('Indicatori principali')}>
          <Landscape />
          {metrics.map(({ kind, label, amount, icon: Icon, delta }, i) => (
            <div key={kind} className={'sv-stat m' + i}>
              <span><Icon size={17}/>{label}</span>
              <strong>{amount == null ? '—' : formatEUR(amount)}</strong>
              <small>
                {kind === 'balance' && !balance
                  ? t(balanceQuery.isError ? 'Impossibile caricare il saldo' : 'Caricamento...')
                  : delta == null ? <abbr title={t('Nessun confronto disponibile')}>{t('N/D')}</abbr>
                  : <b className={percentageTone(delta, kind === 'expenses')}>
                      {delta > 0 ? '+' : ''}{formatPercent(delta)}
                    </b>}
                {kind === 'balance'
                  ? delta != null && <span>{t('Rispetto al saldo del {{date}}', {date: comparison.end})}</span>
                  : <span>{comparisonLabel}</span>}
                {kind !== 'balance' && <span>{comparison.period}</span>}
              </small>
            </div>
          ))}
          {stats && <div className="sv-savings-rate">
            <span>{t('Risparmio sulle entrate')}</span>
            <b className={stats.income > 0 ? percentageTone(stats.savingsRate, false) : undefined}>
              {stats.income > 0 ? formatPercent(stats.savingsRate) : t('N/D')}
            </b>
            <small><CalendarRange size={13} aria-hidden />{selectedDates}</small>
          </div>}
        </section>
        {stats && transactions ? <>
          <BudgetsWidget budgets={budgets} transactions={personal.transactions} />
          <IncomeExpenseChart transactions={transactions} range={range} />
          <CategoryDonut transactions={transactions} range={range} />
          <RecentTransactions transactions={transactions} range={range} />
        </> : <p className="sv-panel sv-limits" role="status">{unavailable}</p>}
      </div>
    </MainLayout>
  );
}
