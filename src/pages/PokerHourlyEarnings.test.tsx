// @vitest-environment jsdom
import type { ReactNode } from 'react';
import { MemoryRouter } from 'react-router';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import PokerHourlyEarnings from './PokerHourlyEarnings';

const mocks = vi.hoisted(() => ({
  from: vi.fn(),
  useSupabaseData: vi.fn(),
}));

vi.mock('@/components/layout/MainLayout', () => ({
  default: ({ children }: { children: ReactNode }) => <>{children}</>,
}));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: { id: 'player' } }) }));
vi.mock('@/hooks/useSupabaseData', () => ({ useSupabaseData: mocks.useSupabaseData }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { from: mocks.from } }));

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

it.each([
  { date: new Date(2026, 11, 5), month: /dicembre 2026/i, rate: '70.00', ev: '105.00' },
  { date: new Date(2027, 0, 5), month: /gennaio 2027/i, rate: '100.00', ev: '150.00' },
])('applica il deal per mese e anno quando mostra $month', async ({ date, month, rate, ev }) => {
  vi.setSystemTime(date);
  const savedDealQuery = {
    select: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    order: vi.fn().mockReturnThis(),
    limit: vi.fn().mockReturnThis(),
    maybeSingle: vi.fn().mockResolvedValue({ data: { deal: 0.7 }, error: null }),
  };
  mocks.from.mockReturnValue(savedDealQuery);
  mocks.useSupabaseData.mockReturnValue({
    loading: false,
    data: ['2027-01-01', '2026-12-01'].map(date => ({
      id: date,
      date,
      hours_played: 2,
      profit_loss: 200,
      net_won_ev: 300,
      hourly_rate: 100,
      hourly_rate_ev: 150,
    })),
  });
  const client = new QueryClient();
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter><PokerHourlyEarnings /></MemoryRouter>
    </QueryClientProvider>,
  );

  const historicalYear = within(screen.getByRole('row', { name: /^2026 / }));
  expect(await historicalYear.findByText('€70.00')).toBeTruthy();
  expect(historicalYear.getByText('€105.00')).toBeTruthy();

  const fullYear = within(screen.getByRole('row', { name: /^2027 / }));
  expect(fullYear.getByText('€100.00')).toBeTruthy();
  expect(fullYear.getByText('€150.00')).toBeTruthy();

  const monthlyRow = within(screen.getByRole('row', { name: month }));
  expect(monthlyRow.getByText(`€${rate}`)).toBeTruthy();
  expect(monthlyRow.getByText(`€${ev}`)).toBeTruthy();

  const [editButton] = monthlyRow.getAllByRole('button');
  fireEvent.click(editButton);
  const [profitInput] = monthlyRow.getAllByRole('spinbutton');
  fireEvent.change(profitInput, { target: { value: '400' } });
  expect(monthlyRow.getByText(`€${(Number(rate) * 2).toFixed(2)}`)).toBeTruthy();
  expect(monthlyRow.getByText(`€${ev}`)).toBeTruthy();
});
