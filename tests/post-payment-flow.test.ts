import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthFlow, describeAuthError } from '@/components/auth/auth-flow';
import { CheckoutSuccess } from '@/components/billing/checkout-success';
import type { User } from 'firebase/auth';
import type { BillingStatus } from '@/lib/billing-client';
import WelcomePage from '@/app/welcome/page';

const mocks = vi.hoisted(() => ({
  status: null as BillingStatus | null,
  effects: [] as Array<() => (() => void) | undefined>,
  fetch: vi.fn(),
  sync: vi.fn(),
  checkout: vi.fn(),
  setState: vi.fn(),
  nullCalls: 0,
  user: { uid: 'user-a' } as { uid: string } | null,
  formValues: [] as string[],
  replace: vi.fn(),
  navigate: vi.fn(),
  next: '/dashboard',
  interval: 'monthly' as 'monthly' | 'yearly',
  selection: undefined as { uid: string; plan: 'free' } | undefined,
}));
vi.mock('react', async (importOriginal) => ({
  ...await importOriginal<typeof import('react')>(),
  useState: (initial: unknown) => [
    initial === '' && mocks.formValues.length > 0 ? mocks.formValues.shift()
      : initial === null && mocks.nullCalls++ === 0 ? { uid: 'user-a', status: mocks.status }
      : initial === undefined ? mocks.selection : initial,
    mocks.setState,
  ],
  useEffect: (effect: () => (() => void) | undefined) => { mocks.effects.push(effect); },
  useMemo: <T,>(factory: () => T) => factory(),
}));
vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: mocks.replace }),
  useSearchParams: () => new URLSearchParams({ next: mocks.next, plan: mocks.interval }),
}));
vi.mock('@/hooks/use-auth-user', () => ({ useAuthUser: () => ({ user: mocks.user, ready: true }) }));
vi.mock('@/lib/firebase', () => ({ auth: {}, signInWithEmail: vi.fn(), signInWithGoogle: vi.fn(), signUpWithEmail: vi.fn() }));
vi.mock('firebase/auth', () => ({ sendPasswordResetEmail: vi.fn(), updateProfile: vi.fn() }));
vi.mock('@/lib/auth-session', () => ({ synchronizeServerSession: mocks.sync }));
vi.mock('@/lib/billing-client', () => ({ fetchBillingStatus: mocks.fetch, startCheckout: mocks.checkout, BillingClientError: class extends Error {} }));
vi.mock('@/components/billing/post-payment-connect', () => ({
  PostPaymentConnect: ({ next, hasProAccess }: { next?: string; hasProAccess?: boolean }) =>
    React.createElement('div', { 'data-next': next, 'data-pro-access': hasProAccess }, 'Google Ads connection'),
}));
vi.mock('next/link', () => ({
  default: ({ children, ...props }: React.ComponentProps<'a'>) => React.createElement('a', props, children),
}));

beforeEach(() => {
  mocks.status = {
    environment: 'sandbox', status: 'active', hasAccess: true, hasCustomer: true,
    interval: 'monthly', periodEnd: '2027-01-01T00:00:00Z', cancelAtPeriodEnd: false,
  };
  mocks.effects = [];
  mocks.nullCalls = 0;
  mocks.user = { uid: 'user-a' };
  mocks.formValues = [];
  mocks.replace.mockReset();
  mocks.navigate.mockReset();
  vi.stubGlobal('window', { location: { href: 'https://app.example.test/', assign: mocks.navigate } });
  mocks.next = '/dashboard';
  mocks.interval = 'monthly';
  mocks.selection = undefined;
  mocks.fetch.mockReset().mockImplementation(async () => mocks.status);
  mocks.sync.mockReset().mockResolvedValue(undefined);
  mocks.checkout.mockReset().mockResolvedValue(undefined);
  mocks.setState.mockReset();
});
afterEach(() => vi.unstubAllGlobals());

