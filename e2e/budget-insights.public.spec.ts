import { budgetSpending } from '../server/budget-spending';
import type { Transaction, Budget, Category } from '../src/lib/types';
import { test, expect, type Page } from '@playwright/test';

test.use({ timezoneId: 'Europe/Rome' });

const userId = '11111111-1111-4111-8111-111111111111';
const sessionId = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const otherId = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const user = { id: userId, email: 'budget-fixture@example.invalid', aud: 'authenticated', role: 'authenticated',
  app_metadata: { provider: 'email', providers: ['email'] }, user_metadata: {}, created_at: '2026-01-01T00:00:00Z' };
const encode = (value: unknown) => Buffer.from(JSON.stringify(value)).toString('base64url');
const expiry = Date.parse('2027-01-01T00:00:00Z') / 1000;
const token = `${encode({ alg: 'HS256', typ: 'JWT' })}.${encode({ sub: userId, session_id: sessionId, aal: 'aal1', amr: [], role: 'authenticated', exp: expiry })}.fixture`;
const categories = [
  { id: 'food', user_id: userId, name: 'Cibo', icon: '🍔', color: '#f97316', type: 'expense', spending_pattern: 'regular', deleted_at: null },
  { id: 'dentist', user_id: userId, name: 'Dentista', icon: '🦷', color: '#3b82f6', type: 'expense', spending_pattern: 'occasional', deleted_at: null },
];
const budgets = categories.map((category, index) => ({ id: `budget-${index}`, user_id: userId, category_id: category.id,
  category, amount: index ? 200 : 300, currency: 'EUR', month: 1, year: 2000 }));
const transactions = [250, 100, 20].map((amount, index) => ({ id: `tx-${index}`, user_id: userId, amount, currency: 'EUR', exchange_rate_eur: 1,
  category_id: categories[index]?.id ?? null, category: categories[index] ?? null, date: '2026-11-01', type: 'expense', description: null, deleted_at: null }));
const forecast = {
  schemaVersion: 2, modelVersion: 'regular180-occasional730-mean-v3', userId, timeZone: 'Europe/Rome', generatedAt: '2026-11-01T12:00:00Z', inputSha256: 'a'.repeat(64),
  budgetSpending: budgetSpending(transactions as unknown as Transaction[], budgets as unknown as Budget[], categories as unknown as Category[], '2026-11-01'),
  occasionalSpending: { startDate: '2025-12-01', endDate: '2026-11-01', months: 12, categories: [
    { categoryId: 'dentist', total: '300.00', averageMonthly: '25.00', expectedMonthly: '200.00', exceeded: false, over: '0.00' },
  ] },
  forecast: { date: '2026-11-01', historyDays: 180, available: true, spent: '370.00', scheduled: '50.00', variable: '100.00', total: '520.00',
    budget: { limit: '500.00' }, unsupportedRecurring: 0, unsupportedBudgets: 0, categories: [
      { categoryId: 'food', spent: '250.00', scheduled: '0.00', variable: '100.00', total: '350.00', budget: { limit: '300.00' } },
      { categoryId: 'dentist', spent: '100.00', scheduled: '50.00', variable: '0.00', total: '150.00', budget: { limit: '200.00' } },
      { categoryId: null, spent: '20.00', scheduled: '0.00', variable: '0.00', total: '20.00', budget: null },
    ], points: Array.from({ length: 30 }, (_, index) => ({ day: index + 1, actual: index ? null : '370.00', projected: (370 + index * 150 / 29).toFixed(2) })),
  },
};

