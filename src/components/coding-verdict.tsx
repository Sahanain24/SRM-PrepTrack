'use client';

import { useState } from 'react';
import { CheckCircle2, XCircle, Clock, Cpu, Lock, AlertTriangle } from 'lucide-react';
import { cn } from '@/lib/utils';
import { toLines, type LineMismatch } from '@/lib/output-compare';

// LeetCode-style result display for coding tests: overall verdict, per-test-case tabs,
// and a line-by-line comparison of expected vs actual output.

export interface CaseView {
  verdict: string;
  passed?: boolean;
  hidden?: boolean;
  timeMs?: number | null;
  memoryKb?: number | null;
  input?: string;
  expectedOutput?: string;
  output?: string;
  error?: string | null;
  mismatch?: LineMismatch | null;
}

export interface ResultView {
  verdict: string;
  passedCount: number;
  totalCount: number;
  runtimeMs?: number | null;
  memoryKb?: number | null;
  compileError?: string | null;
  cases?: CaseView[];
}

const VERDICT_STYLE: Record<string, { text: string; badge: string }> = {
  'Accepted':            { text: 'text-green-600', badge: 'bg-green-100 text-green-700' },
  'Wrong Answer':        { text: 'text-red-600',   badge: 'bg-red-100 text-red-700' },
  'Time Limit Exceeded': { text: 'text-amber-600', badge: 'bg-amber-100 text-amber-700' },
  'Runtime Error':       { text: 'text-red-600',   badge: 'bg-red-100 text-red-700' },
  'Compilation Error':   { text: 'text-red-600',   badge: 'bg-red-100 text-red-700' },
  'Judge Error':         { text: 'text-slate-600', badge: 'bg-slate-100 text-slate-700' },
  'Not Attempted':       { text: 'text-slate-500', badge: 'bg-slate-100 text-slate-600' },
};
const styleFor = (v: string) => VERDICT_STYLE[v] || VERDICT_STYLE['Judge Error'];

export function VerdictBadge({ verdict, className }: { verdict: string; className?: string }) {
  return (
    <span className={cn('inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold', styleFor(verdict).badge, className)}>
      {verdict === 'Accepted' ? <CheckCircle2 className="h-3 w-3" /> : verdict !== 'Not Attempted' && <XCircle className="h-3 w-3" />}
      {verdict}
    </span>
  );
}

const fmtMem = (kb: number) => (kb >= 1024 ? `${(kb / 1024).toFixed(1)} MB` : `${kb} KB`);

function Block({ label, children, tone }: { label: string; children: React.ReactNode; tone?: 'error' }) {
  return (
    <div className="space-y-1">
      <p className="text-xs font-semibold text-slate-500">{label}</p>
      <pre className={cn(
        'max-h-48 overflow-auto rounded-lg border px-3 py-2 font-mono text-xs whitespace-pre',
        tone === 'error' ? 'border-red-200 bg-red-50 text-red-700' : 'border-slate-200 bg-slate-50 text-slate-800',
      )}>{children}</pre>
    </div>
  );
}

const MAX_DIFF_LINES = 200;

