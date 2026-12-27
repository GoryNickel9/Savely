import { useMemo } from 'react'
import { useFireCalculatorParams } from '@/hooks/useFireCalculatorParams'
import { useFireDefaultsFromDB } from '@/hooks/useFireDefaultsFromDB'
import { calculateStandardFIRE, formatCurrency } from '@/lib/fire/calculations'
import { CurrencyInput, PercentageInput, AgeInput } from '@/components/fire/inputs'
import { ResultCard, ProgressToFIRE, Disclaimer } from '@/components/fire/ui'
import { ProjectionChart } from '@/components/fire/charts'
import MainLayout from '@/components/layout/MainLayout'
import { Card, CardHeader, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import BackPageHeading from '@/components/layout/BackPageHeading'
import { RotateCcw } from 'lucide-react'
import { useTranslation, Trans } from 'react-i18next'

export default function StandardFIRE() {
  const { t } = useTranslation()
  const dbDefaults = useFireDefaultsFromDB()
  const { params, setParam, resetToDBDefaults } = useFireCalculatorParams(dbDefaults || undefined)

  const results = useMemo(() => {
    return calculateStandardFIRE({
      currentAge: params.currentAge,
      retirementAge: params.retirementAge,
      currentSavings: params.currentSavings,
      annualContribution: params.annualContribution,
      annualIncome: params.annualIncome,
      expectedReturn: params.expectedReturn,
      inflationRate: params.inflationRate,
      withdrawalRate: params.withdrawalRate,
      annualExpenses: params.annualExpenses,
    })
  }, [params])

  return (
    <MainLayout>
      <div className="space-y-6">
        {/* Header */}
        <BackPageHeading
          to="/fire"
          backLabel={t('Torna ai calcolatori')}
          title={t('FIRE Calculator')}
          subtitle={t("Calcola il tuo percorso verso l'indipendenza finanziaria.")}
        />

      {/* Progress Bar */}
      <ProgressToFIRE 
        currentSavings={params.currentSavings} 
        fireNumber={results.fireNumber}
        yearsToFIRE={results.yearsToFIRE}
      />

      <div className="grid gap-6 xl:grid-cols-[minmax(325px,1fr)_minmax(0,2fr)]">
        {/* Inputs */}
        <Card className="lg:col-span-1">
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-lg font-semibold text-gray-900 dark:text-gray-100">{t('Le tue informazioni')}</h2>
              {dbDefaults && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={resetToDBDefaults}
                  className="text-xs"
                >
                  <RotateCcw className="w-3 h-3 mr-1" />
                  {t('Reset ai valori dal database')}
                </Button>
              )}
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <AgeInput
              label="Età attuale"
              value={params.currentAge}
              onChange={(v) => setParam('currentAge', v)}
            />
            <AgeInput
              label="Target pensione"
              value={params.retirementAge}
              onChange={(v) => setParam('retirementAge', v)}
            />
            <CurrencyInput
              label="Risparmio attuale"
              value={params.currentSavings}
              onChange={(v) => setParam('currentSavings', v)}
              tooltip="Totale asset investiti (Fondi pensione, TFR)"
            />
            <CurrencyInput
              label="Risparmi Annuali"
              value={params.annualContribution}
              onChange={(v) => setParam('annualContribution', v)}
              allowMonthlyToggle
            />
            <CurrencyInput
              label="RAN"
              value={params.annualIncome}
              onChange={(v) => setParam('annualIncome', v)}
              tooltip="Reddito annuo netto"
              allowMonthlyToggle
            />
            <CurrencyInput
              label="Spese Annuali alla pensione"
              value={params.annualExpenses}
              onChange={(v) => setParam('annualExpenses', v)}
              tooltip="Le tue spese annuali previste in pensione"
              allowMonthlyToggle
            />
            <PercentageInput
              label="Ritorno Atteso"
              value={params.expectedReturn}
              onChange={(v) => setParam('expectedReturn', v)}
              tooltip="Ritorno medio annuale degli investimenti"
              min={0}
              max={0.20}
            />
            <PercentageInput
              label="Inflazione"
              value={params.inflationRate}
              onChange={(v) => setParam('inflationRate', v)}
              tooltip="Inflazione annuale prevista (la media storica è del 2%)"
              min={0}
              max={0.25}
            />
            <PercentageInput
              label="Safe Withdrawal Rate"
              value={params.withdrawalRate}
              onChange={(v) => setParam('withdrawalRate', v)}
              tooltip="SWR indica quanto puoi prelevare annualmente dal tuo portafoglio in pensione senza esaurirlo."
              min={0.01}
              max={0.06}
            />
          </CardContent>
        </Card>

        {/* Results */}
        <div className="min-w-0 space-y-6">
          {/* Key Metrics */}
          <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,185px),1fr))] gap-4">
            <ResultCard
              label={t('FIRE Number')}
              value={results.fireNumber}
              format="currency"
              highlight
              subtext={t('Target portfolio')}
            />
            <ResultCard
              label={t('Anni al FIRE')}
              value={results.yearsToFIRE}
              format="anni"
              subtext={t("All'età di {{age}}", { age: Math.round(results.fireAge) })}
            />
            <ResultCard
              label={t('Savings Rate')}
              value={results.savingsRate}
              format="percent"
              subtext={t('{{amount}}/mese', { amount: formatCurrency(results.monthlyContribution) })}
            />
          </div>

          {/* Chart */}
          <Card>
            <CardHeader>
              <h2 className="text-lg font-semibold text-gray-900 dark:text-gray-100">{t('Proiezione Portfolio')}</h2>
            </CardHeader>
            <CardContent>
              <ProjectionChart
                data={results.projections}
                fireNumber={results.fireNumber}
                colorScheme="orange"
                height={350}
              />
            </CardContent>
          </Card>

          {/* Additional Info */}
          <Card>
            <CardHeader>
              <h2 className="text-lg font-semibold text-gray-900 dark:text-gray-100">{t('Capire questi risultati')}</h2>
            </CardHeader>
            <CardContent className="prose dark:prose-invert max-w-none text-sm">
              <p>
                <Trans i18nKey="Il tuo <strong>FIRE Number</strong> ({{fireNumber}}) viene calcolato come le tue spese annuali ({{annualExpenses}}) diviso per il tasso di prelievo. ({{withdrawalRate}}%)." values={{ fireNumber: formatCurrency(results.fireNumber), annualExpenses: formatCurrency(params.annualExpenses), withdrawalRate: (params.withdrawalRate * 100).toFixed(1) }}>
                  Il tuo <strong>FIRE Number</strong> ({formatCurrency(results.fireNumber)}) viene calcolato come le tue
                  spese annuali ({formatCurrency(params.annualExpenses)}) diviso per il tasso di prelievo.
                  ({(params.withdrawalRate * 100).toFixed(1)}%).
                </Trans>
              </p>
              <p>
                <Trans i18nKey="Al tuo attuale tasso di risparmio, raggiungerai l'indipendenza finanziaria in circa <strong>{{years}} anni</strong> (all'età di {{age}})." values={{ years: results.yearsToFIRE.toFixed(1), age: Math.round(results.fireAge) }}>
                  Al tuo attuale tasso di risparmio, raggiungerai l'indipendenza finanziaria in circa{' '}
                  <strong>{results.yearsToFIRE.toFixed(1)} anni</strong> (all'età di {Math.round(results.fireAge)}).
                </Trans>
              </p>
              <p className="text-gray-500 dark:text-gray-400">
                {t("Il grafico mostra la crescita del tuo portafoglio nel tempo. La linea tratteggiata rappresenta i valori corretti per l'inflazione (potere d'acquisto). La linea rossa è il tuo obiettivo FIRE.")}
              </p>
            </CardContent>
          </Card>
        </div>
      </div>

      <Disclaimer />
    </div>
    </MainLayout>
  )
}
