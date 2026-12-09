'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Image from 'next/image';
import { AppLoader } from '@/components/ui/app-loader';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { sendPasswordResetEmail, updateProfile, type User } from 'firebase/auth';
import {
  AlertCircle, ArrowLeft, ArrowRight, Check, CheckCircle2, Eye, EyeOff, Lock, Mail, RefreshCw, ShieldCheck, User as UserIcon,
} from 'lucide-react';
import { auth, signInWithEmail, signInWithGoogle, signUpWithEmail } from '@/lib/firebase';
import { GoogleIcon } from '@/components/ui/google-icon';
import { AgentIcon } from '@/components/ui/ai-model-icons';
import { BrandLogoIcon } from '@/components/ui/brand-logo';
import { useAuthUser } from '@/hooks/use-auth-user';
import { parseInterval, safeNext, type PlanInterval } from '@/lib/auth-redirect';
import { BillingClientError, fetchBillingStatus, startCheckout, type BillingStatus } from '@/lib/billing-client';
import { synchronizeServerSession } from '@/lib/auth-session';
import { PostPaymentConnect } from '@/components/billing/post-payment-connect';
import { FREE_PLAN_SUMMARY, FREE_WORKSPACE_PATHS } from '@/lib/plans';

type Mode = 'sign-in' | 'sign-up';
const STEPS = ['Account', 'Plan', 'Pro payment', 'Connect'];

export function describeAuthError(error: unknown): string {
  const code = typeof error === 'object' && error !== null && 'code' in error && typeof error.code === 'string' ? error.code : undefined;
  switch (code) {
    case 'auth/operation-not-allowed': return 'Email/password sign-in is not enabled yet. Please continue with Google or contact support.';
    case 'auth/email-already-in-use': return 'An account already exists with this email. Please sign in instead.';
    case 'auth/wrong-password':
    case 'auth/user-not-found':
    case 'auth/invalid-credential': return 'Invalid email or password. Please try again.';
    case 'auth/invalid-email': return 'Please enter a valid email address.';
    case 'auth/weak-password': return 'Choose a stronger password.';
    case 'auth/password-does-not-meet-requirements': return 'Your password does not meet the account security requirements. Please choose a stronger password.';
    case 'auth/too-many-requests': return 'Too many attempts. Please wait a moment and try again.';
    case 'auth/network-request-failed': return 'Network error. Check your connection and try again.';
    default: return error instanceof Error && !code ? error.message : 'Something went wrong. Please try again.';
  }
}

export function Stepper({ current }: { current: number }) {
  return (
    <ol className="grid grid-cols-4 gap-2 text-[11px] font-semibold sm:flex sm:items-center" aria-label="Sign-up progress">
      {STEPS.map((label, index) => {
        const done = index < current;
        const active = index === current;
        return (
          <li key={label} className="flex min-w-0 flex-col items-center gap-1 text-center sm:flex-row sm:gap-2 sm:text-left" aria-current={active ? 'step' : undefined}>
            <span className={`h-5 w-5 shrink-0 rounded-full flex items-center justify-center text-[10px] ${done ? 'bg-[#FBBF24] text-[#2E1065]' : active ? 'bg-[#6D28D9] text-white' : 'bg-slate-100 text-slate-400'}`}>
              {done ? <Check className="w-3 h-3" /> : index + 1}
            </span>
            <span className={`min-w-0 ${active ? 'text-slate-900' : 'text-slate-400'}`}>{label}</span>
            {index < STEPS.length - 1 && <span className="hidden h-px w-4 bg-slate-200 sm:block sm:w-8" />}
          </li>
        );
      })}
    </ol>
  );
}

