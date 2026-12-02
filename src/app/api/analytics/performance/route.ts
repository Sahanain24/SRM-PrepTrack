import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/mongodb';
import { AptitudeResult } from '@/lib/models/AptitudeResult';
import { ExamResult } from '@/lib/models/ExamResult';
import { CodingTestSubmission } from '@/lib/models/CodingTestSubmission';
import { User } from '@/lib/models/User';

// Pass mark used across all dashboards ("below 60%" = at risk)
const PASS_MARK = 60;

// Joins the owning user (id stored as ObjectId or string) and keeps only active students,
// so every figure here tallies with the dashboards' "Total Students" count.
const withActiveStudent = (idField: string) => [
  { $addFields: { _uid: { $convert: { input: `$${idField}`, to: 'objectId', onError: null, onNull: null } } } },
  { $lookup: { from: 'users', localField: '_uid', foreignField: '_id', as: 'user' } },
  { $unwind: { path: '$user', preserveNullAndEmptyArrays: false } },
  { $match: { 'user.role': 'student', 'user.isActive': true } },
];

const CODING_PCT = { $multiply: [{ $divide: ['$obtainedMarks', '$totalMarks'] }, 100] };

const pctGroup = (key: any) => ({
  $group: { _id: key, avg: { $avg: '$percentage' }, count: { $sum: 1 }, students: { $addToSet: '$user._id' } },
});
const codingGroup = (key: any) => ({
  $group: {
    _id: key, avg: { $avg: CODING_PCT }, count: { $sum: 1 },
    correct: { $sum: { $cond: [{ $gt: ['$obtainedMarks', 0] }, 1, 0] } },
    students: { $addToSet: '$user._id' },
  },
});

type GroupRow = { _id: any; avg: number; count: number; correct?: number; students: any[] };

// Combines per-key exam / aptitude / coding groups. Exam and aptitude are kept separate
// (examAvg is exam results only); `students` is the number of distinct students across all three.
function buildBreakdown(
  exam: GroupRow[], apt: GroupRow[], coding: GroupRow[],
  keyOf: (id: any) => string | null,
  makeBase: (id: any) => Record<string, any>,
) {
  const map: Record<string, any> = {};
  const entry = (r: GroupRow) => {
    const key = keyOf(r._id);
    if (!key) return null;
    if (!map[key]) {
      map[key] = {
        ...makeBase(r._id),
        examAvg: 0, examAttempts: 0,
        aptitudeAvg: 0, aptitudeAttempts: 0,
        codingAvg: 0, codingSubmissions: 0, codingCorrect: 0,
        _students: new Set<string>(),
      };
    }
    r.students.forEach(s => map[key]._students.add(String(s)));
    return map[key];
  };
  exam.forEach(r => { const e = entry(r); if (e) { e.examAvg = Math.round(r.avg || 0); e.examAttempts = r.count; } });
  apt.forEach(r => { const e = entry(r); if (e) { e.aptitudeAvg = Math.round(r.avg || 0); e.aptitudeAttempts = r.count; } });
  coding.forEach(r => {
    const e = entry(r);
    if (e) { e.codingAvg = Math.round(r.avg || 0); e.codingSubmissions = r.count; e.codingCorrect = r.correct || 0; }
  });
  return Object.values(map).map(({ _students, ...rest }) => ({ ...rest, students: _students.size }));
}

