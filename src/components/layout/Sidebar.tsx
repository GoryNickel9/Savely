import { useTranslation } from 'react-i18next';
import { LogOut, PanelLeft } from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { AccountLink, Brand, Links } from './NavigationLinks';
import type { Item } from './MenuPreferences';

interface SidebarProps {
  links: Item[];
  collapsed: boolean;
  onToggleCollapse: () => void;
}

export default function Sidebar({ links, collapsed, onToggleCollapse }: SidebarProps) {
  const { t } = useTranslation();
  const { signOut } = useAuth();
  return (
    <aside className="sv-sidebar">
      <div className="sv-identity">
        <Brand />
        <button aria-label={t('Barra laterale')} aria-pressed={collapsed} onClick={onToggleCollapse}>
          <PanelLeft size={17} />
        </button>
      </div>
      <nav aria-label={t('Navigazione principale')}><Links items={links} /></nav>
      <footer>
        <AccountLink />
        <button className="sv-signout" aria-label={t('Esci')} title={t('Esci')} onClick={signOut}>
          <LogOut size={17} />
        </button>
      </footer>
    </aside>
  );
}