function Field({ icon, valid, children }: { icon: React.ReactNode; valid?: boolean; children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-3 border-b border-[#DDD6FE] focus-within:border-[#6D28D9] transition-colors py-2.5">
      <span className="text-slate-400 shrink-0">{icon}</span>
      {children}
      {valid && <CheckCircle2 className="w-4 h-4 text-[#6D28D9] shrink-0" aria-hidden="true" />}
    </div>
  );
}

const inputClass = 'flex-1 min-w-0 bg-transparent text-sm text-slate-900 placeholder-slate-400 focus:outline-none';

function ShowcasePanel() {
  return (
    <aside className="hidden lg:block relative overflow-hidden bg-gradient-to-br from-[#6D28D9] via-[#5B21B6] to-[#2E1065] p-10">
      <div className="absolute -top-24 -right-16 w-96 h-96 rounded-[56px] bg-[#2E1065]/60 rotate-12" aria-hidden="true" />
      <div className="absolute top-40 -left-24 w-[28rem] h-80 rounded-[56px] bg-[#DDD6FE]/40 -rotate-6" aria-hidden="true" />
      <div className="absolute -bottom-32 -right-24 w-[34rem] h-96 rounded-[64px] bg-[#FBBF24]/20 rotate-12" aria-hidden="true" />
      <div className="relative h-full flex flex-col justify-center gap-5">
        <div className="space-y-3 text-white">
          <h2 className="text-3xl xl:text-4xl font-extrabold tracking-tight leading-tight">Make every ad dollar<br />work harder.</h2>
          <p className="max-w-sm text-sm leading-relaxed text-[#DDD6FE]">Your AI Marketing Agent, ready for the heavy lifting.</p>
        </div>
        <div className="relative aspect-[5/3] w-full max-h-[220px]">
          <Image src="/auth_panel.png" alt="" fill priority sizes="(min-width: 1280px) 480px, 400px" className="object-contain" />
        </div>
        <div className="self-end w-full max-w-sm rounded-2xl bg-white p-4 shadow-xl space-y-3">
          <div className="flex items-center gap-2">
            <AgentIcon className="w-7 h-7" />
            <div className="flex-1"><div className="text-xs font-bold text-slate-900">AI Marketing Agent</div><div className="text-[10px] text-slate-400">Example conversation</div></div>
          </div>
          <div className="ml-4 rounded-xl rounded-tr-sm bg-[#F5F3FF] p-2.5 text-[11px] leading-relaxed text-[#2E1065]">Audit all my campaigns for the last 30 days. Find wasted spend and prioritize the fixes.</div>
          <div className="rounded-xl rounded-tl-sm bg-slate-50 p-2.5 text-[11px] leading-relaxed text-slate-600">
            <p><strong className="text-slate-900">Done.</strong> Wasted search terms flagged, budget bottlenecks identified, and your action plan is ready. No changes made.</p>
          </div>
          <p className="text-[9px] leading-relaxed text-slate-400">You Don&apos;t Need a Marketing Specialist Anymore.</p>
        </div>
      </div>
    </aside>
  );
}

const PASSWORD_RULES = [
  { label: 'At least 8 characters', test: (value: string) => value.length >= 8 },
  { label: 'At least one number (0-9) or a symbol', test: (value: string) => /[0-9]/.test(value) || /[^A-Za-z0-9]/.test(value) },
];

function AccountForm({ mode, next, onDone }: { mode: Mode; next: string; onDone: (user: User) => void }) {
  const signUp = mode === 'sign-up';
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [reveal, setReveal] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const emailValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
  const rules = PASSWORD_RULES.map((rule) => rule.test(password));
  const passwordValid = rules.every(Boolean);
  const canSubmit = emailValid && (signUp ? name.trim().length >= 2 && passwordValid && confirm === password : password.length > 0);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!canSubmit || busy) return;
    setBusy(true); setError(null); setNotice(null);
    try {
      let user: User;
      if (signUp) {
        user = await signUpWithEmail(email.trim(), password);
        await updateProfile(user, { displayName: name.trim() }).catch(() => undefined);
      } else {
        user = await signInWithEmail(email.trim(), password);
      }
      onDone(user);
    } catch (failure) {
      setError(describeAuthError(failure));
      setBusy(false);
    }
  };

  const google = async () => {
    if (busy) return;
    setBusy(true); setError(null); setNotice(null);
    try {
      const result = await signInWithGoogle();
      if (result?.user) onDone(result.user); else setBusy(false);
    } catch (failure) {
      setError(describeAuthError(failure));
      setBusy(false);
    }
  };

  const reset = async () => {
    if (!emailValid) { setError('Enter your email above, then choose "Forgot password".'); return; }
    try {
      await sendPasswordResetEmail(auth, email.trim());
    } catch { /* The same message is shown either way so accounts cannot be enumerated. */ }
    setError(null);
    setNotice('If an account exists for that email, a reset link is on its way.');
  };

  return (
    <form onSubmit={submit} className="space-y-3" noValidate>
      {error && <p role="alert" className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800"><AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />{error}</p>}
      {notice && <p role="status" className="rounded-xl border border-[#FDE68A] bg-[#FFFBEB] p-3 text-xs text-[#92400E]">{notice}</p>}
      {signUp && (
        <Field icon={<UserIcon className="w-4 h-4" />} valid={name.trim().length >= 2}>
          <input className={inputClass} placeholder="Full name" autoComplete="name" value={name} onChange={(event) => setName(event.target.value)} aria-label="Full name" maxLength={80} />
        </Field>
      )}
      <Field icon={<Mail className="w-4 h-4" />} valid={emailValid}>
        <input className={inputClass} type="email" placeholder="you@company.com" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} aria-label="Email" maxLength={254} />
      </Field>
      <Field icon={<Lock className="w-4 h-4" />}>
        <input className={inputClass} type={reveal ? 'text' : 'password'} placeholder="Password" autoComplete={signUp ? 'new-password' : 'current-password'} value={password} onChange={(event) => setPassword(event.target.value)} aria-label="Password" maxLength={128} />
        <button type="button" onClick={() => setReveal(!reveal)} className="text-slate-400 hover:text-slate-700" aria-label={reveal ? 'Hide password' : 'Show password'}>
          {reveal ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
        </button>
      </Field>
      {signUp && (
        <>
          <ul className="space-y-1 pl-7 text-[11px]">
            {PASSWORD_RULES.map((rule, index) => (
              <li key={rule.label} className={`flex items-center gap-2 ${rules[index] ? 'text-[#5B21B6]' : 'text-slate-400'}`}>
                <Check className="w-3 h-3" /> {rule.label}
              </li>
            ))}
          </ul>
          <Field icon={<Lock className="w-4 h-4" />} valid={confirm.length > 0 && confirm === password}>
            <input className={inputClass} type={reveal ? 'text' : 'password'} placeholder="Re-type password" autoComplete="new-password" value={confirm} onChange={(event) => setConfirm(event.target.value)} aria-label="Re-type password" maxLength={128} />
          </Field>
        </>
      )}
      {!signUp && (
        <div className="text-right">
          <button type="button" onClick={reset} className="text-xs font-semibold text-[#6D28D9] hover:underline">Forgot password?</button>
        </div>
      )}
      <div className="grid grid-cols-[1fr_auto] items-center gap-3 pt-3 sm:flex sm:gap-4">
        <button type="submit" disabled={!canSubmit || busy} className="col-span-2 inline-flex min-h-12 w-full items-center justify-between gap-4 rounded-xl bg-[#6D28D9] px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#5B21B6] disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto sm:min-w-[11rem]">
          <span>{signUp ? 'Create account' : 'Sign in'}</span>
          {busy ? <AppLoader className="h-4 w-4" /> : <ArrowRight className="w-4 h-4" />}
        </button>
        <span className="justify-self-end text-xs text-slate-400">Or</span>
        <button type="button" onClick={google} disabled={busy} aria-label="Continue with Google" className="h-12 w-12 rounded-xl border border-slate-200 hover:bg-slate-50 disabled:opacity-50 flex items-center justify-center transition-colors">
          <GoogleIcon className="w-5 h-5" />
        </button>
      </div>
      <p className="pt-2 text-[11px] text-slate-400">
        {signUp ? 'Already a member? ' : 'New to AdOptimize? '}
        <Link href={`${signUp ? '/sign-in' : '/sign-up'}${next !== '/dashboard' ? `?next=${encodeURIComponent(next)}` : ''}`} className="font-semibold text-[#6D28D9] hover:underline">
          {signUp ? 'Sign in' : 'Create an account'}
        </Link>
        {' '}· By continuing you agree to our <Link href="/terms-of-service" className="underline">Terms</Link> and <Link href="/privacy-policy" className="underline">Privacy Policy</Link>.
      </p>
    </form>
  );
}