/** Every financial/auth request is intercepted; no real login or data is created. */
async function fixtures(page: Page, language = 'it') {
  let otherActive = true;
  const disconnected: string[] = [];
  await page.clock.setFixedTime(new Date('2026-11-01T12:00:00Z'));
  await page.route('https://fonts.googleapis.com/**', route => route.fulfill({ contentType: 'text/css', body: '' }));
  await page.route('https://*.supabase.co/**', async route => {
    const url = new URL(route.request().url());
    const path = url.pathname;
    let body: unknown = [];
    if (path.endsWith('/auth/v1/user')) body = user;
    else if (path.endsWith('/auth/v1/factors')) body = { all: [], totp: [], phone: [] };
    else if (path.endsWith('/auth/v1/logout')) { otherActive = false; body = {}; }
    else if (path.endsWith('/rest/v1/profiles')) body = { id: 'profile', user_id: userId, permissions: { couple_expenses: true }, couple_code: 'ABCDEFGH', default_currency: 'EUR', language, full_name: 'Fixture' };
    else if (path.endsWith('/rest/v1/categories')) body = categories;
    else if (path.endsWith('/rest/v1/transactions') || path.endsWith('/rest/v1/personal_transactions')) body = transactions;
    else if (path.endsWith('/rest/v1/couple_category_links')) body = [
      { couple_category_name: 'Cibo', personal_category_id: 'food', link_kind: 'automatic' },
      { couple_category_name: 'Vacanze insieme', personal_category_id: null, link_kind: 'missing' },
    ];
    else if (path.endsWith('/rest/v1/budgets')) body = budgets;
    else if (path.endsWith('/rest/v1/couple_connections')) body = { id: 'connection', user_a: userId, user_b: 'partner', revoked_at: null };
    else if (path.endsWith('/rest/v1/couple_budgets')) body = ['Cibo', 'Vacanze insieme'].map((name, index) => ({ id: `family-${index}`, connection_id: 'connection', couple_category_name: name, amount: 300, currency: 'EUR' }));
    else if (path.endsWith('/rest/v1/shared_expenses_view')) body = ['Cibo', 'Vacanze insieme'].map((name, index) => ({
      id: `shared-${index}`, original_tx_id: `tx-${index}`, connection_id: 'connection', created_by: userId, couple_category_name: name,
      category_icon: index ? '✈️' : '🛒', date: '2026-10-15', created_at: '2026-10-15', total_amount: 100,
      currency: 'EUR', exchange_rate_eur: 1, my_share_amount: 50, creator_share_amount: 50, partner_share_amount: 50, tx_deleted_at: null,
    }));
    else if (path.endsWith('/rpc/get_active_sessions')) body = [sessionId, ...(otherActive ? [otherId] : [])].map(id => ({
      id, session_id: id, user_agent: route.request().headers()['user-agent'], created_at: '2026-10-20T12:00:00Z', ip: null,
    }));
    else if (path.endsWith('/rpc/delete_session')) { disconnected.push(route.request().postDataJSON().p_session_id); otherActive = false; body = null; }
    await route.fulfill({ status: 200, contentType: 'application/json', headers: {
      'content-range': '0-2/3', 'access-control-expose-headers': 'content-range',
    }, body: JSON.stringify(body) });
  });
  await page.route('**/api/spending-forecast', route => route.fulfill({ json: forecast }));
  await page.route('**/api/android-update?*', route => route.fulfill({ status: 503, json: {} }));
  await page.addInitScript(({ language, token, user, expiry }) => {
    localStorage.setItem('savely-language', language);
    localStorage.setItem('savely_cookie_consent', JSON.stringify({ value: 'essential', ts: Date.now() }));
    localStorage.setItem('theme', 'light');
    localStorage.setItem('sb-crqnfbahytzenisospcx-auth-token', JSON.stringify({
      access_token: token, token_type: 'bearer', refresh_token: 'fixture-refresh', expires_in: 3600, expires_at: expiry, user,
    }));
  }, { language, token, user, expiry });
  return disconnected;
}

