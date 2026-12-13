import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from './useAuth';

export function useCoupleCategoryLinks(connectionId?: string) {
  const { user } = useAuth();
  const client = useQueryClient();
  const query = useQuery({
    queryKey: ['couple_category_links', user?.id, connectionId],
    enabled: !!connectionId && !!user,
    queryFn: async () => {
      const { data, error } = await supabase.from('couple_category_links')
        .select('*').eq('connection_id', connectionId!).order('couple_category_name');
      if (error) throw error;
      return data;
    },
  });

  const save = useMutation({
    mutationFn: async ({ name, categoryId }: { name: string; categoryId: string | null }) => {
      if (!user || !connectionId) throw new Error('Missing active connection');
      const key = { user_id: user.id, source: 'couple:' + connectionId, description: name };
      const table = supabase.from('category_mappings');
      const { error } = categoryId === null
        ? await table.delete().match(key)
        : await table.upsert({ ...key, category_id: categoryId }, { onConflict: 'user_id,description,source' });
      if (error) throw error;
    },
    onSuccess: () => Promise.all(['couple_category_links', 'shared_expenses', 'transactions', 'spending-forecast']
      .map(key => client.invalidateQueries({ queryKey: [key] }))),
  });
  return { query, save };
}
