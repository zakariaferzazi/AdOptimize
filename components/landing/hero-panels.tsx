'use client';

import { motion } from 'motion/react';
import { useEffect, useState, type CSSProperties, type ReactNode } from 'react';
import { BarChart3, Check, Flag, MessageSquareMore, Paperclip, Pause, Plus, SendHorizontal, SlidersHorizontal } from 'lucide-react';
import { ClaudeIcon } from '@/components/ui/ai-model-icons';
import { Counter, EASE } from './fx';

export const darkGlass: CSSProperties = {
  background: 'linear-gradient(152deg, rgba(92,62,168,0.97) 0%, rgba(56,28,118,0.98) 42%, rgba(30,12,70,0.99) 100%)',
  boxShadow:
    'inset 0 1px 0 rgba(255,255,255,0.55), inset 0 -1px 0 rgba(30,12,70,0.6), inset 1px 0 0 rgba(255,255,255,0.2), 0 0 0 6px rgba(196,178,255,0.42), 0 0 0 7px rgba(255,255,255,0.55), 0 2px 0 7px rgba(56,28,118,0.18), 0 18px 26px -16px rgba(46,16,101,0.42), 0 5px 8px -4px rgba(30,12,70,0.3)',
};

const lightGlass: CSSProperties = {
  background: 'linear-gradient(160deg, rgba(255,255,255,0.96) 0%, rgba(246,242,255,0.92) 55%, rgba(232,224,255,0.9) 100%)',
  boxShadow:
    'inset 0 1px 0 #fff, inset 0 -1px 0 rgba(196,178,255,0.5), inset 0 0 0 1px rgba(255,255,255,0.9), 0 0 0 6px rgba(206,190,255,0.5), 0 0 0 7px rgba(255,255,255,0.75), 0 2px 0 7px rgba(76,29,149,0.12), 0 18px 26px -16px rgba(76,29,149,0.3)',
};

const tile = 'rounded-2xl border border-white/12 bg-white/[0.07] shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]';

function Stagger({ children, index, className = '' }: { children: ReactNode; index: number; className?: string }) {
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, x: 24 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ delay: 0.25 + index * 0.08, duration: 0.6, ease: EASE }}
    >
      {children}
    </motion.div>
  );
}

const PROMPT = 'Find wasted ad spend and build an improved campaign draft.';

export function PromptPanel({ onSend }: { onSend: () => void }) {
  const [typed, setTyped] = useState(0);
  useEffect(() => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let index = 0;
    const timer = window.setInterval(() => {
      index = reduced ? PROMPT.length : index + 1;
      setTyped(index);
      if (index >= PROMPT.length) window.clearInterval(timer);
    }, 42);
    return () => window.clearInterval(timer);
  }, []);
  return (
    <div className="w-[560px] rounded-[30px] p-5" style={darkGlass}>
      <div className="flex items-start gap-4">
        <span className={`${tile} flex h-12 w-12 shrink-0 items-center justify-center text-[#E9DDFF]`}>
          <MessageSquareMore className="h-5 w-5" aria-hidden="true" />
        </span>
        <div className={`${tile} h-[84px] flex-1 px-4 py-3.5 text-xl leading-7 text-white/95`}>
          <span className="sr-only">{PROMPT}</span>
          <span aria-hidden="true">{PROMPT.slice(0, typed)}<span className="lp-caret ml-0.5 inline-block h-[1.05em] w-[2px] translate-y-[3px] bg-white" /></span>
        </div>
      </div>
      <div className="mt-4 flex items-center justify-between pl-16">
        <div className="flex gap-2.5 text-[#E9DDFF]" aria-hidden="true">
          {[Paperclip, BarChart3, SlidersHorizontal].map((Icon, index) => (
            <span key={index} className={`${tile} flex h-10 w-10 items-center justify-center`}><Icon className="h-4.5 w-4.5" /></span>
          ))}
        </div>
        <button
          type="button"
          onClick={onSend}
          aria-label="Send prompt"
          className="group flex h-12 w-[68px] items-center justify-center rounded-2xl text-white transition-transform hover:scale-105 active:scale-95"
          style={{
            background: 'linear-gradient(180deg, #FFD15C 0%, #FBBF24 45%, #F59E0B 100%)',
            boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.7), inset 0 -2px 0 rgba(245,158,11,0.65), 0 0 0 1px rgba(255,255,255,0.45), 0 4px 8px -3px rgba(245,158,11,0.45)',
          }}
        >
          <SendHorizontal className="h-5 w-5 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}