test('Laguna uses the SQL balance, the shared transaction editor and the per-user menu', async ({ page }, info) => {
  await fixtures(page);
  const errors: string[] = [];
  page.on('pageerror', e => errors.push(e.message));
  const rows = [...transactions];
  const insertions: Record<string, unknown>[] = [];
  await page.route('https://*.supabase.co/rest/v1/rpc/get_transaction_balance', route => route.fulfill({
    json: {balance: 14287.65 - insertions.length * 38, previous_balance: 12800},
  }));
  await page.route('https://*.supabase.co/rest/v1/personal_transactions?*', route => route.fulfill({
    headers: {'content-range': '0-' + (rows.length-1) + '/' + rows.length, 'access-control-expose-headers':'content-range'},
    json: rows,
  }));
  await page.route('https://*.supabase.co/rest/v1/transactions?*', route => {
    if (route.request().method() !== 'POST') return route.fallback();
    const body = route.request().postDataJSON();
    insertions.push(body);
    rows.unshift({...transactions[2], ...body, id:'created'});
    return route.fulfill({ json:rows[0] });
  });
  await page.goto('/');
  await expect(page.locator('.sv-stat.m0 strong')).toHaveText('€14.287,65');
  await expect(page.locator('.sv-land')).toHaveAttribute('data-period','giorno');
  await expect(page.locator('.sv-flow .recharts-line')).toHaveCount(2);
  await expect(page.locator('.sv-sidebar a[href="/admin"]')).toHaveCount(0);
  await expect(page.locator('.sv-sidebar a[href="/poker"]')).toHaveCount(0);
  await expect(page.locator('.sv-sidebar a[href="/couple-budget"]')).toBeVisible();
  const brand = page.getByRole('link', {name:'Savely', exact:true});
  const wallet = () => brand.evaluate(el => getComputedStyle(el, '::before').backgroundImage);
  for (const width of [1366,1024,390,320]) {
    await page.setViewportSize({width,height:900});
    await expect.poll(wallet).toContain('/icon-192.png');
    await expect(page.locator('.sv-limit .sv-tile').first()).toBeVisible();
    await expect(page.locator('.sv-movement .sv-tile').first()).toBeVisible();
    await expect(page.locator('.sv-mobile')).toBeVisible({visible:width<=1020});
    await expect(page.locator('.sv-sidebar')).toBeVisible({visible:width>1020});
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0);
    await page.screenshot({path:info.outputPath('laguna-'+width+'.png')});
  }
  await page.getByRole('button',{name:'Nuova Transazione'}).click();
  const editor = page.getByRole('dialog');
  await expect(editor.getByText('Condividi con il partner')).toBeVisible();
  await editor.getByRole('spinbutton').fill('38');
  await editor.getByLabel('Descrizione').fill('Prova Laguna');
  await editor.getByRole('button',{name:'Salva'}).click();
  await expect(page.locator('.sv-stat.m0 strong')).toHaveText('€14.249,65');
  await expect(page.locator('.sv-ledger')).toContainText('Prova Laguna');
  expect(insertions).toMatchObject([{amount:38, currency:'EUR', exchange_rate_eur:1, type:'expense', user_id:userId}]);
  await page.locator('.sv-bar .sv-account').click();
  await page.getByRole('link',{name:'Gestisci menu'}).click();
  await page.getByRole('button',{name:'Sposta su Portfolio'}).click();
  await page.getByRole('switch',{name:'Budget',exact:true}).click();
  await page.reload();
  await expect(page.locator('.sv-mobile a')).toHaveText(['Dashboard','Transazioni','Portfolio','Insights']);
  await expect(page.getByRole('switch',{name:'Poker'})).toHaveCount(0);
  await page.getByRole('link',{name:'Torna alle opzioni'}).click();
  await expect(page.locator('.sv-menu-entry')).toBeInViewport();
  await page.setViewportSize({width:1366,height:900});
  await page.getByRole('button',{name:'Barra laterale'}).click();
  await page.locator('.sv-sidebar nav a[href="/transactions"]').click();
  await expect(page.getByRole('heading', {name:'Transazioni', exact:true})).toBeVisible();
  await expect(page.locator('.sv-shell')).toHaveClass(/sv-rail/);
  await expect.poll(wallet).toContain('/icon-192.png');
  await brand.screenshot({path:info.outputPath('logo-compatto.png')});
  await page.getByRole('button',{name:'Modifica Transazione'}).first().click();
  await expect(page.getByRole('dialog',{name:'Modifica Transazione'})).toBeVisible();
  await expect(editor.getByLabel('Importo')).toHaveValue(/^(250|100|20)(\.00)?$/);
  await page.keyboard.press('Escape');
  await page.getByRole('button',{name:'Nuova',exact:true}).click();
  await expect(page.getByRole('dialog',{name:'Nuova Transazione'})).toBeVisible();
  expect(errors).toEqual([]);
});


