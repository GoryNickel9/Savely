import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ArrowDownLeft, ArrowUpRight, PiggyBank, Plus, Wallet } from 'lucide-react';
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

export default function Dashboard() {
  const { t } = useTranslation();
  const personal = useTransactions('personal');
  const { budgets } = useBudgets();
  const { defaultCurrency } = useProfile();
  const [creating, setCreating] = useState(false);
  const [selection, setSelection] = useState<PeriodSelection>({ preset: 'mese-corrente' });
  const range = useMemo(() => resolvePeriod(selection), [selection]);
  const balanceQuery = useTransactionBalance(range.to, previousRange(range).to);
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
    ? computePeriodStats(transactions, range) : null, [transactions, range, personal.isError, personal.isLoading]);
  const unavailable = personal.isLoading ? t('Caricamento...') : t('Impossibile caricare le transazioni');
  const metrics = [
    { label: t('Saldo totale'), amount: balance?.balance, icon: Wallet,
      delta: balance ? percentChange(balance.balance, balance.previousBalance) : null },
    { label: t('Entrate'), amount: stats?.income, delta: stats?.deltaPercent.income, icon: ArrowDownLeft },
    { label: t('Uscite'), amount: stats?.expenses, delta: stats?.deltaPercent.expenses, icon: ArrowUpRight },
    { label: t('Risparmio'), amount: stats?.savings, delta: stats?.savingsRate, icon: PiggyBank },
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
          {metrics.map(({ label, amount, icon: Icon, delta }, i) => (
            <div key={label} className={'sv-stat m' + i}>
              <span><Icon size={17}/>{label}</span>
              <strong>{amount == null ? '—' : formatEUR(amount)}</strong>
              <small title={t(i === 3 ? 'del totale entrate' : 'Rispetto al periodo precedente')}>
                {i === 0 && !balance
                  ? t(balanceQuery.isError ? 'Impossibile caricare il saldo' : 'Caricamento...')
                  : delta == null ? t('Nessun confronto disponibile')
                  : (i !== 3 && delta > 0 ? '+' : '') + formatPercent(delta)}
                {i === 3 && delta != null && ' ' + t('del totale entrate')}
                {i === 0 && delta != null && ' ' + t('sul periodo precedente')}
              </small>
            </div>
          ))}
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
