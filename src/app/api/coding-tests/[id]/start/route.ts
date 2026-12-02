import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/mongodb';
import { CodingTest } from '@/lib/models/CodingTest';
import { CodingTestAttempt } from '@/lib/models/CodingTestAttempt';
import { CodingTestSubmission } from '@/lib/models/CodingTestSubmission';
import { getTestWindow } from '@/lib/coding-test-window';

// POST /api/coding-tests/[id]/start — records the student's start time on the server
// (first call only) and returns the remaining seconds, capped by the test deadline.
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    await connectDB();
    const { id } = await params;
    const { studentId, tzOffsetMins } = await request.json();
    if (!studentId) return NextResponse.json({ error: 'studentId is required' }, { status: 400 });

    const test = await CodingTest.findById(id).lean() as any;
    if (!test) return NextResponse.json({ error: 'Test not found' }, { status: 404 });

    if (await CodingTestSubmission.exists({ testId: id, studentId })) {
      return NextResponse.json({ error: 'Already submitted' }, { status: 409 });
    }

    const now = Date.now();
    const { opensAt, closesAt } = getTestWindow(test, Number(tzOffsetMins) || 0);

    if (opensAt && now < opensAt) {
      return NextResponse.json(
        { error: 'This test has not started yet.', code: 'NOT_STARTED', opensAt },
        { status: 403 }
      );
    }

    // Keep the original startedAt on repeat calls (refresh / re-open).
    const attempt = await CodingTestAttempt.findOneAndUpdate(
      { testId: id, studentId },
      { $setOnInsert: { testId: id, studentId, startedAt: new Date(now) } },
      { upsert: true, new: true }
    ) as any;

    const endsAt = Math.min(
      attempt.startedAt.getTime() + (test.durationMins || 0) * 60_000,
      closesAt ?? Infinity,
    );
    const secondsLeft = Math.max(0, Math.floor((endsAt - now) / 1000));

    return NextResponse.json({ startedAt: attempt.startedAt, endsAt, secondsLeft, serverNow: now });
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
