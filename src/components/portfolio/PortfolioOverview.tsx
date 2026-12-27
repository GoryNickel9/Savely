import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Area, CartesianGrid, Cell, ComposedChart, Line, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { formatEUR, formatPercent } from '@/components/dashboard/format';

interface OverviewProps {
  total: number;
  invested: number;
  gain: number;
  returnPercent: number;
  liquid: number;
  illiquid: number;
  allocation: { name: string; value: number }[];
  performance: { dateLabel: string; invested: number; current: number }[];
}

const colors = ['hsl(var(--primary))', '#8e9df5', '#efa56a', '#60b6f4', '#d080b0', '#76b696', '#f3ce63', '#b69dee'];
const panel = 'rounded-2xl border bg-card p-4 sm:p-5 min-w-0';
const tooltip = { background: 'hsl(var(--popover))', border: '1px solid hsl(var(--border))', borderRadius: 10, fontSize: 13 };

function Allocation({allocation}: Pick<OverviewProps, 'allocation'>) {
  const { t } = useTranslation();
  const [selected, setSelected] = useState<string>();
  const entries = allocation.filter(item => item.value > 0).sort((a,b) => b.value - a.value);
  const sum = entries.reduce((acc,item) => acc + item.value,0);
  const active = entries.find(item => item.name === selected);
  const select = (name:string) => setSelected(selected === name ? undefined : name);
  return (
    <section className={panel}>
      <h2 className="font-display text-lg font-semibold">{t('Asset Allocation')}</h2>
      {!entries.length ? <p className="py-8 text-muted-foreground">{t("Aggiungi asset per vedere l'allocazione")}</p> :
        <>
          <div className="relative mx-auto my-2 h-44 max-w-64">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={entries} dataKey="value" nameKey="name" innerRadius="69%" outerRadius="95%"
                  isAnimationActive={false} paddingAngle={entries.length > 1 ? 3 : 0} stroke="none"
                  onClick={(_,index) => select(entries[index].name)}>
                  {entries.map((item,i) => <Cell key={item.name} fill={colors[i%colors.length]}
                    className="cursor-pointer" opacity={!active || active === item ? 1 : .35}/>)}
                </Pie>
              </PieChart>
            </ResponsiveContainer>
            <div className="pointer-events-none absolute inset-0 grid place-content-center text-center">
              <small className="text-muted-foreground">{active?.name ?? t('Totale')}</small>
              <strong className="text-sm">{active ? formatPercent(active.value/sum*100) : '100%'}</strong>
            </div>
          </div>
          {entries.map((item,i) => <button key={item.name} type="button" aria-pressed={active === item}
            onClick={() => select(item.name)}
            className="flex w-full flex-wrap items-center gap-2 rounded-md px-1 py-1.5 text-sm hover:bg-muted aria-pressed:bg-muted">
            <span className="size-2.5 rounded-full" style={{background:colors[i%colors.length]}}/>
            <span className="mr-auto">{item.name}</span>
            <span>{formatEUR(item.value)}</span>
            <span className="w-14 text-right text-muted-foreground">{formatPercent(item.value/sum*100)}</span>
          </button>)}
        </>}
    </section>
  );
}