type ClickableElement = React.ReactElement<{ children?: React.ReactNode; onClick?: () => void }>;
function findElement(node: React.ReactNode, predicate: (element: ClickableElement) => boolean): ClickableElement | undefined {
  if (Array.isArray(node)) {
    for (const child of node) {
      const found = findElement(child, predicate);
      if (found) return found;
    }
    return undefined;
  }
  if (!React.isValidElement<{ children?: React.ReactNode; onClick?: () => void }>(node)) return undefined;
  return predicate(node) ? node : findElement(node.props.children, predicate);
}

function clickPlan(label: string) {
  const plan = findElement(AuthFlow({ mode: 'sign-up' }), (element) => typeof element.type === 'function' && element.type.name === 'PlanStep');
  if (!plan || typeof plan.type !== 'function') throw new Error('Missing plan step');
  const tree = Reflect.apply(plan.type, null, [plan.props]);
  const button = findElement(tree, (element) => element.type === 'button' && [element.props.children].flat().includes(label));
  if (!button?.props.onClick) throw new Error('Missing plan action');
  button.props.onClick();
}

describe('three-step onboarding', () => {
  it.each([['/chat', '/chat'], ['/settings', '/settings'], ['https://example.invalid', '/audit']])('continues through Connect before opening %s', async (next, destination) => {
    mocks.status = { ...mocks.status!, hasAccess: false, status: 'none' };
    mocks.next = next;
    clickPlan('Continue with Free');
    expect(mocks.sync).toHaveBeenCalledOnce();
    expect(mocks.checkout).not.toHaveBeenCalled();
    expect(mocks.navigate).not.toHaveBeenCalled();
    const selection = { uid: 'user-a', plan: 'free' } as const;
    await vi.waitFor(() => expect(mocks.setState).toHaveBeenCalledWith(selection));
    mocks.selection = selection;
    mocks.nullCalls = 0;
    const html = renderToStaticMarkup(React.createElement(AuthFlow, { mode: 'sign-up' }));
    expect(html).toMatch(/aria-current="step"[^>]*>.*?Connect<\/span>/);
    expect(html).toContain(`data-next="${destination}"`);
    expect(html).not.toContain('Pro payment');
  });

  it.each(['monthly', 'yearly'] as const)('opens %s Pro checkout before Connect', async (interval) => {
    mocks.status = { ...mocks.status!, hasAccess: false, status: 'none' };
    mocks.interval = interval;
    clickPlan('Continue with Pro');
    await vi.waitFor(() => expect(mocks.checkout).toHaveBeenCalledWith(mocks.user, interval, true));
    expect(mocks.sync).toHaveBeenCalledOnce();
    expect(mocks.sync.mock.invocationCallOrder[0]).toBeLessThan(mocks.checkout.mock.invocationCallOrder[0]);
    expect(mocks.setState).not.toHaveBeenCalledWith({ uid: 'user-a', plan: interval });
    expect(mocks.navigate).not.toHaveBeenCalled();
  });

  it('shows checkout errors and stays on the plan step', async () => {
    mocks.status = { ...mocks.status!, hasAccess: false, status: 'none' };
    mocks.checkout.mockRejectedValueOnce(new Error('Checkout unavailable'));
    clickPlan('Continue with Pro');
    await vi.waitFor(() => expect(mocks.setState).toHaveBeenCalledWith('Checkout unavailable'));
    expect(mocks.setState).toHaveBeenCalledWith(false);
    expect(mocks.setState).not.toHaveBeenCalledWith({ uid: 'user-a', plan: 'monthly' });
    expect(mocks.navigate).not.toHaveBeenCalled();
  });

  it('does not open checkout if session synchronization fails', async () => {
    mocks.status = { ...mocks.status!, hasAccess: false, status: 'none' };
    mocks.sync.mockRejectedValueOnce(new Error('Session unavailable'));
    clickPlan('Continue with Pro');
    await vi.waitFor(() => expect(mocks.setState).toHaveBeenCalledWith('Session unavailable'));
    expect(mocks.checkout).not.toHaveBeenCalled();
  });

  it('shows an error instead of entering the audit when session synchronization fails', async () => {
    mocks.status = { ...mocks.status!, hasAccess: false, status: 'none' };
    mocks.sync.mockRejectedValueOnce(new Error('Session unavailable'));
    clickPlan('Continue with Free');
    await vi.waitFor(() => expect(mocks.setState).toHaveBeenCalledWith('Session unavailable'));
    expect(mocks.navigate).not.toHaveBeenCalled();
  });

  it('offers the requested workspace on the welcome page and rejects external destinations', async () => {
    const page = await WelcomePage({ searchParams: Promise.resolve({ next: '/chat' }) });
    expect(renderToStaticMarkup(page)).toContain('href="/chat"');
    const invalid = await WelcomePage({ searchParams: Promise.resolve({ next: 'https://example.invalid' }) });
    expect(renderToStaticMarkup(invalid)).toContain('href="/audit"');
  });
});

