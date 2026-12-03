'use client';

import { useRef, useState, useCallback } from 'react';
import { cn } from '@/lib/utils';

// Lightweight code editor on top of a <textarea>: line numbers plus IDE-style indentation
// (auto-indent on Enter, Tab/Shift+Tab, smart dedent on closing brackets, auto-closing brackets).

const INDENT = '    ';
const PAIRS: Record<string, string> = { '{': '}', '(': ')', '[': ']' };
const CLOSERS = new Set(Object.values(PAIRS));
// Python statements after which the next line leaves the current block
const PY_DEDENT_AFTER = /^\s*(return|break|continue|pass|raise)\b/;

interface CodeEditorProps {
  value: string;
  onChange: (value: string) => void;
  language?: string;
  placeholder?: string;
  className?: string;
  onKeyDown?: React.KeyboardEventHandler<HTMLTextAreaElement>;
  onPaste?: React.ClipboardEventHandler<HTMLTextAreaElement>;
  onCopy?: React.ClipboardEventHandler<HTMLTextAreaElement>;
  onCut?: React.ClipboardEventHandler<HTMLTextAreaElement>;
}

const lineStartOf = (text: string, pos: number) => text.lastIndexOf('\n', pos - 1) + 1;
const leadingWs = (line: string) => line.match(/^[ \t]*/)![0];
const dedentOnce = (ws: string) => {
  if (ws.endsWith('\t')) return ws.slice(0, -1);
  return ws.slice(0, Math.max(0, ws.length - INDENT.length));
};

// Replace text through the browser's editing pipeline so Ctrl+Z / Ctrl+Y keep working.
function replaceRange(ta: HTMLTextAreaElement, start: number, end: number, text: string, selStart: number, selEnd = selStart) {
  ta.focus();
  ta.setSelectionRange(start, end);
  let ok = false;
  try { ok = document.execCommand('insertText', false, text); } catch { ok = false; }
  if (!ok || ta.value.slice(start, start + text.length) !== text) {
    ta.setRangeText(text, start, end, 'end');
    ta.dispatchEvent(new Event('input', { bubbles: true }));
  }
  ta.setSelectionRange(selStart, selEnd);
}

