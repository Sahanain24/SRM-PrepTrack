// Line-by-line output comparison shared by the judge (server) and the result views (client).

// Split output into comparable lines: unify line endings, ignore trailing spaces on each
// line, and ignore blank lines at the start/end of the output.
export function toLines(s: string): string[] {
  const lines = (s || '').replace(/\r\n?/g, '\n').split('\n').map(l => l.trimEnd());
  while (lines.length && lines[lines.length - 1] === '') lines.pop();
  while (lines.length && lines[0] === '') lines.shift();
  return lines;
}

export interface LineMismatch {
  line: number;             // 1-based line number of the first difference
  expected: string | null;  // null = expected output has no such line (program printed extra)
  actual: string | null;    // null = program printed too few lines
  expectedLines: number;
  actualLines: number;
}

// Compare outputs line by line and report the first line that differs.
export function compareLineByLine(expected: string, actual: string): LineMismatch | null {
  const e = toLines(expected);
  const a = toLines(actual);
  const n = Math.max(e.length, a.length);
  for (let i = 0; i < n; i++) {
    if (e[i] !== a[i]) {
      return {
        line: i + 1,
        expected: i < e.length ? e[i] : null,
        actual: i < a.length ? a[i] : null,
        expectedLines: e.length,
        actualLines: a.length,
      };
    }
  }
  return null;
}
