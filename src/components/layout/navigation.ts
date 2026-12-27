import {
  ArrowLeftRight, BookOpen, ChartNoAxesCombined, Cigarette, Dices, Flame, Grid2X2,
  HeartHandshake, Layers, Lightbulb, PiggyBank, Repeat, Shield, WalletCards,
} from 'lucide-react';
import type { Permissions } from '@/lib/types';
import type { Item, MenuState } from './MenuPreferences';

export const fixed: Item[] = [
  ['/', 'Dashboard', Grid2X2],
  ['/transactions', 'Transazioni', ArrowLeftRight],
];

const optional: Item[] = [
  ['/budget', 'Budget', PiggyBank],
  ['/portfolio', 'Portfolio', WalletCards],
  ['/insights', 'Insights', Lightbulb],
  ['/charts', 'Grafici', ChartNoAxesCombined],
  ['/recurring', 'Spese ricorrenti', Repeat],
  ['/couple-budget', 'Budget familiare', HeartHandshake],
  ['/poker', 'Poker', Dices],
  ['/fumo', 'Fumo', Cigarette],
  ['/fire', 'FIRE', Flame],
  ['/tcg', 'TCG', Layers],
  ['/libreria', 'Libreria', BookOpen],
  ['/admin', 'Amministrazione', Shield],
];

const required: Record<string, keyof Permissions> = {
  '/couple-budget': 'couple_expenses', '/poker': 'poker', '/fumo': 'fumo',
  '/fire': 'fire', '/tcg': 'tcg', '/libreria': 'libreria', '/admin': 'admin',
};

export const defaults: MenuState = { order: optional.map(([id]) => id), hidden: [] };

export function readMenu(key: string): MenuState {
  try {
    const saved = JSON.parse(localStorage.getItem(key) ?? 'null');
    if (Array.isArray(saved?.order) && Array.isArray(saved?.hidden)) {
      const known = (id: unknown): id is string => typeof id === 'string' && defaults.order.includes(id);
      return {
        order: [...new Set<string>([...saved.order.filter(known), ...defaults.order])],
        hidden: defaults.order.filter(id => saved.hidden.includes(id)),
      };
    }
  } catch {
    // The menu still works when storage is disabled or unreadable.
  }
  return defaults;
}

export function navigation(menu: MenuState, permissions: Permissions | null) {
  const available = optional.filter(([id]) => !required[id] || permissions?.[required[id]]);
  const items = menu.order.flatMap(id => available.filter(([path]) => path === id));
  const links = [...fixed, ...items.filter(([id]) => !menu.hidden.includes(id))];
  return { items, links };
}
