import type { Account, Currency, Dashboard, Family, Grant, Money, Notice, Row, Scope, Transaction } from './types';

type StoredUser = {
  id: string;
  email: string;
  salt: string;
  hash: string;
  language: string;
  currency: Currency;
  is_demo: boolean;
};

type AnyRow = Row<Record<string, unknown>>;
type Store = Record<string, AnyRow[]>;

const USERS_KEY = 'ww-sb-users';
const MODE_KEY = 'ww-sandbox-mode';
const dataKey = (uid: string) => `ww-sb-data:${uid}`;

let currentUser: StoredUser | null = null;
let currentSession: string | null = null;

export const isSandboxActive = () => sessionStorage.getItem(MODE_KEY) === '1';

export function activateSandbox() {
  sessionStorage.setItem(MODE_KEY, '1');
}

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeJson(key: string, value: unknown) {
  localStorage.setItem(key, JSON.stringify(value));
}

async function sha256(input: string): Promise<string> {
  const bytes = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
}

function makeUsers(): StoredUser[] {
  return readJson<StoredUser[]>(USERS_KEY, []);
}

function findUserBySession(sessionId: string | null): StoredUser | null {
  if (currentUser) return currentUser;
  if (!sessionId) return null;
  const uid = sessionStorage.getItem('ww-sb-uid');
  if (!uid) return null;
  const u = makeUsers().find((x) => x.id === uid) || null;
  currentUser = u;
  return u;
}

function getStore(uid: string): Store {
  return readJson<Store>(dataKey(uid), {});
}

function saveStore(uid: string, store: Store) {
  writeJson(dataKey(uid), store);
}

function mkMoney(amount: number | null, currency: Currency): Money {
  return {
    amount: amount === null ? null : Math.round(amount * 100) / 100,
    displayCurrency: currency,
    rateSource: 'Local preview',
    rateDate: null,
    combinedAvailable: true,
    subtotals: amount === null ? {} : { [currency]: Math.round(amount * 100) / 100 },
  };
}

