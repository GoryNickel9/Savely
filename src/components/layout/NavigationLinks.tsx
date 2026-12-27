import { Link, NavLink } from 'react-router';
import { ChevronRight } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useAccountName } from '@/hooks/useAccountName';
import type { Item } from './MenuPreferences';

export function Brand() {
  return <Link to="/" className="sv-brand" aria-label="Savely">
    <svg viewBox="0 0 36 36" width="34" height="34" aria-hidden>
      <path fill="currentColor" d="M3 19C3 9 10 3 19 3h14L22 14H12a9 9 0 0 0-9 5Z"/>
      <path fill="currentColor" d="M33 17c0 10-7 16-16 16H3l11-11h10a9 9 0 0 0 9-5Z"/>
      <path opacity=".6" fill="currentColor" d="M3 21c3-4 6-5 11-5h10l9-10v9c-3 4-6 5-11 5H12L3 30Z"/>
    </svg><span>Savely</span>
  </Link>;
}

export function Links({items, close}: {items: Item[]; close?: () => void}) {
  const { t } = useTranslation();
  return items.map(([path,label,Icon]) => <NavLink key={path} to={path} onClick={close}
    aria-label={t(label)} title={t(label)} className="sv-link">
    <Icon size={19}/><span>{t(label)}</span>
  </NavLink>);
}

export function AccountLink() {
  const name = useAccountName();
  const { t } = useTranslation();
  const initials = name.split(/\s+/).slice(0, 2).map(word => word.charAt(0)).join('').toUpperCase();
  const label = name + ' · ' + t('Opzioni');
  return (
    <NavLink to="/settings" aria-label={label} title={label} className="sv-account">
      <b>{initials}</b><span>{name}</span><ChevronRight size={16} />
    </NavLink>
  );
}
