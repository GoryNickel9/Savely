import { ReactNode, useEffect, useState } from 'react';
import Sidebar from './Sidebar';
import BottomNav from './BottomNav';
import { useProfile } from '@/hooks/useProfile';
import { useLocation } from 'react-router';
import { useAuth } from '@/hooks/useAuth';
import { usePermissions } from '@/hooks/usePermissions';
import { AccountLink, Brand } from './NavigationLinks';
import { MenuPreferences, type MenuState } from './MenuPreferences';
import { defaults, fixed, navigation, readMenu } from './navigation';
import i18n from '@/i18n';

const SIDEBAR_COLLAPSED_KEY = 'savely-sidebar-collapsed';

function readSidebarCollapsed(): boolean {
  try {
    return localStorage.getItem(SIDEBAR_COLLAPSED_KEY) === 'true';
  } catch {
    return false;
  }
}

interface MainLayoutProps {
  children: ReactNode;
}

export default function MainLayout({ children }: MainLayoutProps) {
  const { user } = useAuth();
  const key = 'savely-menu-v1:' + user?.id;
  return <AccountLayout key={key} storageKey={key}>{children}</AccountLayout>;
}

function AccountLayout({ children, storageKey }: MainLayoutProps & { storageKey: string }) {
  const { profile } = useProfile();
  const { permissions } = usePermissions();
  const { pathname, search, hash } = useLocation();
  const editing = pathname === '/settings' && new URLSearchParams(search).has('menu');
  const [menu, setMenu] = useState(() => readMenu(storageKey));
  const [storageError, setStorageError] = useState(false);
  const { items, links } = navigation(menu, permissions);

  function updateMenu(next: MenuState) {
    setMenu(next);
    try {
      localStorage.setItem(storageKey, JSON.stringify(next));
      setStorageError(false);
    } catch {
      setStorageError(true);
    }
  }

  useEffect(() => {
    const anchor = hash === '#menu' && document.getElementById('menu');
    if (anchor) {
      anchor.scrollIntoView({ block: 'center' });
      anchor.focus({ preventScroll: true });
    } else window.scrollTo(0, 0);
  }, [pathname, editing, hash]);

  // Sidebar ridotta a icone (solo desktop): preferenza persistente sul dispositivo
  const [sidebarCollapsed, setSidebarCollapsed] = useState(readSidebarCollapsed);

  const toggleSidebarCollapsed = () => {
    setSidebarCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(SIDEBAR_COLLAPSED_KEY, String(next));
      } catch {
        // localStorage non disponibile: la preferenza resta solo per la sessione
      }
      return next;
    });
  };

  // Applica la lingua salvata sul profilo utente: la preferenza segue l'account
  // su qualunque dispositivo, non solo il browser corrente.
  useEffect(() => {
    if (profile?.language && profile.language !== i18n.language) {
      i18n.changeLanguage(profile.language);
    }
  }, [profile?.language]);

  return (
    <div className={sidebarCollapsed ? 'sv-shell sv-side sv-rail' : 'sv-shell sv-side'}>
      <Sidebar links={links} collapsed={sidebarCollapsed} onToggleCollapse={toggleSidebarCollapsed} />
      <header className="sv-bar"><Brand /><AccountLink /></header>
      <main className="sv-content" data-page={pathname}>
        {editing ? (
          <MenuPreferences fixed={fixed} items={items} menu={menu} onChange={updateMenu}
            reset={() => updateMenu(defaults)} storageError={storageError} />
        ) : children}
      </main>
      <BottomNav links={links} />
    </div>
  );
}
