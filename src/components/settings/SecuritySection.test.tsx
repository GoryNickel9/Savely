// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import SecuritySection from './SecuritySection';

const current = '11111111-1111-4111-8111-111111111111';
const other = '22222222-2222-4222-8222-222222222222';
const mocks = vi.hoisted(() => ({
  remove: vi.fn(), signOut: vi.fn(), refetch: vi.fn(),
  agents: new Map<string, string>(),
  brands: new Map<string, string>(),
  devices: new Map<string, { device_manufacturer?: string; device_model?: string }>(),
}));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ session: { access_token: `a.${btoa(JSON.stringify({ session_id: current }))}.b` } }) }));
vi.mock('@/hooks/useMfa', () => ({
  useFactors: () => ({ data: { factors: [], aalCurrent: 'aal1' }, isLoading: false }),
  useEnrollTotp: () => ({}), useVerifyEnrollment: () => ({}), useUnenrollFactor: () => ({}), challengeAndVerify: vi.fn(),
}));
vi.mock('@/hooks/useActiveSessions', () => ({
  useActiveSessions: () => ({ data: [current, other].map(id => ({ id, session_id: id,
    user_agent: mocks.agents.get(id) ?? navigator.userAgent, browser_brand: mocks.brands.get(id),
    ...mocks.devices.get(id),
    created_at: '2026-10-20T12:00:00Z' })), isLoading: false, refetch: mocks.refetch }),
  useDeleteSession: () => ({ mutateAsync: mocks.remove }),
}));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { auth: { signOut: mocks.signOut } } }));
beforeEach(() => {
  vi.clearAllMocks();
  mocks.agents.clear();
  mocks.brands.clear();
  mocks.devices.clear();
  mocks.remove.mockResolvedValue(undefined);
  mocks.signOut.mockResolvedValue({ error: null });
});
afterEach(cleanup);

it('keeps two sessions with the same browser and marks only the exact current session', () => {
  render(<SecuritySection />);
  expect(screen.getAllByRole('listitem')).toHaveLength(2);
  expect(screen.getAllByText('Attuale')).toHaveLength(1);
  expect(screen.getAllByText(/Questo dispositivo/)).toHaveLength(1);
  expect(screen.getAllByRole('button', { name: 'Disconnetti questo dispositivo' })).toHaveLength(1);
});
it('disconnects the selected session by identifier', async () => {
  render(<SecuritySection />);
  fireEvent.click(screen.getByRole('button', { name: 'Disconnetti questo dispositivo' }));
  await waitFor(() => expect(mocks.remove).toHaveBeenCalledWith(other));
});
it('labels the native app and unidentified clients separately', () => {
  mocks.agents.set(current, `Savely Android · session ${current}`);
  mocks.agents.set(other, 'okhttp/4.12.0');
  render(<SecuritySection />);
  expect(screen.getByText('Savely per Android')).toBeTruthy();
  expect(screen.getByText('Dispositivo non riconosciuto')).toBeTruthy();
});
it('shows Brave and Chrome independently when both use the same user agent', () => {
  const agent = 'Mozilla/5.0 (Windows NT 10.0) AppleWebKit/537.36 Chrome/120.0 Safari/537.36';
  mocks.agents.set(current, agent);
  mocks.agents.set(other, agent);
  mocks.brands.set(other, 'Brave');
  render(<SecuritySection />);
  expect(screen.getByText('Chrome su Windows')).toBeTruthy();
  expect(screen.getByText('Brave su Windows')).toBeTruthy();
});
it.each([
  ['Google', 'Pixel 8', 'Google Pixel 8'],
  ['google', 'Google Pixel 8', 'Google Pixel 8'],
  [undefined, 'Pixel 8', 'Pixel 8'],
])('shows the Android model %s %s without duplicating its manufacturer', (manufacturer, model, expected) => {
  mocks.agents.set(current, `Savely Android · session ${current}`);
  mocks.devices.set(current, { device_manufacturer: manufacturer, device_model: model });
  mocks.agents.set(other, 'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/120.0 Mobile Safari/537.36');
  render(<SecuritySection />);
  expect(screen.getByText(`Savely per Android · ${expected}`)).toBeTruthy();
  expect(screen.getByText('Chrome su Android')).toBeTruthy();
});
it('keeps the Android label when only the manufacturer is available', () => {
  mocks.agents.set(current, `Savely Android · session ${current}`);
  mocks.devices.set(current, { device_manufacturer: 'Google' });
  render(<SecuritySection />);
  expect(screen.getByText('Savely per Android')).toBeTruthy();
});
it('signs out the other sessions and refreshes the actual session list', async () => {
  render(<SecuritySection />);
  fireEvent.click(screen.getByRole('button', { name: 'Disconnetti altre sessioni' }));
  await waitFor(() => expect(mocks.signOut).toHaveBeenCalledWith({ scope: 'others' }));
  await waitFor(() => expect(mocks.refetch).toHaveBeenCalledOnce());
});
