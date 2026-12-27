import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { useTransactions } from '@/hooks/useTransactions';
import { useCategories } from '@/hooks/useCategories';
import { usePermissions } from '@/hooks/usePermissions';
import { useCouplePairStatus } from '@/hooks/useCouplePairStatus';
import { useSharedExpenses } from '@/hooks/useSharedExpenses';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Switch } from '@/components/ui/switch';
import { TransactionType, Transaction, CurrencyCode } from '@/lib/types';
import { CategorySelect } from '@/components/CategorySelect';
import { CURRENCY_SYMBOLS } from '@/lib/constants';
import { parseAmount, todayLocalISO } from '@/lib/utils';
import { HeartHandshake } from 'lucide-react';
import { toast } from 'sonner';

interface TransactionEditorProps {
  editingTransaction: Transaction | null;
  defaultCurrency: CurrencyCode;
  defaultDate?: string;
  mutations: Pick<ReturnType<typeof useTransactions>, "createTransaction" | "updateTransaction">;
  onClose: () => void;
}

export default function TransactionEditor({
  editingTransaction, defaultCurrency, defaultDate, mutations, onClose,
}: TransactionEditorProps) {
  const { t } = useTranslation();
  const { createTransaction, updateTransaction } = mutations;
  const { categories: allCategories } = useCategories();
  const { permissions } = usePermissions();
  const { connection } = useCouplePairStatus();
  const { createSharedExpense } = useSharedExpenses(connection?.id ?? null);
  const [type, setType] = useState<TransactionType>(editingTransaction?.type ?? 'expense');
  const [amount, setAmount] = useState(editingTransaction ? String(editingTransaction.amount) : '');
  const [currency, setCurrency] = useState<CurrencyCode>(editingTransaction?.currency || defaultCurrency);
  const [categoryId, setCategoryId] = useState(editingTransaction?.category_id || '');
  const [description, setDescription] = useState(editingTransaction?.description || '');
  const [date, setDate] = useState(editingTransaction?.date || defaultDate || todayLocalISO());
  const [isFetchingRate, setIsFetchingRate] = useState(false);
  // Couple sharing form states
  const [isShared, setIsShared] = useState(false);
  const [splitMode, setSplitMode] = useState<'equal' | 'custom'>('equal');
  const [partnerAmount, setPartnerAmount] = useState('');

  const fetchExchangeRate = async (from: CurrencyCode): Promise<number> => {
    if (from === 'EUR') return 1;
    try {
      const resp = await fetch(`https://api.frankfurter.app/latest?from=${from}&to=EUR`);
      if (!resp.ok) return 1;
      const data = await resp.json();
      return data.rates?.EUR ?? 1;
    } catch {
      return 1;
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsedAmount = parseAmount(amount);
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      toast.error(t('Importo non valido'), { description: t('Inserisci un importo maggiore di zero.') });
      return;
    }
    setIsFetchingRate(true);
    try {
      const exchange_rate_eur = await fetchExchangeRate(currency);
      if (editingTransaction) {
        await updateTransaction.mutateAsync({
          id: editingTransaction.id,
          type,
          amount: parsedAmount,
          currency,
          exchange_rate_eur,
          category_id: categoryId || undefined,
          description: description || undefined,
          date,
        });
        toast(t('Transazione modificata!'));
      } else {
        const newTx = await createTransaction.mutateAsync({
          type,
          amount: parsedAmount,
          currency,
          exchange_rate_eur,
          category_id: categoryId || undefined,
          description: description || undefined,
          date,
        });
        // Mark as shared with partner if toggled
        if (isShared && connection?.id) {
          try {
            const customPartner = splitMode === 'custom' ? parseAmount(partnerAmount) : null;
            if (splitMode === 'custom' && (customPartner == null || !Number.isFinite(customPartner) || customPartner <= 0 || customPartner >= parsedAmount)) {
              throw new Error(t('La quota del partner deve essere maggiore di zero e minore del totale.'));
            }
            await createSharedExpense.mutateAsync({
              connection_id: connection.id,
              original_tx_id: newTx.id,
              couple_category_name: categoryId ? allCategories.find(c => c.id === categoryId)?.name || null : null,
              split_mode: splitMode,
              partner_amount: customPartner,
            });
          } catch (err) {
            toast.error(t('Spesa salvata, ma condivisione fallita'), { description: (err as Error).message });
          }
        }
        toast(t('Transazione aggiunta!'));
      }
      onClose();
    } catch {
      toast.error(t('Errore'));
    } finally {
      setIsFetchingRate(false);
    }
  };

  return (
    <Dialog open onOpenChange={open => { if (!open) onClose(); }}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{editingTransaction ? t('Modifica Transazione') : t('Nuova Transazione')}</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-2">
            <Button type="button" variant={type === 'expense' ? 'default' : 'outline'} onClick={() => { if (type !== 'expense') { setType('expense'); setCategoryId(''); setIsShared(false); } }}>{t('Uscita')}</Button>
            <Button type="button" variant={type === 'income' ? 'default' : 'outline'} onClick={() => { if (type !== 'income') { setType('income'); setCategoryId(''); setIsShared(false); } }}>{t('Entrata')}</Button>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <Label htmlFor="tx-amount">{t('Importo')}</Label>
              <Input id="tx-amount" type="number" step="0.01" value={amount} onChange={e => setAmount(e.target.value)} required />
            </div>
            <div>
              <Label htmlFor="tx-currency">{t('Valuta')}</Label>
              <Select value={currency} onValueChange={v => setCurrency(v as CurrencyCode)}>
                <SelectTrigger id="tx-currency"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {(Object.keys(CURRENCY_SYMBOLS) as CurrencyCode[]).map(code => (
                    <SelectItem key={code} value={code}>{code} ({CURRENCY_SYMBOLS[code]})</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {currency !== 'EUR' && (
                <p className="text-xs text-muted-foreground mt-1">{t('Il cambio EUR viene salvato al momento del salvataggio')}</p>
              )}
            </div>
          </div>
          <div><Label>{t('Categoria')}</Label>
            <CategorySelect
              categories={allCategories}
              value={categoryId}
              onValueChange={setCategoryId}
              placeholder={t('Seleziona')}
              filterType={type}
              disablePortal
            />
          </div>
          <div><Label htmlFor="tx-description">{t('Descrizione')}</Label><Input id="tx-description" value={description} onChange={e => setDescription(e.target.value)} /></div>
          <div><Label htmlFor="tx-date">{t('Data')}</Label><Input id="tx-date" type="date" value={date} onChange={e => setDate(e.target.value)} /></div>

          {/* Couple sharing toggle — only when creating an expense with active connection */}
          {!editingTransaction && permissions?.couple_expenses && connection && type === 'expense' && (
            <div className="space-y-3 p-3 rounded-lg border border-border bg-muted/30">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <HeartHandshake className="w-4 h-4 text-rose-400" />
                  <Label htmlFor="tx-share" className="cursor-pointer">{t('Condividi con il partner')}</Label>
                </div>
                <Switch id="tx-share" checked={isShared} onCheckedChange={setIsShared} />
              </div>
              {isShared && (
                <>
                  <div>
                    <Label htmlFor="tx-split" className="text-xs text-muted-foreground">{t('Divisione')}</Label>
                    <Select value={splitMode} onValueChange={(v) => setSplitMode(v as 'equal' | 'custom')}>
                      <SelectTrigger id="tx-split">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="equal">{t('50 / 50 (predefinito)')}</SelectItem>
                        <SelectItem value="custom">{t('Importi personalizzati')}</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  {splitMode === 'custom' && (
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <Label htmlFor="tx-own" className="text-xs text-muted-foreground">{t('Quota tua (€)')}</Label>
                        <Input id="tx-own"
                          type="number"
                          step="0.01"
                          placeholder="0,00"
                          value={(() => {
                            const total = parseAmount(amount);
                            const partner = parseAmount(partnerAmount);
                            if (!Number.isFinite(total) || !Number.isFinite(partner)) return '';
                            return String(Math.round((total - partner) * 100) / 100);
                          })()}
                          disabled
                        />
                      </div>
                      <div>
                        <Label htmlFor="tx-partner" className="text-xs text-muted-foreground">{t('Quota partner (€)')}</Label>
                        <Input id="tx-partner"
                          type="number"
                          step="0.01"
                          placeholder="0,00"
                          value={partnerAmount}
                          onChange={(e) => setPartnerAmount(e.target.value)}
                        />
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>
          )}

          <Button type="submit" className="w-full" disabled={isFetchingRate}>
            {(() => {
              if (isFetchingRate) return t('Recupero cambio...');
              return editingTransaction ? t('Aggiorna') : t('Salva');
            })()}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
