import { useState } from 'react';
import { Menu } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Links } from './NavigationLinks';
import type { Item } from './MenuPreferences';

export default function BottomNav({ links }: { links: Item[] }) {
  const [open, setOpen] = useState(false);
  const { t } = useTranslation();
  return (
    <nav className="sv-mobile" aria-label={t('Navigazione principale')}>
      <Links items={links.slice(0, 4)} />
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogTrigger className="sv-link" aria-label={t('Altro')}>
          <Menu size={19}/><span>{t('Altro')}</span>
        </DialogTrigger>
        <DialogContent className="sv-menu">
          <DialogTitle>{t('Menu')}</DialogTitle>
          <nav><Links items={links} close={() => setOpen(false)} /></nav>
        </DialogContent>
      </Dialog>
    </nav>
  );
}
