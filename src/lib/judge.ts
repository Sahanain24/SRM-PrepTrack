// Code execution via Judge0 CE public instance (https://ce.judge0.com)
// No API key required for reasonable usage.

import { compareLineByLine, type LineMismatch } from '@/lib/output-compare';

const JUDGE0_URL = 'https://ce.judge0.com/submissions?base64_encoded=true&wait=true';
const TIMEOUT_MS = 15000;

// Judge0 rejects plain-text responses containing non-ASCII bytes (e.g. the quotes in GCC
// error messages), so everything is exchanged as base64.
const encode = (s: string) => Buffer.from(s, 'utf-8').toString('base64');
const decode = (s?: string | null) => (s ? Buffer.from(s, 'base64').toString('utf-8') : '');

// LeetCode-style verdicts. "Judge Error" means the grader itself failed (network, Judge0
// outage), not the student's code.
export type Verdict =
  | 'Accepted'
  | 'Wrong Answer'
  | 'Time Limit Exceeded'
  | 'Runtime Error'
  | 'Compilation Error'
  | 'Judge Error';

export interface RunResult {
  stdout: string;
  stderr: string;
  error: string | null;
  verdict: Exclude<Verdict, 'Accepted' | 'Wrong Answer'> | null; // null = ran to completion
  timeMs: number | null;
  memoryKb: number | null;
}

// Judge0 CE language IDs. New coding tests offer C, C++, Java and Python;
// javascript stays so tests already in progress can still be graded.
const LANG_ID: Record<string, number> = {
  python:     71,  // Python 3.8.1
  javascript: 63,  // Node.js 12.14.0
  java:       62,  // OpenJDK 13.0.1
  cpp:        54,  // C++ (GCC 9.2.0)
  c:          50,  // C (GCC 9.2.0)
};

const CPU_TIME_LIMIT_S = 5;

export async function runCode(language: string, code: string, stdin: string): Promise<RunResult> {
  const langId = LANG_ID[language];
  const base = { stdout: '', stderr: '', timeMs: null, memoryKb: null };
  if (!langId) return { ...base, error: `Unsupported language: ${language}`, verdict: 'Judge Error' };

  try {
    const res = await fetch(JUDGE0_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
      body: JSON.stringify({
        source_code:      encode(code),
        language_id:      langId,
        stdin:            encode(stdin || ''),
        cpu_time_limit:   CPU_TIME_LIMIT_S,
        memory_limit:     128000,
      }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });

    if (!res.ok) {
      const text = await res.text();
      return { ...base, error: `Judge0 error (${res.status}): ${text.slice(0, 200)}`, verdict: 'Judge Error' };
    }

    const data = await res.json();

    const stdout         = decode(data.stdout);
    const stderr         = decode(data.stderr);
    const compileOutput  = decode(data.compile_output);
    const statusId       = data.status?.id;
    const statusDesc     = data.status?.description || '';
    const timeMs         = data.time != null ? Math.round(parseFloat(data.time) * 1000) : null;
    const memoryKb       = data.memory != null ? Number(data.memory) : null;
    const out = { stdout, stderr, timeMs, memoryKb };

    // Status IDs: 3=Accepted, 5=TLE, 6=Compilation Error, 7-12=Runtime Error, 13-14=Judge0 internal
    if (statusId === 5) {
      return { ...out, error: 'Time limit exceeded', verdict: 'Time Limit Exceeded' };
    }
    if (statusId === 6) {
      return { ...out, stderr: compileOutput, error: compileOutput.trim() || 'Compilation error', verdict: 'Compilation Error' };
    }
    if (statusId === 13 || statusId === 14) {
      return { ...out, error: statusDesc || 'Judge error', verdict: 'Judge Error' };
    }
    if (statusId && statusId >= 7) {
      const detail = stderr.trim() || compileOutput.trim() || statusDesc;
      return { ...out, error: detail || 'Runtime error', verdict: 'Runtime Error' };
    }

    return { ...out, error: null, verdict: null };
  } catch (e: any) {
    if (e.name === 'TimeoutError' || e.name === 'AbortError') {
      return { ...base, error: 'Time limit exceeded', verdict: 'Time Limit Exceeded' };
    }
    return { ...base, error: e.message, verdict: 'Judge Error' };
  }
}

export interface CaseResult {
  verdict: Verdict;
  passed: boolean;
  output: string;
  error: string | null;
  timeMs: number | null;
  memoryKb: number | null;
  mismatch: LineMismatch | null;
}

export interface TestRunSummary {
  verdict: Verdict;              // first non-Accepted verdict, like LeetCode
  passedCount: number;
  totalCount: number;
  firstFailedIndex: number | null;
  runtimeMs: number | null;      // slowest case
  memoryKb: number | null;       // peak across cases
  compileError: string | null;
  details: CaseResult[];
}

export async function runTestCases(
  language: string,
  code: string,
  testCases: { input: string; expectedOutput: string }[]
): Promise<TestRunSummary> {
  const details: CaseResult[] = [];
  let compileError: string | null = null;

  for (const tc of testCases) {
    // A compile error is the same for every input, so don't re-submit the code.
    if (compileError !== null) {
      details.push({ verdict: 'Compilation Error', passed: false, output: '', error: compileError, timeMs: null, memoryKb: null, mismatch: null });
      continue;
    }

    const result = await runCode(language, code, tc.input || '');
    if (result.verdict === 'Compilation Error') compileError = result.error || 'Compilation error';

    let verdict: Verdict;
    let mismatch: LineMismatch | null = null;
    if (result.verdict) {
      verdict = result.verdict;
    } else {
      mismatch = compareLineByLine(tc.expectedOutput || '', result.stdout || '');
      verdict = mismatch ? 'Wrong Answer' : 'Accepted';
    }

    details.push({
      verdict,
      passed: verdict === 'Accepted',
      output: result.stdout,
      error: result.error || (result.stderr.trim() || null),
      timeMs: result.timeMs,
      memoryKb: result.memoryKb,
      mismatch,
    });
  }

  const passedCount = details.filter(d => d.passed).length;
  const firstFailed = details.findIndex(d => !d.passed);
  const times = details.map(d => d.timeMs).filter((t): t is number => t != null);
  const mems  = details.map(d => d.memoryKb).filter((m): m is number => m != null);

  return {
    verdict: firstFailed === -1 ? 'Accepted' : details[firstFailed].verdict,
    passedCount,
    totalCount: testCases.length,
    firstFailedIndex: firstFailed === -1 ? null : firstFailed,
    runtimeMs: times.length ? Math.max(...times) : null,
    memoryKb: mems.length ? Math.max(...mems) : null,
    compileError,
    details,
  };
}