test('Laguna shows daily EUR values and updates the landscape on focus', async ({ page }, info) => {
  await fixtures(page);
  const localTime = async (hour: string) => page.clock.setFixedTime(new Date('2026-11-24T' + hour + ':00:00+01:00'));
  await localTime('06');
  const work = { ...categories[0], id: 'work', type: 'income', name: 'Lavoro', icon: '💼', color: '#43d4bf' };
  const travel = { ...categories[0], id: 'travel', name: 'Trasporti', icon: '🚆', color: '#a78bfa' };
  const home = { ...categories[0], id: 'home', name: 'Casa', icon: '🏡', color: '#2dd4bf' };
  const all = [...categories, travel, home];
  const limits = all.map((category, i) => ({ ...budgets[0], id: category.id, category, category_id: category.id, amount: [350,200,180,750][i] }));
  const row = (day: string, category: typeof work, amount: number, description: string) => ({
    ...transactions[0], id: day + category.id, date: '2026-' + day, amount, description,
    category, type: category.type, category_id: category.id,
  });
  const history = [
    row('11-24', categories[0], 38, 'Supermercato'), row('11-23', travel, 45, 'Treno'),
    row('11-22', work, 460, 'Consulenza'), row('11-19', home, 98, 'Energia'),
    row('11-18', categories[0], 65, 'Cena'), row('11-16', categories[1], 120, 'Controllo'),
    row('11-15', work, 900, 'Stipendio'), row('11-12', travel, 86, 'Abbonamento'),
    row('11-10', categories[0], 105, 'Spesa'), row('11-08', home, 620, 'Affitto'),
    { ...row('11-06', work, 500, 'Progetto'), currency:'USD', exchange_rate_eur:0.9 },
    row('11-04', categories[0], 72, 'Spesa'), row('11-02', work, 950, 'Stipendio'),
    row('10-10', home, 620, 'Affitto'), row('10-11', work, 2400, 'Stipendio'),
    row('10-13', categories[0], 320, 'Spesa'), row('10-15', travel, 110, 'Treno'),
  ];
  const date = '2026-11-24';
  const comparison = budgetSpending(history as unknown as Transaction[], limits as unknown as Budget[], all as unknown as Category[], date);
  const points = forecast.forecast.points.map(({day}) => ({
    day, actual: day <= 24 ? '370.00' : null, projected: day >= 24 ? (370 + (day - 24) * 25).toFixed(2) : null,
  }));
  await page.route('**/api/spending-forecast', route => route.fulfill({ json: {
    ...forecast, budgetSpending: comparison, occasionalSpending: { ...forecast.occasionalSpending, endDate: date },
    forecast: { ...forecast.forecast, date, points },
  } }));
  await page.route('https://*.supabase.co/rest/v1/budgets?*', route => route.fulfill({ json: limits }));
  await page.route('https://*.supabase.co/rest/v1/personal_transactions?*', route => route.fulfill({
    json: history, headers: { 'content-range':'0-16/17','access-control-expose-headers':'content-range' },
  }));
  await page.route('https://*.supabase.co/rest/v1/rpc/get_transaction_balance', route => route.fulfill({
    json: {balance: 14287.65, previous_balance: 12776.65},
  }));
  await page.setViewportSize({width:1366,height:1200});
  await page.goto('/');
  await expect(page.locator('.sv-stat.m1 strong')).toHaveText(/^€2\.?760,00$/);
  await expect(page.locator('.sv-stat.m0 small')).toContainText('31 ott 2026');
  const comparisons = page.locator('.sv-stat:not(.m0) small');
  await expect(comparisons).toHaveCount(3);
  for (const label of await comparisons.all()) {
    await expect(label).toContainText('Rispetto allo scorso mese');
    await expect(label).toContainText('1–31 ott 2026');
  }
  await expect(page.locator('.m3 small b')).toHaveText('+11,9%');
  await expect(page.locator('.sv-savings-rate b')).toHaveText('54,7%');
  await expect(page.locator('.sv-savings-rate small')).toHaveText('1–24 nov 2026');
  const green = 'rgb(101, 239, 172)';
  const red = 'rgb(255, 133, 140)';
  await expect(page.locator('.sv-stat.m1 small b')).toHaveCSS('color', green);
  await expect(page.locator('.sv-stat.m2 small b')).toHaveCSS('color', red);
  await expect(page.locator('.sv-stat.m3 small b')).toHaveCSS('color', green);
  await expect(page.locator('.sv-land')).toHaveAttribute('data-period','alba');
  for (const [hour, scene] of [['09','giorno'], ['17','tramonto'], ['20','notte']]) {
    await localTime(hour);
    await page.evaluate(() => window.dispatchEvent(new Event('focus')));
    await expect(page.locator('.sv-land')).toHaveAttribute('data-period', scene);
  }
  await expect(page.locator('.sv-limit .sv-track')).toHaveCount(4);
  await expect(page.locator('.sv-flow .recharts-line-curve')).toHaveCount(2);
  await page.screenshot({path:info.outputPath('desktop.png'),fullPage:true});
  await page.setViewportSize({width:390,height:844});
  await expect(page.locator('.sv-mobile')).toBeVisible();
  await page.screenshot({path:info.outputPath('mobile.png')});
  await page.locator('.sv-filters').getByRole('button',{name:'Entrate'}).click();
  await expect(page.locator('.sv-movement')).toHaveCount(4);
  await page.locator('.sv-heading button').first().click();
  await page.locator('#period-from').fill('2026-11-20');
  await page.keyboard.press('Escape');
  await expect(page.locator('.sv-stat.m1 strong')).toHaveText('€460,00');
  await expect(page.getByText('15–19 nov 2026', {exact:true})).toHaveCount(3);
  await expect(page.getByText('Rispetto allo scorso mese')).toHaveCount(0);
  await expect(page.locator('.sv-savings-rate small')).toHaveText('20–24 nov 2026');
  await expect(page.locator('.sv-stat.m0 small')).toContainText('19 nov 2026');
  await expect(page.locator('.sv-stat.m1 small b')).toHaveCSS('color', red);
  await expect(page.locator('.sv-stat.m2 small b')).toHaveCSS('color', green);
});