describe('onboarding checkout redirect', () => {
  const user: User = {
    uid: 'user-a', providerId: 'password', displayName: null, email: null,
    phoneNumber: null, photoURL: null, emailVerified: false, isAnonymous: false,
    metadata: {}, providerData: [], refreshToken: '', tenantId: null,
    delete: vi.fn(), getIdToken: vi.fn().mockResolvedValue('test-token'),
    getIdTokenResult: vi.fn(), reload: vi.fn(), toJSON: vi.fn(),
  };

  it.each(['monthly', 'yearly'] as const)('requests a server-created %s checkout and opens it', async (interval) => {
    const { startCheckout } = await vi.importActual<typeof import('@/lib/billing-client')>('@/lib/billing-client');
    const fetch = vi.fn().mockResolvedValue(new Response(JSON.stringify({ url: 'https://sandbox.polar.sh/checkout/example' }), { status: 200 }));
    vi.stubGlobal('fetch', fetch);

    await startCheckout(user, interval, true);

    expect(fetch).toHaveBeenCalledWith('/api/billing/checkout', expect.objectContaining({
      method: 'POST',
      body: JSON.stringify({ interval, onboarding: true }),
      headers: expect.objectContaining({ Authorization: 'Bearer test-token' }),
    }));
    expect(mocks.navigate).toHaveBeenCalledWith('https://sandbox.polar.sh/checkout/example');
  });

  it('does not redirect when checkout creation fails', async () => {
    const { startCheckout } = await vi.importActual<typeof import('@/lib/billing-client')>('@/lib/billing-client');
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify({ error: 'Checkout unavailable' }), { status: 503 })));

    await expect(startCheckout(user, 'monthly', true)).rejects.toThrow('Checkout unavailable');
    expect(mocks.navigate).not.toHaveBeenCalled();
  });
});