const performance = [38, 56, 46, 72, 60, 88, 76];

export function FindingsPanel() {
  return (
    <div className="w-[560px] rounded-[30px] p-5 text-white" style={darkGlass}>
      <Stagger index={0} className="flex items-center gap-2 px-1 text-[19px] font-semibold"><ClaudeIcon className="h-5 w-5 shrink-0" />Here&apos;s what I found</Stagger>
      <Stagger index={1} className={`${tile} mt-3 px-4 py-3 text-[15px] text-white/90`}>3 keywords are spending but not converting.</Stagger>
      <div className="mt-3 grid grid-cols-2 gap-3">
        <Stagger index={2} className={`${tile} p-4`}>
          <p className="text-sm font-medium text-white/85">Performance</p>
          <div className="mt-4 flex h-[92px] items-end gap-2" aria-hidden="true">
            {performance.map((height, index) => (
              <motion.span
                key={index}
                className="block flex-1 origin-bottom rounded-t-md rounded-b-sm"
                style={{ height: `${height}%`, background: 'linear-gradient(180deg, #C4B5FD, #8B5CF6)' }}
                initial={{ scaleY: 0 }}
                animate={{ scaleY: 1 }}
                transition={{ delay: 0.45 + index * 0.06, type: 'spring', stiffness: 160, damping: 16 }}
              />
            ))}
          </div>
        </Stagger>
        <Stagger index={3} className={`${tile} p-4`}>
          <p className="text-sm font-medium text-white/85">Cost per conversion</p>
          {[{ width: '78%', color: 'linear-gradient(90deg,#F43F5E,#FB7185)', value: 96.4 }, { width: '48%', color: 'linear-gradient(90deg,#22C55E,#4ADE80)', value: 67.5 }].map((bar, index) => (
            <div key={bar.value} className="mt-4 flex items-center gap-3">
              <div className="h-4 flex-1" aria-hidden="true">
                <motion.span className="block h-full origin-left rounded-[5px]" style={{ width: bar.width, background: bar.color }} initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} transition={{ delay: 0.6 + index * 0.15, duration: 0.8, ease: EASE }} />
              </div>
              <Counter value={bar.value} decimals={2} prefix="$" className="w-14 text-right text-sm font-semibold tabular-nums" />
            </div>
          ))}
        </Stagger>
      </div>
    </div>
  );
}

const keywordRows = [
  { keyword: 'buy running shoes', clicks: 392, conversions: 24, cost: '$288.00' },
  { keyword: 'cheap running shoes', clicks: 418, conversions: 0, cost: '$314.00' },
  { keyword: 'running shoes men', clicks: 276, conversions: 11, cost: '$198.00' },
  { keyword: 'free running shoes', clicks: 301, conversions: 0, cost: '$226.00' },
  { keyword: 'running shoes sale', clicks: 659, conversions: 0, cost: '$496.00' },
];

