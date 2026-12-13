import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Check, Link2, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import type { Category } from '@/lib/types';
import type { useCoupleCategoryLinks } from '@/hooks/useCoupleCategoryLinks';

interface Props {
  links: ReturnType<typeof useCoupleCategoryLinks>;
  categories: Category[];
  loading: boolean;
  failed: boolean;
  retry: () => void;
}

export function CoupleCategoryDialog({ links: { query, save }, categories, loading, failed, retry }: Props) {
  const { t } = useTranslation();
  const [missingOnly, setMissingOnly] = useState(false);
  const rows = query.data ?? [];
  const missing = rows.filter(row => row.link_kind === 'missing');
  const error = failed || query.isError;
  const busy = loading || query.isLoading;
  const visible = missingOnly && missing.length ? missing : rows;

  return (
    <Dialog onOpenChange={open => { if (open) { setMissingOnly(false); save.reset(); } }}>
      <DialogTrigger asChild>
        <Button variant="outline" disabled={busy}>
          <Link2 aria-hidden />
          {t('Accoppia categoria')}
          {error ? '!' : missing.length > 0 ? (
            <span className="rounded-full bg-amber-500/15 px-2 text-xs font-semibold text-amber-800 dark:text-amber-300">
              {missing.length}
            </span>
          ) : rows.length > 0 && <Check className="text-primary" aria-label={t('Tutte accoppiate')} />}
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-xl">
        <DialogHeader className="pr-5 text-left">
          <DialogTitle>{t('Accoppia categoria')}</DialogTitle>
          <DialogDescription>
            {t('I nomi uguali si accoppiano in automatico. Le tue scelte si salvano subito e valgono anche per le spese passate.')}
          </DialogDescription>
        </DialogHeader>
        {error ? (
          <div role="alert">
            <p>{t('Impossibile caricare le categorie.')}</p>
            <Button variant="outline" onClick={() => { void query.refetch(); retry(); }}>{t('Riprova')}</Button>
          </div>
        ) : !rows.length ? (
          <p className="text-sm">{t('Nessuna categoria disponibile. Condividi prima delle spese.')}</p>
        ) : (
          <>
            <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
              <span role="status" className="font-medium">
                {missing.length ? t('Da accoppiare') + ' (' + missing.length + ')' : t('Tutte accoppiate')}
              </span>
              {missing.length > 0 && (
                <label className="flex cursor-pointer items-center gap-2">
                  <input type="checkbox" className="size-4 accent-primary" checked={missingOnly}
                    onChange={event => setMissingOnly(event.currentTarget.checked)} />
                  {t('Solo da accoppiare')}
                </label>
              )}
            </div>
            {!categories.length && <p className="text-sm">{t('Crea una categoria di spesa personale per iniziare.')}</p>}
            <div className="max-h-[52dvh] divide-y overflow-y-auto border-y">
              {visible.map(row => {
                const name = row.couple_category_name;
                const manual = row.link_kind === 'manual';
                const automatic = row.link_kind === 'automatic';
                const saving = save.isPending && save.variables.name === name;
                return (
                  <label key={name} className="grid items-center gap-2 py-3 sm:grid-cols-[2fr_3fr] sm:gap-4">
                    <span className="min-w-0">
                      <span className="block break-words text-sm font-medium">{name}</span>
                      <span className={row.link_kind === 'missing'
                        ? 'text-xs text-amber-800 dark:text-amber-300' : 'text-xs text-muted-foreground'}>
                        {saving ? <Loader2 className="size-4 animate-spin" /> :
                          manual ? t('Manuale') : automatic ? t('Automatica') : t('Da accoppiare')}
                      </span>
                    </span>
                    <select className="h-10 w-full min-w-0 truncate rounded-md border border-input bg-background px-2 text-sm focus-visible:ring-2 focus-visible:ring-ring"
                      aria-label={t('Categoria personale per {{name}}', { name })}
                      value={row.personal_category_id ?? ''} disabled={save.isPending || !categories.length}
                      onChange={e => save.mutate({ name, categoryId: e.target.value || null })}>
                      {manual && <option value="">{t('Ripristina abbinamento automatico')}</option>}
                      {!row.personal_category_id && <option value="" disabled>{t('Seleziona categoria')}</option>}
                      {categories.map(category => (
                        <option key={category.id} value={category.id}>{category.icon} {category.name}</option>
                      ))}
                    </select>
                  </label>
                );
              })}
            </div>
            {save.isError && <p role="alert" className="text-sm text-destructive">{t('Abbinamento non salvato. Riprova.')}</p>}
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