export function CodeEditor({
  value, onChange, language, placeholder, className, onKeyDown, onPaste, onCopy, onCut,
}: CodeEditorProps) {
  const taRef = useRef<HTMLTextAreaElement>(null);
  const gutterRef = useRef<HTMLDivElement>(null);
  const [activeLine, setActiveLine] = useState(1);
  const isPython = language === 'python';
  const lineCount = Math.max(1, value.split('\n').length);

  const updateActiveLine = useCallback(() => {
    const ta = taRef.current;
    if (!ta) return;
    setActiveLine(ta.value.slice(0, ta.selectionStart).split('\n').length);
  }, []);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    onKeyDown?.(e);
    if (e.defaultPrevented || e.nativeEvent.isComposing) return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;

    const ta = e.currentTarget;
    const text = ta.value;
    const { selectionStart: s, selectionEnd: end } = ta;

    // ── Tab / Shift+Tab: indent or outdent the current line or every selected line ──
    if (e.key === 'Tab') {
      e.preventDefault();
      const blockStart = lineStartOf(text, s);
      const multiLine = text.slice(s, end).includes('\n');

      if (!e.shiftKey && !multiLine) {
        replaceRange(ta, s, end, INDENT, s + INDENT.length);
        return;
      }

      const blockEndIdx = text.indexOf('\n', end > s && text[end - 1] === '\n' ? end - 1 : end);
      const blockEnd = blockEndIdx === -1 ? text.length : blockEndIdx;
      const lines = text.slice(blockStart, blockEnd).split('\n');
      let firstDelta = 0;
      const changed = lines.map((line, i) => {
        if (e.shiftKey) {
          const ws = leadingWs(line);
          const next = dedentOnce(ws);
          if (i === 0) firstDelta = next.length - ws.length;
          return next + line.slice(ws.length);
        }
        if (i === 0) firstDelta = INDENT.length;
        return line.length ? INDENT + line : line;
      });
      const replacement = changed.join('\n');
      if (replacement === text.slice(blockStart, blockEnd)) return;
      if (multiLine) {
        replaceRange(ta, blockStart, blockEnd, replacement, blockStart, blockStart + replacement.length);
      } else {
        const caret = Math.max(blockStart, s + firstDelta);
        replaceRange(ta, blockStart, blockEnd, replacement, caret);
      }
      return;
    }

    // ── Enter: keep indentation, indent after an opening bracket / Python colon ──
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      const ls = lineStartOf(text, s);
      const before = text.slice(ls, s);
      const indent = leadingWs(before);
      const trimmedBefore = before.trimEnd();
      const lastChar = trimmedBefore.slice(-1);
      const nextChar = text[end] ?? '';

      const opensBlock = lastChar in PAIRS || (isPython && lastChar === ':' && !trimmedBefore.trimStart().startsWith('#'));

      if (opensBlock && PAIRS[lastChar] && nextChar === PAIRS[lastChar]) {
        // Cursor between a bracket pair: open an indented block with the closer on its own line
        const inner = '\n' + indent + INDENT;
        replaceRange(ta, s, end, inner + '\n' + indent, s + inner.length);
        return;
      }

      let newIndent = indent;
      if (opensBlock) newIndent = indent + INDENT;
      else if (isPython && PY_DEDENT_AFTER.test(before)) newIndent = dedentOnce(indent);

      const insert = '\n' + newIndent;
      replaceRange(ta, s, end, insert, s + insert.length);
      return;
    }

    // ── Backspace inside leading whitespace removes a whole indent level ──
    if (e.key === 'Backspace' && s === end && s > 0) {
      const ls = lineStartOf(text, s);
      const before = text.slice(ls, s);
      if (before.length > 0 && /^ +$/.test(before)) {
        e.preventDefault();
        const remove = before.length % INDENT.length || INDENT.length;
        replaceRange(ta, s - remove, s, '', s - remove);
        return;
      }
      // Deleting an opening bracket also removes its auto-inserted closer: "(|)" → "|"
      const prev = text[s - 1];
      if (PAIRS[prev] && text[s] === PAIRS[prev]) {
        e.preventDefault();
        replaceRange(ta, s - 1, s + 1, '', s - 1);
        return;
      }
      return;
    }

    // ── Closing bracket: skip over an auto-inserted one, or dedent an otherwise empty line ──
    if (CLOSERS.has(e.key)) {
      if (s === end && text[s] === e.key) {
        e.preventDefault();
        ta.setSelectionRange(s + 1, s + 1);
        updateActiveLine();
        return;
      }
      const ls = lineStartOf(text, s);
      const before = text.slice(ls, s);
      if (s === end && before.length > 0 && /^[ \t]+$/.test(before)) {
        e.preventDefault();
        const ws = dedentOnce(before);
        replaceRange(ta, ls, s, ws + e.key, ls + ws.length + 1);
        return;
      }
      return;
    }

    // ── Opening bracket: auto-insert the matching closer ──
    if (PAIRS[e.key]) {
      const nextChar = text[end] ?? '';
      // Only auto-close when the cursor is before whitespace / a closer / end of line
      if (nextChar === '' || /\s/.test(nextChar) || CLOSERS.has(nextChar) || nextChar === ';' || nextChar === ',') {
        e.preventDefault();
        const selected = text.slice(s, end);
        replaceRange(ta, s, end, e.key + selected + PAIRS[e.key], s + 1, s + 1 + selected.length);
      }
    }
  };

  return (
    <div className={cn('relative flex rounded-xl border border-slate-200 bg-white overflow-hidden focus-within:ring-2 focus-within:ring-emerald-400', className)}>
      <div
        ref={gutterRef}
        aria-hidden
        className="select-none overflow-hidden bg-slate-50 border-r border-slate-200 py-3 text-right font-mono text-xs leading-6 text-slate-400"
      >
        {Array.from({ length: lineCount }, (_, i) => (
          <div key={i} className={cn('px-3', i + 1 === activeLine && 'text-slate-700 font-semibold')}>{i + 1}</div>
        ))}
      </div>
      <textarea
        ref={taRef}
        value={value}
        onChange={e => { onChange(e.target.value); updateActiveLine(); }}
        onKeyDown={handleKeyDown}
        onKeyUp={updateActiveLine}
        onClick={updateActiveLine}
        onSelect={updateActiveLine}
        onScroll={e => { if (gutterRef.current) gutterRef.current.scrollTop = e.currentTarget.scrollTop; }}
        onPaste={onPaste}
        onCopy={onCopy}
        onCut={onCut}
        placeholder={placeholder}
        spellCheck={false}
        autoCapitalize="off"
        autoCorrect="off"
        autoComplete="off"
        wrap="off"
        className="flex-1 min-h-72 resize-y bg-transparent py-3 px-3 font-mono text-sm leading-6 text-slate-800 outline-none whitespace-pre overflow-auto [tab-size:4]"
      />
    </div>
  );
}