test('Laguna keeps the category list scrollable without a visible scrollbar', async ({page}, info) => {
  await fixtures(page);
  const rows = Array.from({ length: 18 }, (_, i) => {
    const category = { ...categories[0], id: 'cat-' + i, name: 'Categoria ' + (i + 1) };
    return { ...transactions[0], id: 'tx-' + i, category, category_id: category.id, amount: 100 - i };
  });
  await page.route('https://*.supabase.co/rest/v1/personal_transactions?*', route => route.fulfill({
    json: rows, headers: { 'content-range': '0-17/18', 'access-control-expose-headers': 'content-range' },
  }));
  await page.goto('/');
  const list = page.getByRole('list', { name: 'Spese per categoria' });
  await expect(list.getByRole('button')).toHaveCount(rows.length);
  await list.hover();
  await expect(list).toHaveCSS('scrollbar-width', 'none');
  await page.mouse.wheel(0, 140);
  await expect.poll(() => list.evaluate(el => el.scrollTop)).toBeGreaterThan(0);
  await list.press('End');
  await expect(list.getByRole('button').last()).toBeInViewport({ratio: 0.95});
  await list.getByRole('button').last().click();
  await expect(page.locator('.sv-ring')).toContainText('Categoria 18');
  await page.locator('.sv-cats').screenshot({path: info.outputPath('categorie.png')});
});

test('Laguna keeps module back buttons aligned and returns to their parent on mobile', async ({page}) => {
  await fixtures(page);
  await page.route('https://*.supabase.co/rest/v1/profiles?*', route => route.fulfill({ json: {
    id: 'profile', user_id: userId, language: 'it', default_currency: 'EUR',
    permissions: { poker:true, fumo:true, fire:true, tcg:true, libreria:true },
  }}));
  await page.setViewportSize({width:390,height:844});
  for (const path of ['/poker/hourly-earnings','/poker/rakeback','/fumo/cbd','/fire/standard','/fire/barista','/tcg/magic','/libreria/libri','/charts/income-expense']) {
    await page.goto(path);
    const parent = path.slice(0, path.lastIndexOf('/'));
    const back = page.locator('main a[href="' + parent + '"]');
    await expect(back).toBeVisible();
    expect(await back.boundingBox()).toMatchObject({width:44,height:44});
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth - innerWidth), {message: path}).toBe(0);
    await back.click();
    await expect(page).toHaveURL(parent);
  }
});

