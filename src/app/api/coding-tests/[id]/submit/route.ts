import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/mongodb';
import { CodingTest } from '@/lib/models/CodingTest';
import { CodingTestSubmission } from '@/lib/models/CodingTestSubmission';
import { CodingTestAttempt } from '@/lib/models/CodingTestAttempt';
import { getTestWindow } from '@/lib/coding-test-window';
import { runTestCases } from '@/lib/judge';

// Keep stored outputs/errors bounded (a runaway print loop shouldn't bloat the document)
const clip = (s: string, max = 4000) => (s.length > max ? s.slice(0, max) + '\n… (truncated)' : s);

// POST /api/coding-tests/[id]/submit — final submission, runs ALL test cases (incl. hidden) for every problem
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    await connectDB();
    const { id } = await params;
    const body = await request.json();
    const { studentId, studentName, rollNumber, program, year, section, answers } = body;

    if (!studentId || !Array.isArray(answers)) {
      return NextResponse.json({ error: 'studentId and answers are required' }, { status: 400 });
    }

    const test = await CodingTest.findById(id).lean() as any;
    if (!test) return NextResponse.json({ error: 'Test not found' }, { status: 404 });

    // Reject submissions well past the student's server-side deadline (60s grace for network/auto-submit).
    const attempt = await CodingTestAttempt.findOne({ testId: id, studentId }).lean() as any;
    if (attempt) {
      const { closesAt } = getTestWindow(test, Number(body.tzOffsetMins) || 0);
      const endsAt = Math.min(
        new Date(attempt.startedAt).getTime() + (test.durationMins || 0) * 60_000,
        closesAt ?? Infinity,
      );
      if (Date.now() > endsAt + 60_000) {
        return NextResponse.json({ error: 'Time is up. This submission was received after the deadline.' }, { status: 403 });
      }
    }

    let totalMarks = 0;
    let obtainedMarks = 0;
    const evaluated = [];

    for (const problem of test.problems) {
      totalMarks += problem.marks || 0;
      const ans = answers.find((a: any) => a.problemId === problem.problemId);
      const code = ans?.code || '';
      const language = ans?.language || problem.language;

      const testCases = problem.testCases || [];
      const totalCount = testCases.length;
      let passedCount = 0;
      let verdict = 'Not Attempted';
      let runtimeMs: number | null = null;
      let memoryKb: number | null = null;
      let compileError: string | null = null;
      let cases: any[] = [];

      if (code.trim() && totalCount > 0) {
        const result = await runTestCases(language, code, testCases);
        passedCount  = result.passedCount;
        verdict      = result.verdict;
        runtimeMs    = result.runtimeMs;
        memoryKb     = result.memoryKb;
        compileError = result.compileError ? clip(result.compileError) : null;
        cases = result.details.map((d, i) => {
          const hidden = !!testCases[i].hidden;
          const base = { verdict: d.verdict, hidden, timeMs: d.timeMs, memoryKb: d.memoryKb };
          if (hidden) return base;
          return {
            ...base,
            input:          clip(testCases[i].input || ''),
            expectedOutput: clip(testCases[i].expectedOutput || ''),
            output:         clip(d.output || ''),
            error:          d.error ? clip(d.error) : undefined,
            mismatch:       d.mismatch || undefined,
          };
        });
      }

      const marksAwarded = totalCount > 0 ? Math.round((passedCount / totalCount) * (problem.marks || 0)) : 0;
      obtainedMarks += marksAwarded;

      evaluated.push({
        problemId: problem.problemId,
        code, language, passedCount, totalCount, marksAwarded,
        verdict, runtimeMs, memoryKb, compileError, cases,
      });
    }

    const submission = await CodingTestSubmission.findOneAndUpdate(
      { testId: id, studentId },
      {
        testId: id, studentId, studentName, rollNumber, program, year, section,
        answers: evaluated, totalMarks, obtainedMarks, submittedAt: new Date(),
      },
      { upsert: true, new: true }
    );

    return NextResponse.json(submission, { status: 201 });
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