describe('paid signup connection step', () => {
  it('explains disabled email authentication instead of hiding the Firebase configuration error', () => {
    expect(describeAuthError({ code: 'auth/operation-not-allowed' })).toContain('Email/password sign-in is not enabled');
    expect(describeAuthError({ code: 'auth/operation-not-allowed' })).toContain('Google');
  });

  it('explains a stricter Firebase password policy without exposing the raw provider message', () => {
    expect(describeAuthError({ code: 'auth/password-does-not-meet-requirements', message: 'raw provider details' })).toContain('security requirements');
    expect(describeAuthError({ code: 'auth/password-does-not-meet-requirements', message: 'raw provider details' })).not.toContain('raw provider details');
  });

  it.each(['campaign1', 'CAMPAIGN1', '12345678'])('allows signup without mixed-case letters: %s', (password) => {
    mocks.user = null;
    mocks.formValues = ['Test User', 'test@example.com', password, password];
    const html = renderToStaticMarkup(React.createElement(AuthFlow, { mode: 'sign-up' }));
    expect(html).not.toMatch(/<button[^>]*type="submit"[^>]*\sdisabled=""/);
    expect(html).not.toContain('Lowercase (a-z) and uppercase (A-Z)');
  });

  it.each([
    ['short1', 'short1'],
    ['campaign', 'campaign'],
    ['campaign1', 'different1'],
  ])('keeps length, number/symbol and confirmation checks: %s', (password, confirm) => {
    mocks.user = null;
    mocks.formValues = ['Test User', 'test@example.com', password, confirm];
    const html = renderToStaticMarkup(React.createElement(AuthFlow, { mode: 'sign-up' }));
    expect(html).toMatch(/<button[^>]*type="submit"[^>]*\sdisabled=""/);
  });

  it('resumes Google Ads connection for a webhook-confirmed Pro user', () => {
    const html = renderToStaticMarkup(React.createElement(AuthFlow, { mode: 'sign-up' }));
    expect(html).toContain('Google Ads connection');
    expect(html).toContain('Bring your campaigns to life');
  });

  it('asks unpaid users to choose a plan before connection', () => {
    mocks.status = { ...mocks.status!, hasAccess: false, status: 'none' };
    const html = renderToStaticMarkup(React.createElement(AuthFlow, { mode: 'sign-up' }));
    expect(html).not.toContain('Google Ads connection');
    expect(html).toContain('Choose your plan');
    expect(html).toContain('Continue with Free');
    expect(html).not.toContain('Your data, your rules');
  });

  it('waits for stored entitlement and secure-session synchronization after checkout', async () => {
    renderToStaticMarkup(React.createElement(CheckoutSuccess));
    const cleanup = mocks.effects[0]();
    try {
      await vi.waitFor(() => expect(mocks.setState).toHaveBeenCalledWith('active'));
      expect(mocks.fetch).toHaveBeenCalledOnce();
      expect(mocks.sync).toHaveBeenCalledOnce();
    } finally { cleanup?.(); }
  });

  it('opens the welcome page only after paid signup is confirmed and the session is synchronized', async () => {
    renderToStaticMarkup(React.createElement(CheckoutSuccess, { onboarding: true }));
    const cleanup = mocks.effects[0]();
    try {
      await vi.waitFor(() => expect(mocks.navigate).toHaveBeenCalledWith('/welcome?plan=pro'));
      expect(mocks.sync).toHaveBeenCalledOnce();
    } finally { cleanup?.(); }
    const page = await WelcomePage({ searchParams: Promise.resolve({ plan: 'pro' }) });
    expect(renderToStaticMarkup(page)).toContain('Google Ads connection');
  });

  it('does not advance to connection if secure-session synchronization fails', async () => {
    mocks.sync.mockRejectedValue(new Error('Session unavailable'));
    renderToStaticMarkup(React.createElement(CheckoutSuccess, { onboarding: true }));
    const cleanup = mocks.effects[0]();
    try {
      await vi.waitFor(() => expect(mocks.setState).toHaveBeenCalledWith('error'));
      expect(mocks.setState).not.toHaveBeenCalledWith('active');
      expect(mocks.navigate).not.toHaveBeenCalled();
    } finally { cleanup?.(); }
  });

  it('does not treat a checkout return as payment confirmation', async () => {
    vi.useFakeTimers();
    mocks.status = { ...mocks.status!, hasAccess: false, status: 'none' };
    renderToStaticMarkup(React.createElement(CheckoutSuccess, { onboarding: true }));
    const cleanup = mocks.effects[0]();
    try {
      await vi.advanceTimersByTimeAsync(3000);
      expect(mocks.fetch).toHaveBeenCalledTimes(2);
      expect(mocks.sync).not.toHaveBeenCalled();
      expect(mocks.setState).not.toHaveBeenCalledWith('active');
      expect(mocks.navigate).not.toHaveBeenCalled();
    } finally { cleanup?.(); vi.useRealTimers(); }
  });
});