export function WastePanel() {
  return (
    <div className="w-[560px] rounded-[30px] p-5 text-white" style={darkGlass}>
      <table className="w-full border-separate border-spacing-y-1.5 text-[13px]">
        <thead>
          <tr className="text-left text-[11px] font-medium text-white/60">
            <th className="pb-1 pl-4 font-medium">Keyword</th><th className="font-medium">Clicks</th><th className="font-medium">Conversions</th><th className="pr-3 text-right font-medium">Cost</th>
          </tr>
        </thead>
        <tbody>
          {keywordRows.map((row, index) => {
            const wasted = row.conversions === 0;
            return (
              <motion.tr
                key={row.keyword}
                initial={{ opacity: 0, x: 26 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.2 + index * 0.08, duration: 0.55, ease: EASE }}
                className={wasted ? 'bg-[#E11D48]/30' : 'bg-white/[0.05]'}
              >
                <td className="rounded-l-lg py-2 pl-3">
                  <span className="flex items-center gap-2">
                    {wasted ? <Flag className="h-3.5 w-3.5 rounded-sm bg-[#F43F5E] p-0.5 text-white" aria-label="No conversions" /> : <span className="w-3.5" />}
                    {row.keyword}
                  </span>
                </td>
                <td className="tabular-nums">{row.clicks}</td>
                <td className={`tabular-nums ${wasted ? 'text-white/80' : 'text-[#4ADE80]'}`}>{row.conversions}</td>
                <td className="rounded-r-lg pr-3 text-right font-semibold tabular-nums">{row.cost}</td>
              </motion.tr>
            );
          })}
        </tbody>
      </table>
      <p className="mt-2 text-center text-[26px] font-extrabold tracking-tight text-[#FCD34D]">
        <span className="sr-only">Wasted spend: </span>
        <Counter value={1036} decimals={2} prefix="$" from={820} duration={1.4} className="tabular-nums" />
      </p>
    </div>
  );
}

const adGroups = [
  { name: 'Ad Group 1', keyword: 'project management' },
  { name: 'Ad Group 2', keyword: 'team productivity' },
  { name: 'Ad Group 3', keyword: 'task management' },
];

export function DraftPanel() {
  return (
    <div className="w-[560px] rounded-[30px] p-5 text-white" style={darkGlass}>
      <Stagger index={0} className="flex items-center justify-between gap-3 px-1">
        <p className="text-[19px] font-semibold">Campaign draft</p>
        <p className="ml-auto text-[13px] text-white/80">Daily Budget <span className="ml-1 font-semibold text-white">$100.00</span></p>
        <span className="inline-flex items-center gap-1 rounded-lg bg-[#FBBF24] px-2.5 py-1 text-xs font-bold text-[#3B1A00] shadow-[inset_0_1px_0_rgba(255,255,255,0.45),0_2px_4px_rgba(30,12,70,0.2)]">
          <Pause className="h-3 w-3" aria-hidden="true" />Paused
        </span>
      </Stagger>
      <div className="mt-4 space-y-2.5">
        {adGroups.map((group, index) => (
          <Stagger key={group.name} index={index + 1} className="grid grid-cols-[auto_1fr_150px] items-center gap-2.5">
            <span className={`${tile} flex items-center gap-1.5 px-3 py-2.5 text-[13px] text-white/90`}><Plus className="h-3 w-3" aria-hidden="true" />{group.name}</span>
            <span className="rounded-full border border-white/20 bg-white/10 px-4 py-2.5 text-center text-[13px] text-white/95">{group.keyword}</span>
            <span className="block space-y-1.5 rounded-lg bg-white/95 p-2.5 shadow-[0_6px_16px_-6px_rgba(0,0,0,0.4)]" aria-hidden="true">
              <span className="block h-1.5 w-4/5 rounded bg-[#8B5CF6]/70" />
              <span className="block h-1.5 w-full rounded bg-[#C4B5FD]" />
              <span className="block h-1.5 w-3/5 rounded bg-[#C4B5FD]" />
            </span>
          </Stagger>
        ))}
      </div>
    </div>
  );
}

const comparisons = [
  { label: 'Cost / Conv.', before: 84.2, after: 52.6, change: '37.5%', prefix: '$', decimals: 2, suffix: '' },
  { label: 'Bounce rate', before: 12.4, after: 8.1, change: '34.7%', prefix: '', decimals: 1, suffix: '%' },
];

