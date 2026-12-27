// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, expect, it, vi } from 'vitest';
import type { Permissions } from '@/lib/types';
import { defaults, navigation, readMenu } from './navigation';
import Sidebar from './Sidebar';

const all: Permissions = {
  admin: false, couple_expenses: true, poker: true, fumo: true,
  fire: true, tcg: true, libreria: true,
};
const mocks = vi.hoisted(() => ({ signOut: vi.fn() }));
vi.mock('@/hooks/useProfile', () => ({ useProfile: () => ({ profile: null }) }));
vi.mock('@/hooks/useAuth', () => ({
  useAuth: () => ({ signOut: mocks.signOut, user: { email: 'test@example.com' } }),
}));

afterEach(() => {
  cleanup();
  localStorage.clear();
});

function show(permissions: Permissions | null, collapsed = false) {
  const { links } = navigation(readMenu('test'), permissions);
  const onToggleCollapse = vi.fn();
  render(
    <MemoryRouter initialEntries={['/tcg/magic']}>
      <Sidebar links={links} collapsed={collapsed} onToggleCollapse={onToggleCollapse} />
    </MemoryRouter>
  );
  return { nav: within(screen.getByRole('navigation')), onToggleCollapse };
}

it('mantiene Dashboard e Transazioni in testa e apre le opzioni dal profilo', () => {
  const { nav } = show(all);
  expect(nav.getAllByRole('link').map(a => a.getAttribute('href'))).toEqual([
    '/', '/transactions', '/budget', '/portfolio', '/insights', '/charts', '/recurring',
    '/couple-budget', '/poker', '/fumo', '/fire', '/tcg', '/libreria',
  ]);
  expect(screen.getByRole('link', {name: /test · Opzioni/}).getAttribute('href')).toBe('/settings');
  fireEvent.click(screen.getByRole('button', { name: 'Esci' }));
  expect(mocks.signOut).toHaveBeenCalledOnce();
});

it('ignora moduli riservati, duplicati e tentativi di nascondere le voci fisse', () => {
  localStorage.setItem('test', JSON.stringify({
    order: ['/admin','/fumo','/charts','/charts','/categories','/transactions'],
    hidden: ['/','/transactions','/budget'],
  }));
  const { nav } = show(null);
  expect(nav.getAllByRole('link').map(a => a.getAttribute('href'))).toEqual([
    '/', '/transactions', '/charts', '/portfolio', '/insights', '/recurring',
  ]);
  expect(readMenu('other')).toEqual(defaults);
});

it('limita anche la personalizzazione ai permessi effettivi', () => {
  const {items, links} = navigation(defaults, { ...all, admin:true, poker:false, fire:false, libreria:false });
  expect(items.map(([id]) => id)).toEqual([
    '/budget','/portfolio','/insights','/charts','/recurring','/couple-budget','/fumo','/tcg','/admin',
  ]);
  expect(links.slice(2)).toEqual(items);
});

it('ripristina un menu leggibile se le preferenze sono danneggiate', () => {
  localStorage.setItem('test', '{');
  expect(readMenu('test')).toEqual(defaults);
});

it('mantiene i nomi accessibili in modalità compatta e attiva il modulo della sottopagina', () => {
  const { nav, onToggleCollapse } = show(all, true);
  expect(nav.getByRole('link', { name: 'TCG' }).getAttribute('aria-current')).toBe('page');
  expect(nav.getByRole('link', { name: 'Dashboard' }).hasAttribute('aria-current')).toBe(false);
  fireEvent.click(screen.getByRole('button',{name:'Barra laterale'}));
  expect(onToggleCollapse).toHaveBeenCalledOnce();
});
