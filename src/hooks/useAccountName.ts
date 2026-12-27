import { useTranslation } from 'react-i18next';
import { useAuth } from './useAuth';
import { useProfile } from './useProfile';

export function useAccountName(): string {
  const { user } = useAuth();
  const { profile } = useProfile();
  const { t } = useTranslation();
  const name = user?.user_metadata?.full_name;
  return (typeof name === 'string' && name.trim()) || profile?.full_name?.trim() || user?.email?.split('@')[0] || t('Utente');
}