export function ApprovePanel({ onApprove, onRevise, onCancel }: { onApprove: () => void; onRevise: () => void; onCancel: () => void }) {
  return (
    <div className="w-[560px] rounded-[30px] p-5 text-[#2E1065]" style={lightGlass}>
      <div className="grid grid-cols-[1.2fr_1fr_auto_1.4fr] px-4 text-[13px] font-semibold text-[#2E1065]/80">
        <span /><span>Before</span><span className="w-6" /><span className="pl-6">After</span>
      </div>
      <div className="mt-3 space-y-2.5">
        {comparisons.map((row, index) => (
          <Stagger key={row.label} index={index} className="grid grid-cols-[1.2fr_1fr_auto_1.4fr] items-center rounded-xl bg-white/90 px-4 py-3 text-sm shadow-[0_2px_10px_-4px_rgba(76,29,149,0.25)]">
            <span className="text-[#2E1065]/80">{row.label}</span>
            <span className="text-[17px] font-semibold tabular-nums">{row.prefix}{row.before.toFixed(row.decimals)}{row.suffix}</span>
            <span aria-hidden="true" className="w-6 text-center">→</span>
            <span className="pl-6 font-semibold tabular-nums text-[#16A34A]">
              <Counter value={row.after} from={row.before} decimals={row.decimals} prefix={row.prefix} suffix={row.suffix} duration={1.2} />
              <span className="ml-2 text-xs">↓ {row.change}</span>
            </span>
          </Stagger>
        ))}
      </div>
      <div className="mt-5 grid grid-cols-[1.3fr_1fr_1fr] items-center gap-3">
        <button
          type="button"
          onClick={onApprove}
          className="group relative inline-flex h-12 items-center justify-center gap-2 overflow-hidden rounded-xl text-[15px] font-semibold text-white transition-transform hover:scale-[1.03] active:scale-95"
          style={{ background: 'linear-gradient(180deg,#8B5CF6,#6D28D9)', boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.4), inset 0 -1px 0 rgba(46,16,101,0.3), 0 0 0 3px rgba(167,139,250,0.4), 0 4px 8px -3px rgba(109,40,217,0.4)' }}
        >
          <Check className="h-4 w-4" aria-hidden="true" />Approve
        </button>
        <button type="button" onClick={onRevise} className="h-12 rounded-xl text-[15px] font-medium text-[#2E1065]/75 transition-colors hover:bg-[#6D28D9]/8 hover:text-[#2E1065]">Revise</button>
        <button type="button" onClick={onCancel} className="h-12 rounded-xl text-[15px] font-medium text-[#2E1065]/75 transition-colors hover:bg-[#6D28D9]/8 hover:text-[#2E1065]">Cancel</button>
      </div>
    </div>
  );
}

const outcomes = ['Account analyzed', 'Wasted spend identified', 'Campaign drafted', 'Changes approved', 'Campaign applied'];

export function DonePanel() {
  return (
    <div className="w-[560px] rounded-[30px] p-5 text-white" style={darkGlass}>
      <ol className="relative space-y-2.5 pl-8">
        <motion.span aria-hidden="true" className="absolute bottom-5 left-[11px] top-5 w-[2px] origin-top bg-white/60" initial={{ scaleY: 0 }} animate={{ scaleY: 1 }} transition={{ duration: 1, ease: EASE, delay: 0.2 }} />
        {outcomes.map((label, index) => (
          <motion.li
            key={label}
            initial={{ opacity: 0, x: 24 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.25 + index * 0.08, duration: 0.6, ease: EASE }}
            className={`${tile} relative flex items-center justify-between px-4 py-2.5 text-[14px] text-white/95`}
          >
              <span aria-hidden="true" className="absolute -left-[25px] top-1/2 h-2.5 w-2.5 -translate-y-1/2 rounded-full bg-white shadow-[0_1px_2px_rgba(30,12,70,0.25)]" />
              {label}
              <motion.span
                className="flex h-6 w-6 items-center justify-center rounded-full bg-[#22C55E] shadow-[inset_0_1px_0_rgba(255,255,255,0.4),0_2px_3px_rgba(30,12,70,0.2)]"
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                transition={{ delay: 0.55 + index * 0.16, type: 'spring', stiffness: 500, damping: 18 }}
              >
                <Check className="h-3.5 w-3.5 text-white" strokeWidth={3} aria-label="Done" />
              </motion.span>
          </motion.li>
        ))}
      </ol>
    </div>
  );
}