// Side-by-side, line-numbered comparison of expected vs actual output
export function LineDiff({ expected, actual }: { expected: string; actual: string }) {
  const e = toLines(expected);
  const a = toLines(actual);
  const n = Math.max(e.length, a.length);
  const shown = Math.min(n, MAX_DIFF_LINES);
  if (n === 0) return <p className="text-xs text-slate-400">(no output expected or produced)</p>;

  return (
    <div className="overflow-auto max-h-64 rounded-lg border border-slate-200">
      <table className="w-full border-collapse font-mono text-xs">
        <thead className="sticky top-0 bg-slate-100 text-slate-500">
          <tr>
            <th className="w-10 px-2 py-1 text-right font-semibold">#</th>
            <th className="px-2 py-1 text-left font-semibold">Expected</th>
            <th className="px-2 py-1 text-left font-semibold">Your output</th>
          </tr>
        </thead>
        <tbody>
          {Array.from({ length: shown }, (_, i) => {
            const ok = e[i] === a[i];
            return (
              <tr key={i} className={ok ? 'bg-white' : 'bg-red-50'}>
                <td className={cn('px-2 py-0.5 text-right align-top', ok ? 'text-slate-400' : 'text-red-600 font-semibold')}>{i + 1}</td>
                <td className="px-2 py-0.5 align-top whitespace-pre text-slate-800">
                  {i < e.length ? e[i] || ' ' : <span className="italic text-slate-400">(no line)</span>}
                </td>
                <td className={cn('px-2 py-0.5 align-top whitespace-pre', ok ? 'text-slate-800' : 'text-red-700')}>
                  {i < a.length ? a[i] || ' ' : <span className="italic text-slate-400">(missing)</span>}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {n > shown && <p className="px-2 py-1 text-[11px] text-slate-400">… {n - shown} more line(s) not shown</p>}
    </div>
  );
}

function mismatchMessage(m: LineMismatch) {
  if (m.actual === null) return `Your output ended early: expected ${m.expectedLines} line(s), got ${m.actualLines}. Line ${m.line} is missing.`;
  if (m.expected === null) return `Your output has extra lines: expected ${m.expectedLines} line(s), got ${m.actualLines}. Line ${m.line} is unexpected.`;
  return `First difference on line ${m.line}.`;
}

function CaseDetail({ c }: { c: CaseView }) {
  if (c.hidden && c.input === undefined) {
    return (
      <div className="flex items-center gap-2 rounded-lg border border-dashed border-slate-200 px-3 py-4 text-xs text-slate-500">
        <Lock className="h-3.5 w-3.5" />
        Hidden test case: result <VerdictBadge verdict={c.verdict} /> (input and expected output are not shown).
      </div>
    );
  }

  const showError = c.error && (c.verdict === 'Runtime Error' || c.verdict === 'Time Limit Exceeded' || c.verdict === 'Judge Error');
  return (
    <div className="space-y-3">
      <Block label="Input">{c.input || '(none)'}</Block>
      {showError && <Block label={c.verdict === 'Runtime Error' ? 'Runtime error' : 'Error'} tone="error">{c.error}</Block>}
      {c.verdict === 'Wrong Answer' && c.mismatch && (
        <p className="flex items-center gap-1.5 text-xs font-medium text-red-600">
          <AlertTriangle className="h-3.5 w-3.5" /> {mismatchMessage(c.mismatch)}
        </p>
      )}
      {c.verdict !== 'Compilation Error' && (
        <div className="space-y-1">
          <p className="text-xs font-semibold text-slate-500">Output comparison (line by line)</p>
          <LineDiff expected={c.expectedOutput || ''} actual={c.output || ''} />
        </div>
      )}
    </div>
  );
}

export function ResultPanel({ result, title }: { result: ResultView; title?: string }) {
  const cases = result.cases || [];
  const firstFailed = cases.findIndex(c => c.verdict !== 'Accepted');
  const [selected, setSelected] = useState(firstFailed === -1 ? 0 : firstFailed);
  const current = cases[Math.min(selected, cases.length - 1)];
  const style = styleFor(result.verdict);

  return (
    <div className="space-y-3 rounded-xl border border-slate-200 p-3">
      {title && <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">{title}</p>}
      <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
        <span className={cn('text-lg font-bold', style.text)}>{result.verdict}</span>
        <span className="text-sm text-slate-500">{result.passedCount} / {result.totalCount} testcases passed</span>
        {result.runtimeMs != null && result.verdict !== 'Compilation Error' && (
          <span className="flex items-center gap-1 text-xs text-slate-500"><Clock className="h-3.5 w-3.5" /> {result.runtimeMs} ms</span>
        )}
        {result.memoryKb != null && result.verdict !== 'Compilation Error' && (
          <span className="flex items-center gap-1 text-xs text-slate-500"><Cpu className="h-3.5 w-3.5" /> {fmtMem(result.memoryKb)}</span>
        )}
      </div>

      {result.compileError && <Block label="Compilation error" tone="error">{result.compileError}</Block>}

      {cases.length > 0 && (
        <>
          <div className="flex flex-wrap gap-1.5">
            {cases.map((c, i) => (
              <button
                key={i}
                type="button"
                onClick={() => setSelected(i)}
                className={cn(
                  'flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors',
                  i === selected ? 'border-slate-400 bg-slate-100 text-slate-900' : 'border-slate-200 text-slate-600 hover:bg-slate-50',
                )}
              >
                {c.verdict === 'Accepted'
                  ? <CheckCircle2 className="h-3.5 w-3.5 text-green-600" />
                  : <XCircle className="h-3.5 w-3.5 text-red-500" />}
                Case {i + 1}
                {c.hidden && <Lock className="h-3 w-3 text-slate-400" />}
              </button>
            ))}
          </div>
          {current && result.verdict !== 'Compilation Error' && <CaseDetail c={current} />}
        </>
      )}
    </div>
  );
}
