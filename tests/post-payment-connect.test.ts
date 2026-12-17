import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it, vi } from 'vitest';
import { PostPaymentConnect } from '@/components/billing/post-payment-connect';

const mocks = vi.hoisted(() => ({ connect: vi.fn(), replace: vi.fn(), clicks: [] as Array<() => void> }));
vi.mock('react', async (importOriginal) => {
  const actual = await importOriginal<typeof import('react')>();
  return {
    ...actual,
    default: {
      ...actual,
      createElement: (...args: Parameters<typeof React.createElement>) => {
        const [type, props] = args;
        if (type === 'button' && props && 'onClick' in props && typeof props.onClick === 'function') {
          const click = props.onClick;
          mocks.clicks.push(() => { click(); });
        }
        return actual.createElement(...args);
      },
    },
  };
});
vi.mock('@/context/adoptimize-context', () => ({
  AdOptimizeProvider: ({ children }: { children: React.ReactNode }) => children,
  useAdOptimize: () => ({
    user: { uid: 'user-a' }, authLoading: false, isInitialLoading: false,
    state: { account: { isConnected: false, clientCustomerId: 'Not Connected' } },
    handleConnectAccount: vi.fn(),
  }),
}));
vi.mock('@/hooks/use-google-ads-connection', () => ({
  useGoogleAdsConnection: () => ({ connect: mocks.connect, discoveredAccounts: [], loadingState: null, errorMessage: null }),
}));
vi.mock('next/navigation', () => ({ useRouter: () => ({ replace: mocks.replace }) }));
vi.mock('@/lib/auth-session', () => ({ synchronizeServerSession: vi.fn().mockResolvedValue(undefined) }));

it('starts linking directly from the final-step button, without another connect dialog', () => {
  renderToStaticMarkup(React.createElement(PostPaymentConnect));
  mocks.clicks[0]();
  expect(mocks.connect).toHaveBeenCalledOnce();
});

it('opens Billing with the selected interval after unpaid Pro setup', async () => {
  mocks.clicks.length = 0;
  const html = renderToStaticMarkup(React.createElement(PostPaymentConnect, { activatePlan: 'yearly', hasProAccess: false }));
  expect(html).not.toContain('Your Pro plan is ready');
  mocks.clicks[1]();
  await vi.waitFor(() => expect(mocks.replace).toHaveBeenCalledWith('/billing?plan=yearly'));
});
