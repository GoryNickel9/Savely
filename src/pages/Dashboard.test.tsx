// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import Dashboard from './Dashboard';

vi.mock('@/hooks/useProfile', () => ({ useProfile: () => ({ defaultCurrency: 'EUR' }) }));
vi.mock('@/components/TransactionEditor', () => ({ default: () => null }));
const mocks = vi.hoisted(() => ({ balance: vi.fn(), transactions: vi.fn() }));
vi.mock('@/hooks/useTransactionBalance', () => ({ useTransactionBalance: mocks.balance }));
vi.mock('@/hooks/useTransactions', () => ({ useTransactions: mocks.transactions }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: { id: 'u1' } }) }));
vi.mock('@/hooks/useCouplePairStatus', () => ({ useCouplePairStatus: () => ({ connection: null }) }));
vi.mock('@/hooks/useSharedExpenses', () => ({ useSharedExpenses: () => ({ sharedExpenses: [] }) }));
vi.mock('@/hooks/useBudgets', () => ({ useBudgets: () => ({ budgets: [] }) }));
vi.mock('@/components/layout/MainLayout', () => ({ default: ({ children }: { children: ReactNode }) => <>{children}</> }));
vi.mock('@/components/dashboard/PeriodPicker', () => ({ default: () => null }));
vi.mock('@/components/dashboard/IncomeExpenseChart', () => ({ default: () => null }));
vi.mock('@/components/dashboard/CategoryDonut', () => ({ default: () => null }));
vi.mock('@/components/dashboard/RecentTransactions', () => ({ default: () => null }));
vi.mock('@/components/dashboard/BudgetsWidget', () => ({ default: () => null }));

beforeEach(() => {
  mocks.transactions.mockReturnValue({ transactions: [] });
  mocks.balance.mockReturnValue({ data: { balance: 12345.67, previousBalance: 10000 }, isError: false });
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

it('confronta entrate e uscite col mese scorso e mostra solo l’importo del risparmio', () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(2026, 11, 27, 12));
  mocks.transactions.mockReturnValue({ transactions: [
    { type: 'income', amount: 575.58, date: '2026-12-01', currency: 'EUR' },
    { type: 'expense', amount: 889.98, date: '2026-12-27', currency: 'EUR' },
    { type: 'income', amount: 4700, date: '2026-11-01', currency: 'EUR' },
    { type: 'expense', amount: 1645, date: '2026-11-30', currency: 'EUR' },
  ] });
  mocks.balance.mockReturnValue({ data: { balance: 1000, previousBalance: 1000 } });
  render(<Dashboard />);
  expect(screen.getAllByText('Rispetto allo scorso mese')).toHaveLength(2);
  expect(screen.queryByText('1–30 nov 2026')).toBeNull();
  expect(screen.getByText('-87,8%').className).toBe('negative');
  expect(screen.getByText('-45,9%').className).toBe('positive');
  const savings = screen.getByText('€-314,40').closest('.m3');
  expect(savings).toBeTruthy();
  expect(savings?.textContent).not.toContain('%');
  expect(screen.queryByText('Risparmio sulle entrate')).toBeNull();
  expect(screen.getByText('0%').className).toBe('');
});

it('a Capodanno conserva la data del saldo e non mostra percentuali sul risparmio', () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(2027, 0, 1, 12));
  const {container} = render(<Dashboard />);
  expect(screen.queryByText('1–31 dic 2026')).toBeNull();
  expect(container.querySelector('.m3 small')).toBeNull();
  expect(container.querySelector('.m0 small')?.textContent).toContain('31 dic 2026');
  expect(container.querySelector('.m1 small b')).toBeNull();
});

it('mostra il saldo SQL anche senza movimenti caricati nel browser', () => {
  render(<Dashboard />);
  expect(screen.getByText('€12.345,67')).toBeTruthy();
});

it('mostra un errore invece di spacciare il risultato precedente per il saldo aggiornato', () => {
  mocks.balance.mockReturnValue({ data: { balance: 12345.67, previousBalance: 10000 }, isError: true });
  render(<Dashboard />);
  expect(screen.getByText('Impossibile caricare il saldo')).toBeTruthy();
  expect(screen.queryByText('€12.345,67')).toBeNull();
  expect(screen.getByText('—')).toBeTruthy();
});

it('non mostra un saldo zero mentre attende la risposta SQL', () => {
  mocks.balance.mockReturnValue({ data: undefined, isError: false });
  render(<Dashboard />);
  expect(screen.getByText('Caricamento...')).toBeTruthy();
  expect(screen.getByText('—')).toBeTruthy();
});
