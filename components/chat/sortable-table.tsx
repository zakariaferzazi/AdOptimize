'use client';

import React, { useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, ArrowUpDown } from 'lucide-react';
import { initialDirection, sortedRowOrder, type SortDirection } from '@/lib/table-sort';

/** Minimal hast shape react-markdown passes to component overrides. */
interface HastNode {
  type: string;
  tagName?: string;
  value?: string;
  children?: HastNode[];
}

function textOf(node: HastNode | undefined): string {
  if (!node) return '';
  if (node.type === 'text') return node.value || '';
  return (node.children || []).map(textOf).join('');
}

function elements(node: HastNode | undefined, tagName: string): HastNode[] {
  return (node?.children || []).filter((child) => child.type === 'element' && child.tagName === tagName);
}

function nodeOf(element: React.ReactNode): HastNode | undefined {
  return React.isValidElement(element) ? (element.props as { node?: HastNode }).node : undefined;
}

/**
 * A chat Markdown table whose columns can be sorted by clicking the header:
 * numbers highest first, then lowest first, then the original order.
 */
export function SortableTable({ node, children }: { node?: HastNode; children?: React.ReactNode }) {
  const [sort, setSort] = useState<{ column: number; direction: SortDirection } | null>(null);

  const parsed = useMemo(() => {
    const head = elements(node, 'thead')[0];
    const body = elements(node, 'tbody')[0];
    const headerRow = elements(head, 'tr')[0];
    const headers = [...elements(headerRow, 'th'), ...elements(headerRow, 'td')].map(textOf);
    const rows = elements(body, 'tr').map((row) => [...elements(row, 'td'), ...elements(row, 'th')].map(textOf));
    return { headers, rows };
  }, [node]);

  const parts = React.Children.toArray(children);
  const tbody = parts.find((part) => nodeOf(part)?.tagName === 'tbody');
  const renderedRows = React.isValidElement(tbody)
    ? React.Children.toArray((tbody.props as { children?: React.ReactNode }).children).filter(React.isValidElement)
    : [];
  const sortable = parsed.headers.length > 0 && parsed.rows.length > 1 && renderedRows.length === parsed.rows.length;

  const frame = (content: React.ReactNode) => (
    <div className="my-3 overflow-x-auto rounded-xl border border-slate-200/90 bg-white">
      <table className="w-full text-xs text-left border-collapse tabular-nums">{content}</table>
    </div>
  );
  if (!sortable) return frame(children);

  const order = sort ? sortedRowOrder(parsed.rows, sort.column, sort.direction) : parsed.rows.map((_, index) => index);
  const toggle = (column: number) => {
    const first = initialDirection(parsed.rows, column);
    setSort((current) => {
      if (!current || current.column !== column) return { column, direction: first };
      if (current.direction === first) return { column, direction: first === 'desc' ? 'asc' : 'desc' };
      return null;
    });
  };

  return frame(
    <>
      <thead className="bg-slate-50/90 text-slate-800 font-semibold border-b border-slate-200">
        <tr>
          {parsed.headers.map((header, column) => {
            const active = sort?.column === column ? sort.direction : undefined;
            const Icon = active === 'desc' ? ArrowDown : active === 'asc' ? ArrowUp : ArrowUpDown;
            return (
              <th
                key={column}
                scope="col"
                aria-sort={active === 'desc' ? 'descending' : active === 'asc' ? 'ascending' : 'none'}
                className="p-0 font-semibold text-slate-900 whitespace-nowrap"
              >
                <button
                  type="button"
                  onClick={() => toggle(column)}
                  title={`Sort by ${header}`}
                  className={`flex w-full items-center gap-1 px-3 py-2 text-left cursor-pointer hover:bg-slate-100 transition-colors ${active ? 'text-[#6D28D9]' : ''}`}
                >
                  <span>{header}</span>
                  <Icon aria-hidden="true" className={`h-3 w-3 shrink-0 ${active ? '' : 'text-slate-400'}`} />
                </button>
              </th>
            );
          })}
        </tr>
      </thead>
      <tbody className="divide-y divide-slate-100">{order.map((index) => renderedRows[index])}</tbody>
    </>
  );
}
