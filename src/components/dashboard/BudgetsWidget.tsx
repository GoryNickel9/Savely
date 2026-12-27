import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { ArrowRight } from 'lucide-react';
import CategoryTile from './CategoryTile';
import BudgetProgress from '@/components/BudgetProgress';
import { Budget, Transaction } from '@/lib/types';
import { getBudgetReferenceSpending } from '@/lib/budgetSpending';
import { todayLocalISO } from '@/lib/utils';
import { useSpendingForecast } from '@/hooks/useSpendingForecast';
import { formatEUR, formatPercent } from './format';

interface BudgetsWidgetProps {
  budgets: Budget[];
  transactions: Transaction[];
}

/** Numero massimo di budget mostrati nel widget. */
const MAX_ITEMS = 4;

export default function BudgetsWidget({ budgets, transactions }: BudgetsWidgetProps) {
  const { t } = useTranslation();
  const remote = useSpendingForecast(todayLocalISO(), budgets.length > 0);
  const comparisons = remote.isError ? undefined : remote.data?.budgetSpending;

  // Same per-category comparison as the Budget page, independent of dashboard filters.
  const rows = useMemo(() => {
    return budgets
      .map((budget) => {
        const limit = Number(budget.amount) || 0;
        const spent = getBudgetReferenceSpending(budget, transactions, comparisons);
        return {
          budget,
          limit,
          spent,
          percent: spent !== null && limit > 0 ? (spent / limit) * 100 : 0,
        };
      })
      .sort((a, b) => b.percent - a.percent)
      .slice(0, MAX_ITEMS);
  }, [budgets, transactions, comparisons]);

  return (
    <section className="sv-panel sv-limits">
      <header>
        <h2>{t('Budget mensili')}</h2>
        <Link to="/budget">{t("Vedi tutti")}<ArrowRight size={14}/></Link>
      </header>
      {!rows.length && <p>{t('Nessun budget configurato')}</p>}
      <ul>
        {rows.map(({ budget, limit, spent, percent }) => (
          <li key={budget.id}>
            <Link to="/budget" className="sv-limit">
              <CategoryTile category={budget.category} />
              <div>
                <div>
                  <b>{budget.category?.name ?? t('Categoria')}</b>
                  <span>{spent === null ? '—' : formatEUR(spent)} <span>/ {formatEUR(limit)}</span></span>
                </div>
                {spent === null ? <p className="text-xs text-muted-foreground" role="status">
                  {t(remote.isLoading ? 'Calcolo in corso…' : 'Confronto delle spese saltuarie non disponibile. Riprova.')}
                </p> : <BudgetProgress value={percent} className="sv-track" />}
              </div>
              <b>{spent === null ? '—' : formatPercent(percent, 2)}</b>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