export default function PortfolioOverview({total, invested, gain, returnPercent, liquid, illiquid, allocation, performance}: OverviewProps) {
  const { t } = useTranslation();
  const [showCost, setShowCost] = useState(true);
  const sign = (value:number) => value >= 0 ? '+' : '';
  const trend = (value:number) => value >= 0 ? 'text-success' : 'text-red-600 dark:text-red-400';
  const liquidShare = liquid + illiquid > 0 ? 100*liquid/(liquid+illiquid) : 0;
  const stats = [
    [t('Investito'), formatEUR(invested), ''],
    [t('Profitto/Perdita'), sign(gain)+formatEUR(gain), trend(gain)],
    [t('Rendimento'), sign(returnPercent)+formatPercent(returnPercent,2), trend(returnPercent)],
  ];
  return (
    <div className="@container tabular-nums">
      <div className="grid gap-5 @4xl:grid-cols-[minmax(0,1.8fr)_minmax(305px,1fr)]">
        <section className={panel}>
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-sm text-muted-foreground">{t('Valore Attuale')}</p>
              <h2 className="font-display text-3xl font-semibold tracking-tight sm:text-4xl">{formatEUR(total)}</h2>
            </div>
            <div className="min-w-0 flex-1 basis-64 @2xl:max-w-80">
              {liquid + illiquid > 0 && <div className="mb-2 h-2 overflow-hidden rounded-full bg-[#8e9df5]">
                <div className="h-full bg-primary" style={{width:liquidShare+'%'}}/>
              </div>}
              {[[t('Valore Liquido'),formatEUR(liquid)],[t('Valore Illiquido'),formatEUR(illiquid)]].map(([label,value],i) =>
                <div key={label} className="flex flex-wrap items-center gap-2 py-0.5 text-xs">
                  <i className="size-2 rounded-full" style={{background:colors[i]}}/>
                  <span className="mr-auto text-muted-foreground">{label}</span><b>{value}</b>
                </div>)}
            </div>
          </div>
          <div className="my-5 flex flex-wrap justify-between gap-3 border-y py-4">
            {stats.map(([label,value,color]) => <div key={label}>
              <p className="text-xs text-muted-foreground">{label}</p>
              <strong className={'whitespace-nowrap text-lg font-semibold '+color}>{value}</strong>
            </div>)}
          </div>
          <header className="mb-2 flex flex-wrap items-center justify-between gap-3">
            <h3 className="text-base font-semibold">{t('Andamento Investimenti')}</h3>
            <button type="button" aria-pressed={showCost} onClick={() => setShowCost(!showCost)}
              className="flex items-center gap-2 rounded-lg border px-3 py-1.5 text-xs text-muted-foreground aria-pressed:bg-muted aria-pressed:text-foreground">
              <span className="w-4 border-t-2 border-dashed"/>{t('Investito')}
            </button>
          </header>
          {performance.length ? <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={performance} margin={{top:14,right:10,bottom:0,left:0}}>
                <defs><linearGradient id="portfolio-fill" x2="0" y2="1">
                  <stop stopColor="hsl(var(--primary))" stopOpacity=".34"/>
                  <stop offset="1" stopColor="hsl(var(--primary))" stopOpacity=".02"/>
                </linearGradient></defs>
                <CartesianGrid vertical={false} strokeDasharray="3 4" stroke="hsl(var(--border))"/>
                <XAxis dataKey="dateLabel" minTickGap={26} tickLine={false} axisLine={false} fontSize={11} stroke="hsl(var(--muted-foreground))"/>
                <YAxis width={61} domain={['auto','auto']} tickLine={false} axisLine={false} fontSize={11}
                  tickFormatter={value => '€'+Number(value).toLocaleString('it-IT',{notation:'compact'})} stroke="hsl(var(--muted-foreground))"/>
                <Tooltip contentStyle={tooltip} formatter={value => formatEUR(Number(value))}/>
                <Area type="linear" dataKey="current" name={t('Valore')} stroke="hsl(var(--primary))" strokeWidth={2}
                  fill="url(#portfolio-fill)" isAnimationActive={false} dot={performance.length === 1}/>
                {showCost && <Line type="stepAfter" dataKey="invested" name={t('Investito')} stroke="hsl(var(--muted-foreground))"
                  strokeDasharray="5 4" dot={false} isAnimationActive={false}/>}
              </ComposedChart>
            </ResponsiveContainer>
          </div> : <p className="py-8 text-muted-foreground">{t("Aggiungi asset per vedere l'andamento")}</p>}
          <p className="mt-2 text-xs text-muted-foreground">{t('Il grafico esclude liquidità, TCG e altri beni. I prezzi mancanti sono interpolati.')}</p>
        </section>
        <Allocation allocation={allocation}/>
      </div>
    </div>
  );
}