const PRO_FEATURES = ['AI Marketing Agent and campaign management', 'Dashboard, campaigns and reports', 'Audits without the Free monthly quota', 'Budget Optimizer'];

function PlanStep({ user, status, initial, next }: { user: User; status: BillingStatus; initial: PlanInterval; next: string }) {
  const router = useRouter();
  const [interval, setInterval] = useState<PlanInterval>(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const checkout = async () => {
    if (busy) return;
    setBusy(true); setError(null);
    try {
      await startCheckout(user, interval, true);
    } catch (failure) {
      if (failure instanceof BillingClientError && failure.status === 409) { router.replace('/billing'); return; }
      setError(failure instanceof Error ? failure.message : 'Unable to open checkout.');
      setBusy(false);
    }
  };

  const continueFree = async () => {
    if (busy) return;
    setBusy(true); setError(null);
    try {
      await synchronizeServerSession(user);
      const destination = FREE_WORKSPACE_PATHS.includes(next) ? next : '/audit';
      window.location.assign(`/welcome?next=${encodeURIComponent(destination)}`);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Unable to open your free audit workspace.');
    } finally { setBusy(false); }
  };

  return (
    <div className="space-y-4">
      {status.environment === 'sandbox' && <p className="rounded-xl bg-amber-50 border border-amber-200 p-3 text-xs text-amber-900">Sandbox mode: checkout uses test payments only.</p>}
      {error && <p role="alert" className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800"><AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />{error}</p>}
      <div className="rounded-xl border border-[#DDD6FE] bg-[#F5F3FF] p-4">
        <h2 className="text-sm font-bold text-[#2E1065]">Free — AI Ads Audit</h2>
        <p className="mt-2 text-xs leading-5 text-slate-600">{FREE_PLAN_SUMMARY}</p>
        <button type="button" disabled={busy} onClick={() => { void continueFree(); }} className="mt-3 w-full rounded-xl border border-[#6D28D9] px-4 py-3 text-sm font-semibold text-[#6D28D9] disabled:opacity-60">
          Continue with Free
        </button>
      </div>
      <div role="radiogroup" aria-label="Billing interval" className="grid grid-cols-2 gap-3">
        {([['monthly', '$29', 'per month', null], ['yearly', '$99', 'per year', 'Save 72%']] as const).map(([value, price, unit, badge]) => (
          <button key={value} type="button" role="radio" aria-checked={interval === value} onClick={() => setInterval(value)}
            className={`relative rounded-xl border p-4 text-left transition-all ${interval === value ? 'border-[#6D28D9] ring-2 ring-[#6D28D9]/20 bg-[#F5F3FF]' : 'border-slate-200 hover:border-[#DDD6FE]'}`}>
            {badge && <span className="absolute -top-2 right-3 rounded-full bg-[#FBBF24] px-2 py-0.5 text-[10px] font-bold text-[#2E1065]">{badge}</span>}
            <div className="text-xs font-semibold capitalize text-slate-500">{value}</div>
            <div className="mt-1 text-2xl font-bold text-slate-900">{price}</div>
            <div className="text-[11px] text-slate-500">{unit}</div>
          </button>
        ))}
      </div>
      <ul className="space-y-1.5 text-xs text-slate-600">
        {PRO_FEATURES.map((feature) => <li key={feature} className="flex items-start gap-2"><Check className="w-3.5 h-3.5 mt-0.5 text-[#6D28D9] shrink-0" />{feature}</li>)}
      </ul>
      <button type="button" onClick={checkout} disabled={busy} className="w-full rounded-xl bg-[#6D28D9] hover:bg-[#5B21B6] disabled:opacity-60 text-white text-sm font-semibold px-6 py-3 flex items-center justify-center gap-2 transition-colors">
        {busy ? <><AppLoader className="h-4 w-4" /> Opening secure checkout...</> : <>Continue to secure checkout <ArrowRight className="w-4 h-4" /></>}
      </button>
      <p className="flex items-center gap-1.5 text-[11px] text-slate-400"><ShieldCheck className="w-3.5 h-3.5" /> Payments are handled by Polar. Taxes are calculated at checkout. Cancel anytime.</p>
    </div>
  );
}

export function AuthFlow({ mode }: { mode: Mode }) {
  const router = useRouter();
  const params = useSearchParams();
  const next = safeNext(params.get('next'), '/audit');
  const plan = parseInterval(params.get('plan'));
  const { user, ready } = useAuthUser();
  const [loaded, setLoaded] = useState<{ uid: string; status?: BillingStatus; error?: string } | null>(null);
  const [attempt, setAttempt] = useState(0);
  const signUp = mode === 'sign-up';

  // The step is derived from server-side truth, so a returning user resumes exactly where they left off.
  useEffect(() => {
    if (!ready || !user || !signUp) return;
    let active = true;
    fetchBillingStatus(user).then(
      (status) => { if (active) setLoaded({ uid: user.uid, status }); },
      (failure) => { if (active) setLoaded({ uid: user.uid, error: failure instanceof Error ? failure.message : 'Unable to load your plan.' }); },
    );
    return () => { active = false; };
  }, [ready, user, signUp, attempt]);

  useEffect(() => {
    if (!ready || !user || signUp) return;
    let active = true;
    synchronizeServerSession(user).then(
      () => { if (active) router.replace(next); },
      (failure) => { if (active) setLoaded({ uid: user.uid, error: failure instanceof Error ? failure.message : 'Unable to synchronize your secure session.' }); },
    );
    return () => { active = false; };
  }, [ready, user, signUp, next, router, attempt]);

  const current = user && loaded?.uid === user.uid ? loaded : null;
  const status = current?.status ?? null;
  const statusError = current?.error ?? null;
  const retry = () => { setLoaded(null); setAttempt((value) => value + 1); };
  const accountSwitchHref = `${signUp ? '/sign-in' : '/sign-up'}?next=${encodeURIComponent(next)}${plan ? `&plan=${plan}` : ''}`;

  const step = useMemo(() => {
    if (!user) return 0;
    if (status?.hasAccess) return 3;
    return 1;
  }, [user, status]);

  const heading = signUp
    ? step === 0 ? 'Create your AdOptimize account' : step === 1 ? 'Choose your plan' : 'Bring your campaigns to life'
    : 'Sign in to AdOptimize';
  const subtitle = signUp
    ? step === 0 ? 'Start with five free Google Ads audits per month. No card required. Unlock campaign management with Pro.' : step === 1 ? 'Start with five free audits per month, or put the full agent to work with Pro.' : 'Pro is active. Connect Google Ads to get started.'
    : 'Welcome back. Pick up where your agent left off.';

  return (
    <main className="min-h-screen bg-[#F5F3FF] p-0 font-sans sm:flex sm:items-center sm:justify-center sm:p-8">
      <div className="grid min-h-screen w-full max-w-6xl overflow-hidden bg-white sm:min-h-[640px] sm:rounded-2xl sm:shadow-2xl lg:grid-cols-[1.05fr_1fr]">
        <section className="flex min-w-0 flex-col px-5 py-6 sm:p-12">
          <div className="flex items-center justify-between gap-3">
            <Link href="/" aria-label="Back to home" className="w-9 h-9 rounded-full border border-slate-200 flex items-center justify-center text-slate-600 hover:bg-slate-50"><ArrowLeft className="w-4 h-4" /></Link>
            <div className="flex items-center gap-2 text-xs text-slate-500">
              <BrandLogoIcon size={20} className="w-5 h-5 rounded-md" />
              <span className="hidden min-[360px]:inline">{signUp ? 'Already member?' : 'New here?'}</span>
              <Link href={accountSwitchHref} className="font-semibold text-[#6D28D9] rounded-md bg-[#F5F3FF] px-2 py-1">{signUp ? 'Sign in' : 'Sign up'}</Link>
            </div>
          </div>
          <nav aria-label="Account help" className="mt-4 flex gap-4 text-xs text-slate-500">
            <Link href="/pricing" className="font-semibold text-[#6D28D9] hover:underline">Pricing</Link>
            <Link href="/contact" className="font-semibold text-[#6D28D9] hover:underline">Contact support</Link>
          </nav>

          <div className="mt-8 flex max-w-md w-full flex-1 flex-col space-y-6 sm:mt-14">
            {signUp && <Stepper current={step} />}
            <div>
              <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-slate-900">{heading}</h1>
              <p className="mt-1.5 text-xs sm:text-sm text-slate-400">{subtitle}</p>
            </div>

            {!ready ? <p role="status" className="text-sm text-slate-500 flex items-center gap-2"><AppLoader className="h-4 w-4" /> Loading...</p>
              : !user ? <AccountForm mode={mode} next={next} onDone={() => {}} />
              : !signUp ? statusError ? <div role="alert" className="space-y-3 text-sm text-rose-700"><p>{statusError}</p><button type="button" onClick={retry} className="font-semibold underline">Retry sign-in</button></div> : <p role="status" className="text-sm text-slate-500">Synchronizing secure sign-in...</p>
              : statusError ? (
                <div className="space-y-3">
                  <p role="alert" className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800"><AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />{statusError}</p>
                  <div className="flex flex-col gap-3 sm:flex-row">
                    <button onClick={retry} className="rounded-xl bg-[#6D28D9] text-white text-xs font-semibold px-5 py-2.5">Try again</button>
                    <Link href="/contact" className="rounded-xl border border-slate-200 text-center text-slate-700 text-xs font-semibold px-5 py-2.5">Contact support</Link>
                  </div>
                </div>
              )
              : !status ? <p role="status" className="text-sm text-slate-500 flex items-center gap-2"><AppLoader className="h-4 w-4" /> Checking your plan...</p>
              : step === 3 ? <PostPaymentConnect next={next} />
              : <PlanStep user={user} status={status} initial={plan} next={next} />}
          </div>
        </section>
        <ShowcasePanel />
      </div>
    </main>
  );
}
