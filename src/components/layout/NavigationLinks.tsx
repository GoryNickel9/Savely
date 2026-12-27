import { Link, NavLink } from 'react-router';
import { ChevronRight } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useAccountName } from '@/hooks/useAccountName';
import type { Item } from './MenuPreferences';

export function Brand() {
  return <Link to="/" className="sv-brand" aria-label="Savely">
    <span>Savely</span>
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
