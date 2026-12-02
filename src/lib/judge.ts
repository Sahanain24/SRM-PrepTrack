// Code execution via Judge0 CE public instance (https://ce.judge0.com)
// No API key required for reasonable usage.

const JUDGE0_URL = 'https://ce.judge0.com/submissions?base64_encoded=true&wait=true';
const TIMEOUT_MS = 15000;

// Judge0 rejects plain-text responses containing non-ASCII bytes (e.g. the quotes in GCC
// error messages), so everything is exchanged as base64.
const encode = (s: string) => Buffer.from(s, 'utf-8').toString('base64');
const decode = (s?: string | null) => (s ? Buffer.from(s, 'base64').toString('utf-8') : '');

export interface RunResult {
  stdout: string;
  stderr: string;
  error: string | null;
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

export async function runCode(language: string, code: string, stdin: string): Promise<RunResult> {
  const langId = LANG_ID[language];
  if (!langId) return { stdout: '', stderr: '', error: `Unsupported language: ${language}` };

  try {
    const res = await fetch(JUDGE0_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
      body: JSON.stringify({
        source_code:      encode(code),
        language_id:      langId,
        stdin:            encode(stdin || ''),
        cpu_time_limit:   5,
        memory_limit:     128000,
      }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });

    if (!res.ok) {
      const text = await res.text();
      return { stdout: '', stderr: '', error: `Judge0 error (${res.status}): ${text.slice(0, 200)}` };
    }

    const data = await res.json();

    const stdout         = decode(data.stdout);
    const stderr         = decode(data.stderr);
    const compileOutput  = decode(data.compile_output);
    const statusId       = data.status?.id;
    const statusDesc     = data.status?.description || '';

    // Status IDs: 3=Accepted, 5=TLE, 6=Compilation Error, 11-15=Runtime Error
    if (statusId === 5) {
      return { stdout, stderr, error: 'Time limit exceeded' };
    }
    if (statusId === 6) {
      return { stdout, stderr: compileOutput, error: compileOutput.trim() || 'Compilation error' };
    }
    if (statusId && statusId >= 7) {
      // Runtime error family
      const detail = stderr.trim() || compileOutput.trim() || statusDesc;
      return { stdout, stderr, error: detail || 'Runtime error' };
    }

    return { stdout, stderr, error: null };
  } catch (e: any) {
    if (e.name === 'TimeoutError' || e.name === 'AbortError') {
      return { stdout: '', stderr: '', error: 'Time limit exceeded' };
    }
    return { stdout: '', stderr: '', error: e.message };
  }
}

// Normalize output: unify line endings, trim each line, drop blank trailing lines
function normalize(s: string): string {
  return s
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .split('\n')
    .map(l => l.trimEnd())
    .join('\n')
    .trim();
}

export async function runTestCases(
  language: string,
  code: string,
  testCases: { input: string; expectedOutput: string }[]
): Promise<{ passedCount: number; totalCount: number; details: { passed: boolean; output: string; error: string | null }[] }> {
  const details: { passed: boolean; output: string; error: string | null }[] = [];
  let passedCount = 0;

  for (const tc of testCases) {
    const result   = await runCode(language, code, tc.input || '');
    const actual   = normalize(result.stdout || '');
    const expected = normalize(tc.expectedOutput || '');
    const passed   = !result.error && actual === expected;
    if (passed) passedCount++;
    details.push({ passed, output: result.stdout, error: result.error || (result.stderr.trim() || null) });
  }

  return { passedCount, totalCount: testCases.length, details };
}