function monthKey(date: Date): string {
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}`;
}

function shiftMonth(month: string, delta: number): string {
  const [y, m] = month.split('-').map(Number);
  return monthKey(new Date(Date.UTC(y, m - 1 + delta, 1)));
}

function computeTotals(txs: Row<Transaction>[], month: string, currency: Currency) {
  let income = 0;
  let expenses = 0;
  const categories: Record<string, Money> = {};
  const catSums: Record<string, number> = {};
  for (const row of txs) {
    if (!row.data.date.startsWith(month)) continue;
    const amt = Number(row.data.amount) || 0;
    if (row.data.kind === 'INCOME') income += amt;
    else {
      expenses += amt;
      const cat = row.data.category || 'Other';
      catSums[cat] = (catSums[cat] || 0) + amt;
    }
  }
  for (const [k, v] of Object.entries(catSums)) categories[k] = mkMoney(v, currency);
  const net = income - expenses;
  return {
    month,
    income: mkMoney(income, currency),
    expenses: mkMoney(expenses, currency),
    net: mkMoney(net, currency),
    balance: mkMoney(net, currency),
    categories,
  };
}

function computeDashboard(uid: string, currency: Currency, month: string, period: number): Dashboard {
  const store = getStore(uid);
  const txs = (store.transactions || []) as Row<Transaction>[];
  const budgetsRaw = (store.budgets || []).filter(row => row.data.date === month);
  const goalsRaw = store.goals || [];
  const loansRaw = store.loans || [];
  const cardsRaw = store.cards || [];
  const tradesRaw = store.trades || [];

  const selected = computeTotals(txs, month, currency);
  const previous = computeTotals(txs, shiftMonth(month, -1), currency);

  let cumulative = 0;
  const balanceSeries = [];
  for (let i = period - 1; i >= 0; i--) {
    const m = shiftMonth(month, -i);
    const t = computeTotals(txs, m, currency);
    cumulative += t.net.amount || 0;
    balanceSeries.push({ ...t, balance: mkMoney(cumulative, currency) });
  }
  selected.balance = mkMoney(cumulative, currency);

  const prevNet = previous.net.amount || 0;
  const selNet = selected.net.amount || 0;
  const netChangeRatio = prevNet !== 0 ? (selNet - prevNet) / Math.abs(prevNet) : null;

  const budgets = budgetsRaw.map((b) => {
    const name = String(b.data.name || 'Other');
    const limit = Number(b.data.amount) || 0;
    const spent = selected.categories[name]?.amount || 0;
    const ratio = limit > 0 ? spent / limit : 0;
    const threshold = (Number(b.data.threshold) || 80) / 100;
    return { id: b.id, name, spent: mkMoney(spent, currency), limit: mkMoney(limit, currency), ratio, alert: ratio >= threshold };
  });
  const budgetAlerts = budgets.filter((b) => b.alert).map((b) => ({ name: b.name, ratio: b.ratio }));

  const debts = [...loansRaw, ...cardsRaw].map((l) => {
    const principal = Number(l.data.amount) || 0;
    const rate = (Number(l.data.rate) || 8) / 1200;
    const months = Number(l.data.months) || 60;
    const payment = Number(l.data.payment) || (rate > 0 ? (principal * rate) / (1 - Math.pow(1 + rate, -months)) : principal / months);
    return {
      id: l.id,
      name: String(l.data.name || 'Debt'),
      monthlyPaymentInr: payment,
      amount: mkMoney(principal, currency),
      payment: mkMoney(payment, currency),
      date: String(l.data.date || `${month}-28`),
    };
  });
  const debtTotal = debts.reduce((s, d) => s + (d.amount.amount || 0), 0);
  const debtPayments = debts.reduce((s, d) => s + (d.payment.amount || 0), 0);
  const freeCashFlow = selNet - debtPayments;
  const debtToIncome = (selected.income.amount || 0) > 0 ? debtPayments / (selected.income.amount || 1) : null;

  const goals = goalsRaw.map((g) => {
    const amount = Number(g.data.amount) || 0;
    const saved = Number(g.data.saved) || 0;
    const extra = Number(g.data.extra) || 0;
    const remaining = Math.max(0, amount - saved);
    const progress = amount > 0 ? Math.min(1, saved / amount) : 0;
    const monthsLeft = extra > 0 && remaining > 0 ? Math.ceil(remaining / extra) : null;
    return {
      id: g.id,
      name: String(g.data.name || 'Goal'),
      saved: mkMoney(saved, currency),
      amount: mkMoney(amount, currency),
      remaining: mkMoney(remaining, currency),
      progress,
      projectedMonth: monthsLeft !== null ? shiftMonth(month, monthsLeft) : null,
    };
  });

  const holdings = tradesRaw.map((t) => {
    const value = (Number(t.data.amount) || 0) * (Number(t.data.qty) || 1);
    return {
      name: String(t.data.name || 'Holding'),
      displayedMarketValue: mkMoney(value, currency),
      displayedUnrealized: mkMoney(0, currency),
    };
  });
  const marketValue = holdings.reduce((s, h) => s + (h.displayedMarketValue.amount || 0), 0);
  const netWorth = cumulative + marketValue + goals.reduce((s, g) => s + (g.saved.amount || 0), 0) - debtTotal;

  return {
    displayCurrency: currency,
    combinedAvailable: true,
    incomeInr: computeTotals(txs.filter(row => row.data.currency === 'INR'), month, 'INR').income,
    expensesInr: computeTotals(txs.filter(row => row.data.currency === 'INR'), month, 'INR').expenses,
    transactionAmounts: Object.fromEntries(txs.map(row => [row.id, mkMoney(row.data.amount, currency)])),
    selected,
    previous,
    balanceSeries,
    netWorth: mkMoney(netWorth, currency),
    netChangeRatio,
    budgetAlerts,
    upcomingDues: debts,
    budgets,
    debts,
    goals,
    freeCashFlow: mkMoney(freeCashFlow, currency),
    debtTotal: mkMoney(debtTotal, currency),
    debtPayments: mkMoney(debtPayments, currency),
    debtToIncome,
    portfolio: {
      marketValue: mkMoney(marketValue, currency),
      costBasis: mkMoney(marketValue, currency),
      unrealized: mkMoney(0, currency),
      realized: mkMoney(0, currency),
      holdings,
    },
  } as unknown as Dashboard;
}

function makeProblem(status: number, code: string, detail: string) {
  return new Response(JSON.stringify({ status, code, detail }), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function ok(body: unknown, status = 200) {
  return new Response(status === 204 ? null : JSON.stringify(body), {
    status,
    headers: status === 204 ? undefined : { 'Content-Type': 'application/json' },
  });
}

function makeGrant(user: StoredUser): Grant {
  const sessionId = currentSession || crypto.randomUUID();
  currentSession = sessionId;
  currentUser = user;
  sessionStorage.setItem('ww-sb-uid', user.id);
  return { accessToken: `sb-${user.id}-${sessionId}`, expiresIn: 3600, sessionId };
}

export async function handleLocalSandbox(url: URL, method: string, rawBody: BodyInit | null): Promise<Response> {
  activateSandbox();
  const path = url.pathname;
  let body: Record<string, unknown> = {};
  if (typeof rawBody === 'string' && rawBody.trim()) {
    try {
      body = JSON.parse(rawBody) as Record<string, unknown>;
    } catch {
      body = {};
    }
  }

  // Auth routes
  if (path === '/api/auth/register' && method === 'POST') {
    const email = String(body.email || '').trim().toLowerCase();
    const password = String(body.password || '');
    if (!email || password.length < 12) {
      return makeProblem(400, 'INVALID_CREDENTIALS', 'Enter a valid email and a password of at least 12 characters.');
    }
    const users = makeUsers();
    if (users.some((u) => u.email === email)) {
      return makeProblem(409, 'EMAIL_EXISTS', 'An account with this email already exists in this browser.');
    }
    const salt = crypto.randomUUID();
    const hash = await sha256(`${salt}:${password}`);
    const user: StoredUser = {
      id: crypto.randomUUID(),
      email,
      salt,
      hash,
      language: 'en-IN',
      currency: 'INR',
      is_demo: Boolean(body.demo),
    };
    users.push(user);
    writeJson(USERS_KEY, users);
    return ok({ id: user.id, email: user.email }, 201);
  }

  if (path === '/api/auth/login' && method === 'POST') {
    const email = String(body.email || '').trim().toLowerCase();
    const password = String(body.password || '');
    const user = makeUsers().find((u) => u.email === email);
    if (!user) return makeProblem(401, 'INVALID_CREDENTIALS', 'No local account found for this email. Create an account first.');
    const hash = await sha256(`${user.salt}:${password}`);
    if (hash !== user.hash) return makeProblem(401, 'INVALID_CREDENTIALS', 'Incorrect password.');
    currentSession = crypto.randomUUID();
    return ok(makeGrant(user));
  }

  if (path === '/api/auth/refresh' && method === 'POST') {
    const user = findUserBySession(sessionStorage.getItem('ww-session'));
    if (!user) return makeProblem(401, 'NO_SESSION', 'Session ended.');
    currentSession = sessionStorage.getItem('ww-session');
    return ok(makeGrant(user));
  }

  if (path === '/api/auth/forgot-password' || path === '/api/auth/reset-password') {
    return makeProblem(400, 'LOCAL_PREVIEW', 'Password recovery requires the local Java backend server.');
  }

  if (path === '/api/logout' && method === 'POST') {
    currentUser = null;
    currentSession = null;
    sessionStorage.removeItem('ww-sb-uid');
    return ok(undefined, 204);
  }

  // Authenticated routes
  const user = findUserBySession(sessionStorage.getItem('ww-session'));
  if (!user) return makeProblem(401, 'UNAUTHORIZED', 'Sign in to access your local preview workspace.');

  if (path === '/api/me' && method === 'GET') {
    const account: Account = {
      email: user.email,
      language: user.language,
      currency: user.currency,
      verified: true,
      is_demo: user.is_demo,
    };
    return ok(account);
  }

  if (path === '/api/me/preferences' && method === 'PUT') {
    const users = makeUsers();
    const target = users.find((u) => u.id === user.id);
    if (target) {
      if (typeof body.language === 'string') target.language = body.language;
      if (typeof body.currency === 'string') target.currency = body.currency as Currency;
      writeJson(USERS_KEY, users);
      currentUser = target;
    }
    return ok(undefined, 204);
  }

  if (path === '/api/family') {
    const family: Family = { me: user.id, accepted: false };
    return ok(family);
  }

  if (path === '/api/v1/notifications') {
    const notice: Notice = {
      id: 'sandbox-welcome',
      subject: 'Local browser preview active',
      body: 'No backend server is connected. Accounts and records are stored locally in this browser with fictional data.',
      type: 'info',
      created_at: new Date().toISOString(),
      read_at: sessionStorage.getItem('ww-sb-read') === '1' ? new Date().toISOString() : null,
    };
    return ok([notice]);
  }
  if (path.endsWith('/read') && method === 'PATCH') {
    sessionStorage.setItem('ww-sb-read', '1');
    return ok(undefined, 204);
  }

  if (path === '/api/v1/notifications/preferences') {
    const key = 'ww-sb-notification-prefs:' + user.id;
    const defaults = { due: false, budget: false, goal: false, sendTime: '09:00', timezone: 'Asia/Kolkata' };
    if (method === 'GET') return ok(readJson(key, defaults));
    if (method === 'PUT') {
      writeJson(key, {
        due: body.due === true,
        budget: body.budget === true,
        goal: body.goal === true,
        sendTime: typeof body.sendTime === 'string' ? body.sendTime : defaults.sendTime,
        timezone: typeof body.timezone === 'string' ? body.timezone : defaults.timezone,
      });
      return ok(undefined, 204);
    }
  }

  if (path === '/api/workspace') {
    const txs = (getStore(user.id).transactions || []) as Row<Transaction>[];
    const month = url.searchParams.get('month') || monthKey(new Date());
    const history = txs.filter(({ data }) => {
      const date = data.date.slice(0, 7);
      return data.kind === 'EXPENSE' && date >= shiftMonth(month, -5) && date <= month;
    });
    const insights = [...new Set(history.map(row => row.data.currency))].map(currency => {
      const rows = history.filter(row => row.data.currency === currency);
      return {
        currency, month: shiftMonth(month, 1),
        forecast: rows.reduce((sum, row) => sum + row.data.amount, 0) / 6,
        observed: new Set(rows.map(row => row.data.date.slice(0, 7))).size,
        flags: [],
      };
    });
    return ok({ documents: [], insights });
  }

  if (path === '/api/v1/dashboard') {
    const month = url.searchParams.get('month') || monthKey(new Date());
    const period = Math.max(1, Number(url.searchParams.get('period') || 6));
    return ok(computeDashboard(user.id, user.currency, month, period));
  }

  if (path === '/api/v1/assistant/ask' && method === 'POST') {
    const month = String(body.month || monthKey(new Date()));
    const d = computeDashboard(user.id, user.currency, month, 6) as unknown as {
      selected: { income: Money; expenses: Money; balance: Money };
      netWorth: Money;
      debtTotal: Money;
    };
    const answer = `Local preview summary for ${month}: income ${d.selected.income.amount ?? 0} ${user.currency}, expenses ${d.selected.expenses.amount ?? 0} ${user.currency}, ledger balance ${d.selected.balance.amount ?? 0} ${user.currency}, net worth ${d.netWorth.amount ?? 0} ${user.currency}, and debt ${d.debtTotal.amount ?? 0} ${user.currency}.`;
    return ok({ answer, provider: 'sample-ledger', retrievalMode: 'browser', verifiedCitations: [], calculationTable: [] });
  }

  if (path === '/api/v1/transactions' && method === 'GET') {
    const store = getStore(user.id);
    let items = [...((store.transactions || []) as Row<Transaction>[])];
    const q = (url.searchParams.get('q') || '').toLowerCase();
    const cat = url.searchParams.get('category') || '';
    const kind = url.searchParams.get('kind') || '';
    const from = url.searchParams.get('from') || '';
    const to = url.searchParams.get('to') || '';
    const sort = url.searchParams.get('sort') || 'date_desc';
    if (q) items = items.filter((r) => r.data.description.toLowerCase().includes(q));
    if (cat) items = items.filter((r) => r.data.category === cat);
    if (kind) items = items.filter((r) => r.data.kind === kind);
    if (from) items = items.filter((r) => r.data.date >= from);
    if (to) items = items.filter((r) => r.data.date <= to);
    items.sort((a, b) => {
      if (sort === 'date_asc') return a.data.date.localeCompare(b.data.date);
      if (sort === 'amount_desc') return Number(b.data.amount) - Number(a.data.amount);
      if (sort === 'amount_asc') return Number(a.data.amount) - Number(b.data.amount);
      if (sort === 'description_asc') return a.data.description.localeCompare(b.data.description);
      return b.data.date.localeCompare(a.data.date);
    });
    return ok({ items, nextCursor: null });
  }

  // Generic CRUD for /api/v1/:resource[/:id[/scope]]
  const match = path.match(/^\/api\/v1\/([a-z-]+)(?:\/([^/]+))?(?:\/(scope))?$/);
  if (match) {
    const [, resource, id, isScope] = match;
    const scope: Scope = url.searchParams.get('scope') === 'family' ? 'family' : 'personal';
    const store = getStore(user.id);
    const list = store[resource] || [];

    if (method === 'GET' && !id) return ok(list);
    if (method === 'POST' && !id) {
      const now = new Date().toISOString();
      const row: AnyRow = {
        id: crypto.randomUUID(),
        ownerId: user.id,
        family: scope === 'family' ? 'local-family' : null,
        version: 1,
        createdAt: now,
        updatedAt: now,
        data: body,
      };
      store[resource] = [row, ...list];
      saveStore(user.id, store);
      return ok(row, 201);
    }
    if (id && isScope && method === 'PATCH') {
      const row = list.find((r) => r.id === id);
      if (!row) return makeProblem(404, 'NOT_FOUND', 'Record not found.');
      row.family = body.scope === 'family' ? 'local-family' : null;
      row.version += 1;
      row.updatedAt = new Date().toISOString();
      saveStore(user.id, store);
      return ok(row);
    }
    if (id && method === 'PUT') {
      const idx = list.findIndex((r) => r.id === id);
      if (idx < 0) return makeProblem(404, 'NOT_FOUND', 'Record not found.');
      list[idx] = { ...list[idx], data: body, version: list[idx].version + 1, updatedAt: new Date().toISOString() };
      store[resource] = list;
      saveStore(user.id, store);
      return ok(list[idx]);
    }
    if (id && method === 'DELETE') {
      store[resource] = list.filter((r) => r.id !== id);
      saveStore(user.id, store);
      return ok(undefined, 204);
    }
  }

  return ok([]);
}
