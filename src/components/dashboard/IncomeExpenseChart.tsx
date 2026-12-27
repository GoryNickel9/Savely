import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { format, parseISO } from 'date-fns';
import { it, enGB } from 'date-fns/locale';
import {
  Line,
  LineChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  buildSeries,
  DateRange,
} from '@/lib/statistics/dashboardStats';
import { Transaction } from '@/lib/types';
import { ChartTooltip } from './ChartTooltip';

interface IncomeExpenseChartProps {
  transactions: Transaction[];
  range: DateRange;
}

export default function IncomeExpenseChart({ transactions, range }: IncomeExpenseChartProps) {
  const { t, i18n } = useTranslation();

  const data = useMemo(
    () => buildSeries(transactions, range, 'giornaliero'),
    [transactions, range]
  );

  const isEmpty = useMemo(
    () => data.every((point) => point.income === 0 && point.expenses === 0),
    [data]
  );

  const formatTick = (isoDate: string) =>
    format(parseISO(isoDate), 'd MMM', { locale: i18n.language === "en" ? enGB : it });

  return <section className="sv-panel sv-flow">
    <header>
      <h2>{t('Entrate e uscite')}</h2>
      <span className="sv-daily">{t("Giornaliero")}</span>
    </header>
    <div className="sv-key">
      <span><i/>{t('Entrate')}</span><span><i/>{t('Uscite')}</span>
    </div>
    {isEmpty ? <p>{t('Nessuna transazione nel periodo selezionato')}</p> : (
      <div className="sv-plot">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data} margin={{top:8,right:12,left:2,bottom:0}}>
            <CartesianGrid vertical={false} stroke="var(--sv-line)" strokeDasharray="4 4"/>
            <XAxis dataKey="date" tickFormatter={formatTick} tickLine={false} axisLine={false}
              tickMargin={9} minTickGap={20} fontSize={11} stroke="var(--sv-sub)"/>
            <YAxis width={65} tickFormatter={value => "€ " + Number(value).toLocaleString("it-IT")}
              tickLine={false} axisLine={false} fontSize={11} stroke="var(--sv-sub)"/>
            <Tooltip content={<ChartTooltip />} cursor={{stroke:"var(--sv-line)"}}/>
            {['income', 'expenses'].map((key,i) => <Line key={key} type="linear" dataKey={key}
              name={t(i ? 'Uscite' : 'Entrate')} stroke={i ? 'var(--sv-out)' : 'var(--sv-in)'}
              strokeWidth={2.25} dot={data.length === 1} activeDot={{r:4}} isAnimationActive={false}/>)}
          </LineChart>
        </ResponsiveContainer>
      </div>
    )}
  </section>;
}
