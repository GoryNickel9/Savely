import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Transaction, TransactionType, CurrencyCode } from '@/lib/types';
import { useAuth } from './useAuth';

const PAGE_SIZE = 1000;

export function useTransactions(scope: 'owned' | 'personal' = 'owned') {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const { data: transactions = [], isLoading, isError } = useQuery({
    queryKey: scope === 'personal' ? ['transactions', user?.id, scope] : ['transactions', user?.id],
    queryFn: async ({ signal }) => {
      const allTransactions: Transaction[] = [];
      const seen = new Set<string>();
      let total: number | null = null;

      do {
        const offset = allTransactions.length;
        const query = scope === 'personal'
          ? supabase.from('personal_transactions').select('*', { count: 'exact' })
          : supabase.from('transactions').select('*, category:categories(*)', { count: 'exact' });
        const { data, error, count } = await query
          .eq('user_id', user!.id)
          .is('deleted_at', null)
          .order('date', { ascending: false })
          .order('id', { ascending: false })
          .range(offset, offset + PAGE_SIZE - 1)
          .abortSignal(signal);

        if (error) throw error;
        if (count === null) throw new Error('Conteggio delle transazioni non disponibile');
        if (total !== null && count !== total) throw new Error('Lo storico è cambiato durante il caricamento. Riprova.');
        total = count;
        if (!data || (!data.length && allTransactions.length < total)) {
          throw new Error('Caricamento dello storico incompleto');
        }
        for (const row of data) {
          if (seen.has(row.id)) throw new Error('Lo storico è cambiato durante il caricamento. Riprova.');
          seen.add(row.id);
          if ('shared_name' in row && row.shared_name && !row.category) {
            // Display-only label. Never send this synthetic key to the transaction editor.
            const id = 'shared:' + row.shared_name;
            allTransactions.push({ ...row, category_id: id, category: {
              id, user_id: row.user_id, name: row.shared_name, icon: row.shared_icon || '📂',
              color: '', type: 'expense', created_at: row.created_at, deleted_at: null,
            } } as Transaction);
          } else {
            allTransactions.push(row as Transaction);
          }
        }
      } while (allTransactions.length < total);

      return allTransactions;
    },
    enabled: !!user,
  });

  const invalidate = () => {
    for (const key of ['statistics', 'couple_category_links', 'shared_expenses', 'transactions', 'spending-forecast']) {
      void queryClient.invalidateQueries({ queryKey: [key] });
    }
  };

  const createTransaction = useMutation({
    mutationFn: async (transaction: {
      type: TransactionType;
      amount: number;
      currency?: CurrencyCode;
      exchange_rate_eur?: number;
      category_id?: string;
      description?: string;
      date?: string;
    }) => {
      const { data, error } = await supabase
        .from('transactions')
        .insert({
          ...transaction,
          user_id: user!.id,
        })
        .select()
        .single();
      
      if (error) throw error;
      return data;
    },
    onSuccess: invalidate,
  });

  const updateTransaction = useMutation({
    mutationFn: async ({ id, ...updates }: {
      id: string;
      type?: TransactionType;
      amount?: number;
      currency?: CurrencyCode;
      exchange_rate_eur?: number;
      category_id?: string;
      description?: string;
      date?: string;
    }) => {
      const { data, error } = await supabase
        .from('transactions')
        .update(updates)
        .eq('id', id)
        .eq('user_id', user!.id)
        .select()
        .single();
      
      if (error) throw error;
      return data;
    },
    onSuccess: invalidate,
  });

  const deleteTransaction = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from('transactions')
        .delete()
        .eq('id', id)
        .eq('user_id', user!.id);
      
      if (error) throw error;
    },
    onSuccess: invalidate,
  });

  return {
    transactions,
    isLoading,
    isError,
    createTransaction,
    updateTransaction,
    deleteTransaction,
  };
}