export async function GET(request: NextRequest) {
  try {
    await connectDB();

    const teacherId = request.nextUrl.searchParams.get('teacherId');
    let studentIds: any[] | null = null;

    if (teacherId) {
      const teacher = await User.findById(teacherId).lean() as any;
      const programs    = teacher?.assignedPrograms    || [];
      const departments = teacher?.assignedDepartments || [];
      if (programs.length || departments.length) {
        const students = await User.find({
          role: 'student',
          $or: [
            ...(programs.length    ? [{ program: { $in: programs } }]       : []),
            ...(departments.length ? [{ department: { $in: departments } }] : []),
          ],
        }).select('_id').lean();
        if (students.length > 0) studentIds = students.map((s: any) => s._id);
      }
    }

    // Ids may be stored as ObjectId or string — match both forms
    const scope = (field: string) => studentIds
      ? [{ $match: { [field]: { $in: [...studentIds, ...studentIds.map(id => id.toString())] } } }]
      : [];
    const EXAM   = [...scope('userId'),    ...withActiveStudent('userId')];
    const APT    = [...scope('userId'),    ...withActiveStudent('userId')];
    const CODING = [...scope('studentId'), { $match: { totalMarks: { $gt: 0 } } }, ...withActiveStudent('studentId')];

    // ── Overview ──────────────────────────────────────────────────────────────
    const [examAgg, aptAgg, firstAttemptAgg, codingAgg, studentPassAgg] = await Promise.all([
      ExamResult.aggregate([
        ...EXAM,
        { $group: { _id: null, avg: { $avg: '$percentage' }, count: { $sum: 1 }, pass: { $sum: { $cond: [{ $gte: ['$percentage', PASS_MARK] }, 1, 0] } } } },
      ]),
      AptitudeResult.aggregate([
        ...APT,
        { $group: { _id: null, avg: { $avg: '$percentage' }, count: { $sum: 1 } } },
      ]),
      ExamResult.aggregate([
        ...EXAM,
        { $sort: { date: 1, createdAt: 1 } },
        { $group: { _id: { userId: '$userId', courseId: '$courseId' }, firstPct: { $first: '$percentage' } } },
        { $group: { _id: null, avgFirstAttempt: { $avg: '$firstPct' } } },
      ]),
      CodingTestSubmission.aggregate([
        ...CODING,
        { $group: { _id: null, avgPct: { $avg: CODING_PCT }, totalSubmissions: { $sum: 1 } } },
      ]),
      ExamResult.aggregate([
        ...EXAM,
        { $group: { _id: '$userId', bestPct: { $max: '$percentage' } } },
        { $facet: {
          all:    [{ $count: 'n' }],
          passed: [{ $match: { bestPct: { $gte: PASS_MARK } } }, { $count: 'n' }],
        }},
      ]),
    ]);

    const ex = examAgg[0]         || {};
    const a  = aptAgg[0]          || {};
    const fe = firstAttemptAgg[0] || {};
    const c  = codingAgg[0]       || {};
    const sp = studentPassAgg[0]  || {};

    const overview = {
      examAvgAll:             Math.round(ex.avg || 0),
      examAvgFirstAttempt:    Math.round(fe.avgFirstAttempt || 0),
      examTotalAttempts:      ex.count || 0,
      examPassRate:           ex.count ? Math.round((ex.pass || 0) / ex.count * 100) : 0,
      aptitudeAvg:            Math.round(a.avg || 0),
      aptitudeAttempts:       a.count || 0,
      studentsAttempted:      sp.all?.[0]?.n    || 0,
      studentsPassed:         sp.passed?.[0]?.n || 0,
      codingAvg:              Math.round(c.avgPct || 0),
      codingTotalSubmissions: c.totalSubmissions || 0,
    };

    // ── Program-wise ──────────────────────────────────────────────────────────
    const progKey = { $ifNull: ['$user.program', ''] };
    const [examByProg, aptByProg, codingByProg] = await Promise.all([
      ExamResult.aggregate([...EXAM, pctGroup(progKey)]),
      AptitudeResult.aggregate([...APT, pctGroup(progKey)]),
      CodingTestSubmission.aggregate([...CODING, codingGroup(progKey)]),
    ]);
    const byProgram = buildBreakdown(examByProg, aptByProg, codingByProg,
      id => (id && id !== 'Unknown' ? String(id) : null),
      id => ({ program: id }),
    ).sort((x: any, y: any) => String(x.program).localeCompare(String(y.program)));

    // ── Batch-wise ────────────────────────────────────────────────────────────
    const batchFilter = { $match: { 'user.batch': { $exists: true, $ne: '' } } };
    const [examByBatch, aptByBatch, codingByBatch] = await Promise.all([
      ExamResult.aggregate([...EXAM, batchFilter, pctGroup('$user.batch')]),
      AptitudeResult.aggregate([...APT, batchFilter, pctGroup('$user.batch')]),
      CodingTestSubmission.aggregate([...CODING, batchFilter, codingGroup('$user.batch')]),
    ]);
    const byBatch = buildBreakdown(examByBatch, aptByBatch, codingByBatch,
      id => (id ? String(id) : null),
      id => ({ batch: id }),
    ).sort((x: any, y: any) => String(x.batch).localeCompare(String(y.batch)));

    // ── Section-wise ──────────────────────────────────────────────────────────
    const secFilter = { $match: { 'user.section': { $exists: true, $ne: '' } } };
    const secKey    = { program: { $ifNull: ['$user.program', '—'] }, year: { $ifNull: ['$user.year', 0] }, section: '$user.section' };
    const [examBySec, aptBySec, codingBySec] = await Promise.all([
      ExamResult.aggregate([...EXAM, secFilter, pctGroup(secKey)]),
      AptitudeResult.aggregate([...APT, secFilter, pctGroup(secKey)]),
      CodingTestSubmission.aggregate([...CODING, secFilter, codingGroup(secKey)]),
    ]);
    const bySection = buildBreakdown(examBySec, aptBySec, codingBySec,
      id => `${id?.program}|${id?.year}|${id?.section}`,
      id => ({ program: id?.program || '—', year: id?.year || '—', section: id?.section || '—' }),
    ).sort((x: any, y: any) =>
      String(x.program).localeCompare(String(y.program)) || (Number(x.year) - Number(y.year)) || String(x.section).localeCompare(String(y.section))
    );

    // ── Attempt-wise (from ExamResult — AI scheduled tests) ──────────────────
    const attemptSeries = await ExamResult.aggregate([
      ...EXAM,
      { $sort: { date: 1, createdAt: 1 } },
      { $group: { _id: { userId: '$userId', courseId: '$courseId' }, percentages: { $push: '$percentage' } } },
      { $unwind: { path: '$percentages', includeArrayIndex: 'attemptIdx' } },
      { $group: { _id: '$attemptIdx', avgPercentage: { $avg: '$percentages' }, count: { $sum: 1 } } },
      { $sort: { _id: 1 } },
      { $limit: 5 },
    ]);
    const attemptComparison = attemptSeries.map((r: any) => ({
      attempt:       Number(r._id) + 1,
      avgPercentage: Math.round(r.avgPercentage || 0),
      count:         r.count,
    }));

    return NextResponse.json({ overview, byProgram, byBatch, bySection, attemptComparison });
  } catch (error) {
    console.error('Analytics performance GET error:', error);
    return NextResponse.json({ error: 'Failed to fetch performance analytics' }, { status: 500 });
  }
}