test('budget labels, category forms and family icons use the requested presentation', async ({ page }) => {
  await fixtures(page);
  await page.goto('/budget');
  await expect(page.getByText('Spesa saltuaria', { exact: true })).toHaveCount(1);
  await expect(page.getByText(/Mediana mensile \(ultimi 730 giorni\)|Media mensile su 12 mesi|Spese regolari:/)).toHaveCount(0);
  await page.goto('/categories');
  await expect(page).toHaveURL(/\/settings#categories$/);
  await expect(page.getByRole('dialog',{name:'Gestisci Categorie'})).toBeVisible();
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Nuova Categoria' }).click();
  await expect(page.getByRole('dialog', { name: 'Nuova Categoria' })).toBeVisible();
  await expect(page.getByText(/Per le spese saltuarie, il budget/)).toHaveCount(0);
  await page.goto('/couple-budget');
  await expect(page.getByText('🍔', { exact: true })).toBeVisible();
  await expect(page.getByText('✈️', { exact: true })).toBeVisible();
  await expect(page.getByText('Vacanze insieme', { exact: true })).toBeVisible();
  await expect(page.getByText('Spesa media mensile reale', { exact: true })).toBeVisible();
  await expect(page.getByText(/€25,00\s*\/\s*€300,00/)).toHaveCount(2);
  await page.goto('/');
  await expect(page.getByText('Budget mensili', { exact: true })).toBeVisible();
  await expect(page.getByText(/Spese saltuarie:|Media mensile su 12 mesi/)).toHaveCount(0);
});

test('personal budgets and the dashboard use the arithmetic monthly mean including zero months', async ({ page }) => {
  await fixtures(page);
  const history = ['2026-08-01', '2026-09-01', '2026-10-01'].map((date, index) => ({ ...transactions[0], id: `history-${index}`, date, amount: index === 2 ? 1000 : 100 }));
  await page.route('https://*.supabase.co/rest/v1/categories?*', route => route.fulfill({ json: [categories[0]] }));
  await page.route('https://*.supabase.co/rest/v1/budgets?*', route => route.fulfill({ json: [{ ...budgets[0], amount: 400 }] }));
  await page.route('https://*.supabase.co/rest/v1/personal_transactions?*', route => route.fulfill({ json: history,
    headers: { 'content-range': '0-2/3', 'access-control-expose-headers': 'content-range' } }));
  await page.route('**/api/spending-forecast', route => route.fulfill({ json: { ...forecast, budgetSpending: budgetSpending(history as unknown as Transaction[], [{ ...budgets[0], amount: 400 }] as unknown as Budget[], categories as unknown as Category[], '2026-11-01') } }));
  await page.goto('/budget');
  await expect(page.getByText(/€300,00\s*\/\s*€400,00/)).toBeVisible();
  await expect(page.getByText('Spesa media mensile reale', { exact: true })).toBeVisible();
  await page.goto('/');
  const row = page.getByRole('listitem').filter({ hasText: 'Cibo' });
  await expect(row.getByText('€300,00', { exact: false })).toBeVisible();
  await expect(row.getByText('75%')).toBeVisible();
});

test('same-browser sessions remain distinct and disconnect targets the other identifier', async ({ page }) => {
  const disconnected = await fixtures(page);
  await page.goto('/settings');
  await expect(page.getByText('Attuale', { exact: true })).toHaveCount(1);
  const button = page.getByRole('button', { name: 'Disconnetti questo dispositivo' });
  await expect(button).toHaveCount(1);
  await button.click();
  await expect(button).toHaveCount(0);
  expect(disconnected).toEqual([otherId]);
  await expect(page.getByText('Attuale', { exact: true })).toBeVisible();
});

for (const language of ['it', 'en']) test(`category forecast remains usable on mobile/desktop in ${language}`, async ({ page }, info) => {
  await fixtures(page, language);
  await page.goto('/insights');
  const title = language === 'it' ? 'Previsione per categoria' : 'Forecast by category';
  const table = page.getByRole('table', { name: title });
  await expect(table).toBeVisible({ timeout: 15_000 });
  await expect(table.getByRole('row')).toHaveCount(5);
  await expect(table.getByRole('columnheader')).toHaveCount(5);
  await expect(table.getByRole('columnheader', { name: language === 'it' ? 'Previsto' : 'Projected', exact: true })).toBeVisible();
  await expect(table.getByRole('columnheader', { name: language === 'it' ? 'Fine mese' : 'Month end' })).toHaveCount(0);
  await expect(table.getByText('-50,00€')).toHaveClass(/text-success/);
  const toggle = page.getByRole('button', { name: title });
  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  await expect(table).not.toBeVisible();
  await page.goto('/budget');
  await page.goto('/insights');
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  await page.reload();
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  await toggle.focus();
  await page.keyboard.press('Enter');
  await expect(toggle).toHaveAttribute('aria-expanded', 'true');
  await expect(table).toBeVisible();
  await page.reload();
  await expect(toggle).toHaveAttribute('aria-expanded', 'true');
  await expect(table).toBeVisible();
  for (const width of [320, 768, 1440]) {
    await page.setViewportSize({ width, height: 1000 });
    for (const dark of [false, true]) {
      await page.evaluate(dark => { document.documentElement.classList.toggle('dark', dark); document.documentElement.classList.toggle('light', !dark); }, dark);
      // The existing sidebar animates its padding when crossing the desktop breakpoint.
      await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
      await table.scrollIntoViewIfNeeded();
      await page.screenshot({ path: info.outputPath(`forecast-${width}-${dark ? 'dark' : 'light'}.png`), fullPage: true });
    }
  }
});

test('shared category selector still works in transaction filters and the other modal forms', async ({ page }) => {
  await fixtures(page);
  await page.goto('/transactions');
  await page.getByRole('combobox', { name: 'Tutte le categorie', exact: true }).click();
  await page.getByPlaceholder('Cerca categoria...').fill('Dentista');
  await page.getByRole('option', { name: /Dentista/ }).click();
  await expect(page.getByRole('combobox', { name: /Dentista/ })).toBeVisible();
  for (const form of [
    { path: '/transactions', button: 'Nuova', title: 'Nuova Transazione', placeholder: 'Seleziona' },
    { path: '/recurring', button: 'Nuova Uscita', title: 'Nuova Uscita Ricorrente', placeholder: 'Seleziona categoria' },
  ]) {
    await page.goto(form.path);
    await page.getByRole('button', { name: form.button, exact: true }).click();
    const dialog = page.getByRole('dialog', { name: form.title });
    await dialog.getByRole('combobox', { name: form.placeholder, exact: true }).click();
    const search = dialog.getByPlaceholder('Cerca categoria...');
    await expect(search).toBeFocused();
    await search.fill('Dentista');
    await page.keyboard.press('Enter');
    await expect(dialog.getByRole('combobox', { name: /Dentista/ })).toHaveAttribute('aria-expanded', 'false');
    await expect(dialog).toBeVisible();
  }
});

for (const viewport of [{ width: 1280, height: 800 }, { width: 375, height: 812 }, { width: 650, height: 340 }]) {
  test(`new budget grows around the category list at ${viewport.width}x${viewport.height}`, async ({ page }, info) => {
    await page.setViewportSize(viewport);
    await fixtures(page);
    const extra = Array.from({ length: 30 }, (_, index) => ({ ...categories[0], id: `extra-${index}`, name: `Categoria ${String(index + 1).padStart(2, '0')}` }));
    await page.route('https://*.supabase.co/rest/v1/categories?*', route => route.fulfill({ json: [...categories, ...extra] }));
    await page.goto('/budget');
    await page.getByRole('button', { name: 'Nuovo Budget', exact: true }).click();
    const dialog = page.getByRole('dialog', { name: 'Nuovo Budget' });
    await expect(dialog).toBeVisible();
    await dialog.getByPlaceholder('Importo').fill('100');
    const initialHeight = (await dialog.boundingBox())!.height;
    const trigger = dialog.getByRole('combobox');
    await trigger.click();
    const search = dialog.getByPlaceholder('Cerca categoria...');
    await expect(search).toBeFocused();
    await expect.poll(async () => (await dialog.boundingBox())!.height).toBeGreaterThan(initialHeight + 20);
    const list = dialog.getByRole('listbox');
    expect(await list.evaluate(element => element.scrollHeight > element.clientHeight)).toBe(true);
    const bounds = (await dialog.boundingBox())!;
    expect(bounds.y).toBeGreaterThanOrEqual(0);
    expect(bounds.y + bounds.height).toBeLessThanOrEqual(viewport.height + 1);
    await page.screenshot({ path: info.outputPath('expanded-budget.png'), fullPage: true });
    await search.fill('Categoria 25');
    await page.keyboard.press('Enter');
    await expect(trigger).toHaveAttribute('aria-expanded', 'false');
    await expect(trigger).toContainText('Categoria 25');
    await expect(dialog.getByPlaceholder('Importo')).toBeVisible();
    await expect(dialog.getByRole('button', { name: 'Crea', exact: true })).toBeVisible();
    await trigger.click();
    await page.keyboard.press('Escape');
    await expect(dialog).toBeVisible();
    await expect(trigger).toHaveAttribute('aria-expanded', 'false');
    await expect(trigger).toBeFocused();
  });
}

test('mobile web saves, reloads and removes a private category link', async ({ page }, info) => {
  await fixtures(page);
  await page.setViewportSize({ width: 375, height: 760 });
  let manual: string | null = null;
  let reject = true;
  await page.route('https://*.supabase.co/rest/v1/couple_category_links?*', route => route.fulfill({ json: [
    { couple_category_name: 'Cibo', personal_category_id: 'food', link_kind: 'automatic' },
    { couple_category_name: 'Vacanze insieme', personal_category_id: manual, link_kind: manual ? 'manual' : 'missing' },
  ] }));
  await page.route('https://*.supabase.co/rest/v1/category_mappings?*', async route => {
    const request = route.request();
    const params = new URL(request.url()).searchParams;
    if (request.method() === 'POST') {
      expect(request.postDataJSON()).toEqual({ user_id: userId, source: 'couple:connection', description: 'Vacanze insieme', category_id: 'food' });
      expect(params.get('on_conflict')).toBe('user_id,description,source');
      if (reject) {
        reject = false;
        return route.fulfill({ status: 400, json: { message: 'Fixture rejection' } });
      }
      manual = 'food';
    } else {
      expect(request.method()).toBe('DELETE');
      expect(params.get('source')).toBe('eq.couple:connection');
      expect(params.get('description')).toBe('eq.Vacanze insieme');
      expect(params.get('user_id')).toBe('eq.' + userId);
      manual = null;
    }
    return route.fulfill({ status: 204 });
  });
  await page.goto('/couple-budget');
  await page.getByRole('button', { name: /Accoppia categoria.*1/ }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByText('Automatica', { exact: true })).toBeVisible();
  expect(await dialog.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
  await page.screenshot({ path: info.outputPath('couple-links.png') });
  await dialog.getByLabel('Solo da accoppiare').check();
  await expect(dialog.getByRole('combobox')).toHaveCount(1);
  const option = dialog.getByRole('combobox', { name: 'Categoria personale per Vacanze insieme' });
  await option.selectOption('food');
  await expect(dialog.getByRole('alert')).toBeVisible();
  await expect(option).toHaveValue('');
  await option.selectOption('food');
  await expect(dialog.getByText('Tutte accoppiate')).toBeVisible();
  await page.reload();
  await page.getByRole('button', { name: /Accoppia categoria/ }).click();
  await expect(dialog.getByText('Manuale')).toBeVisible();
  await option.selectOption('');
  await expect(dialog.getByText('Da accoppiare (1)')).toBeVisible();
});

test('recent partner expenses show the resolved category or shared label', async ({ page }) => {
  await fixtures(page);
  await page.route('https://*.supabase.co/rest/v1/personal_transactions?*', route => route.fulfill({
    json: [
      { ...transactions[0], id: 'shared-one', amount: 16.83, shared_name: 'Spesa' },
      { ...transactions[2], id: 'shared-two', amount: 9.95, shared_name: 'Casa', shared_icon: '🏠', description: 'Coperta' },
      { ...transactions[0], id: 'shared-three', amount: 5.92, shared_name: 'Spesa' },
    ], headers: { 'content-range': '0-2/3', 'access-control-expose-headers': 'content-range' },
  }));
  await page.goto('/');
  const list = page.getByRole('heading', { name: 'Transazioni recenti' }).locator('../..');
  await expect(list.getByText('Cibo', { exact: true })).toHaveCount(2);
  await expect(list.getByText(/Casa/)).toBeVisible();
  await expect(list.getByText('🏠')).toBeVisible();
  await expect(page.getByText(/32,70/).first()).toBeVisible();
});
