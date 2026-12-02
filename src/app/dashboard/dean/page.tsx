'use client';

import { useEffect, useState, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { getCurrentUser } from '@/lib/mock-db';
import * as XLSX from 'xlsx';
import { format } from 'date-fns';
import {
  Users, Trophy, Brain, Code2, BarChart2, Target,
  Download, RefreshCw, AlertTriangle, TrendingUp, GraduationCap, X, Mic,
} from 'lucide-react';
import {
  RadialBarChart, RadialBar, ResponsiveContainer, Tooltip,
  PieChart, Pie, Cell,
  BarChart, Bar, XAxis, YAxis, CartesianGrid,
  AreaChart, Area,
  Legend,
} from 'recharts';
import { AITestComparison } from '@/components/dashboard/AITestComparison';

const PALETTE = ['#6366f1','#f59e0b','#10b981','#f43f5e','#14b8a6','#f97316','#06b6d4','#84cc16'];

function pctColor(p: number) {
  return p >= 70 ? '#10b981' : p >= 50 ? '#f59e0b' : '#ef4444';
}

function KpiCard({ label, value, icon: Icon, color }: { label: string; value: string | number; icon: any; color: string }) {
  return (
    <Card className="border-slate-200 shadow-sm">
      <CardContent className="pt-4 pb-4 flex flex-col items-center text-center gap-2">
        <div className={`p-2.5 rounded-2xl ${color}`}><Icon className="h-5 w-5" /></div>
        <p className="text-2xl font-black text-slate-900 leading-none">{value}</p>
        <p className="text-xs text-slate-500">{label}</p>
      </CardContent>
    </Card>
  );
}

interface DrillData {
  title: string;
  subtitle?: string;
  columns: string[];
  rows: (string | number)[][];
}

function DrillModal({ data, onClose }: { data: DrillData; onClose: () => void }) {
  const downloadXlsx = () => {
    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.aoa_to_sheet([data.columns, ...data.rows]);
    ws['!cols'] = data.columns.map(() => ({ wch: 20 }));
    XLSX.utils.book_append_sheet(wb, ws, 'Report');
    XLSX.writeFile(wb, `${data.title.replace(/[^a-zA-Z0-9 ]/g, '').trim()}_${format(new Date(), 'yyyy-MM-dd')}.xlsx`);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={onClose} />
      <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-2xl max-h-[80vh] flex flex-col">
        <div className="flex items-start justify-between p-5 border-b border-slate-100">
          <div>
            <h2 className="text-base font-bold text-slate-900">{data.title}</h2>
            {data.subtitle && <p className="text-xs text-slate-500 mt-0.5">{data.subtitle}</p>}
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500 transition-colors">
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="overflow-auto flex-1 p-5">
          {data.rows.length === 0
            ? <p className="text-slate-400 text-sm text-center py-8">No detailed records available.</p>
            : (
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-slate-200">
                    {data.columns.map(c => (
                      <th key={c} className="text-left py-2 px-3 font-semibold text-slate-500">{c}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {data.rows.map((row, i) => (
                    <tr key={i} className={`border-b border-slate-50 ${i % 2 === 0 ? '' : 'bg-slate-50/50'}`}>
                      {row.map((cell, j) => (
                        <td key={j} className="py-2 px-3 text-slate-700">{cell}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
        </div>
        <div className="px-5 py-3 border-t border-slate-100 flex justify-between items-center">
          <span className="text-xs text-slate-400">{data.rows.length} record{data.rows.length !== 1 ? 's' : ''}</span>
          <div className="flex items-center gap-2">
            {data.rows.length > 0 && (
              <Button size="sm" onClick={downloadXlsx}
                className="bg-green-600 hover:bg-green-700 text-white rounded-xl flex items-center gap-1.5">
                <Download className="h-3.5 w-3.5" /> Download Report
              </Button>
            )}
            <Button size="sm" variant="outline" onClick={onClose} className="rounded-xl">Close</Button>
          </div>
        </div>
      </div>
    </div>
  );
}

function DonutChart({ data, total, label, onSliceClick, colors }: {
  data: { name: string; value: number }[];
  total: number;
  label: string;
  onSliceClick?: (entry: { name: string; value: number }) => void;
  colors?: string[];
}) {
  const palette = colors ?? PALETTE;
  const [mounted, setMounted] = useState(false);
  useEffect(() => { setMounted(true); }, []);
  if (!mounted) return <div className="relative h-48 flex items-center justify-center text-slate-300 text-xs">Loading chart…</div>;
  return (
    <div className="relative h-48">
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie data={data} cx="50%" cy="50%" innerRadius={58} outerRadius={80}
            dataKey="value" startAngle={90} endAngle={-270} paddingAngle={2}
            onClick={onSliceClick ? (entry) => onSliceClick(entry) : undefined}
            style={onSliceClick ? { cursor: 'pointer' } : undefined}>
            {data.map((_, i) => <Cell key={i} fill={palette[i % palette.length]} />)}
          </Pie>
          <Tooltip formatter={(v: any) => [`${v}`, '']} contentStyle={{ fontSize: 11, borderRadius: 8 }} />
        </PieChart>
      </ResponsiveContainer>
      <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
        <p className="text-2xl font-black text-slate-900">{total}</p>
        <p className="text-xs text-slate-500">{label}</p>
      </div>
    </div>
  );
}

// Programs that belong to the Computer Science department
const CS_PROGRAMS = new Set(['BCA','BCA(DS)','BSc CS','MSc CS','MSc IT','MSc(ADS)','MCA','MCA GenAI']);

export default function DeanDashboard() {
  const router = useRouter();
  const [chartsMounted, setChartsMounted] = useState(false);
  useEffect(() => { setChartsMounted(true); }, []);
  const [currentUser, setCurrentUser_] = useState<any>(null);
  const [summary, setSummary]         = useState<any>(null);
  const [heatmap, setHeatmap]         = useState<any[]>([]);
  const [aspirations, setAspirations] = useState<any[]>([]);
  const [training, setTraining]       = useState<any[]>([]);
  const [codingTests, setCodingTests] = useState<any[]>([]);
  const [loading, setLoading]         = useState(true);
  // Raw, institution-wide data — scoped to the viewer's visible students before any figure is derived
  const [rawExamResults, setExamResults]             = useState<any[]>([]);
  const [rawCodingSubmissions, setCodingSubmissions] = useState<any[]>([]);
  const [students, setStudents]                      = useState<any[]>([]);
  const [rawCommHistory, setCommHistory]             = useState<any[]>([]);
  const [rawAptitudeResults, setAptitudeResults]     = useState<any[]>([]);
  const [drill, setDrill]                   = useState<DrillData | null>(null);

  const openDrill = useCallback((data: DrillData) => setDrill(data), []);

  useEffect(() => {
    const user = getCurrentUser();
    if (!user) { router.push('/auth'); return; }
    const allowed = ['dean','deputy_dean','pro_vc','hod','admin'];
    if (!allowed.includes((user as any).role)) { router.push('/dashboard'); return; }
    setCurrentUser_(user as any);
    loadAll(user);
  }, [router]);

  const loadAll = async (user: any = currentUser) => {
    setLoading(true);
    try {
      const isCSHODUser = user?.role === 'hod' && user?.department === 'Computer Science';
      const progQS = isCSHODUser ? `&programs=${encodeURIComponent([...CS_PROGRAMS].join(','))}` : '';
      const [s, h, a, t, ct, exam, stud, comm, aptitude] = await Promise.all([
        fetch('/api/analytics?type=summary').then(r => r.json()),
        fetch(`/api/analytics?type=skill-heatmap${progQS}`).then(r => r.json()),
        fetch(`/api/analytics?type=career-aspirations${progQS}`).then(r => r.json()),
        fetch(`/api/analytics?type=training-demand${progQS}`).then(r => r.json()),
        fetch('/api/coding-tests').then(r => r.json()),
        fetch('/api/exam-results').then(r => r.json()),
        fetch('/api/users?role=student').then(r => r.json()),
        fetch('/api/communication-history').then(r => r.json()).catch(() => []),
        fetch('/api/aptitude-results').then(r => r.json()).catch(() => []),
      ]);
      setSummary(s);
      setHeatmap(Array.isArray(h) ? h : []);
      setAspirations(Array.isArray(a) ? a : []);
      setTraining(Array.isArray(t) ? t : []);
      const tests = Array.isArray(ct) ? ct : [];
      setCodingTests(tests);
      setExamResults(Array.isArray(exam) ? exam : []);
      setStudents(Array.isArray(stud) ? stud : []);
      setCommHistory(Array.isArray(comm) ? comm : []);
      setAptitudeResults(Array.isArray(aptitude) ? aptitude : []);
      const allSubs = (await Promise.all(
        tests.map((test: any) =>
          fetch(`/api/coding-tests/${test._id}/results`).then(r => r.json()).then(
            (subs: any[]) => (Array.isArray(subs) ? subs.map(s => ({ ...s, testTitle: test.title })) : [])
          ).catch(() => [])
        )
      )).flat();
      setCodingSubmissions(allSubs);
    } catch (e) { console.error(e); }
    finally { setLoading(false); }
  };

  if (loading) return (
    <div className="flex items-center justify-center min-h-[60vh]">
      <div className="animate-spin rounded-full h-10 w-10 border-4 border-indigo-500 border-t-transparent" />
    </div>
  );

  // ── HOD department filter ──
  const isHOD    = currentUser?.role === 'hod';
  const hodDept  = currentUser?.department || '';
  const isCSHOD  = isHOD && hodDept === 'Computer Science';
  const isCDCHOD = isHOD && hodDept === 'CDC';

  // CS HOD sees only CS-program students; CDC HOD & dean/others see all (active) students
  const visibleStudents = isCSHOD
    ? students.filter(s => CS_PROGRAMS.has(s.program))
    : students;

  // Every dataset is scoped to the visible students (matched by id), so all figures on the page
  // tally with "Total Students" and with each other.
  const idOf = (v: any): string => String(v?._id ?? v ?? '');
  const studentById = new Map<string, any>(visibleStudents.map((s: any) => [idOf(s._id), s]));
  const examResults       = rawExamResults.filter((r: any) => studentById.has(idOf(r.userId)));
  const aptitudeResults   = rawAptitudeResults.filter((r: any) => studentById.has(idOf(r.userId)));
  const codingSubmissions = rawCodingSubmissions.filter((r: any) => r.totalMarks > 0 && studentById.has(idOf(r.studentId)));
  const commHistory       = rawCommHistory.filter((h: any) => studentById.has(idOf(h.userId)));

  const avgOf = (vals: number[]) => vals.length ? Math.round(vals.reduce((a, v) => a + v, 0) / vals.length) : 0;
  const codingPct = (r: any) => r.totalMarks > 0 ? (r.obtainedMarks / r.totalMarks) * 100 : 0;
  const stuOf = (id: any) => studentById.get(idOf(id)) || {};

  // ── Headline KPIs ──
  const assessedIds    = new Set<string>(summary?.assessedUserIds || []);
  const totalStudents  = visibleStudents.length;
  const assessedCount  = visibleStudents.filter((s: any) => assessedIds.has(idOf(s._id))).length;
  const completionRate = totalStudents ? Math.round((assessedCount / totalStudents) * 100) : 0;
  const examAvgAll     = avgOf(examResults.map((r: any) => r.percentage || 0));
  const codingAvg      = avgOf(codingSubmissions.map(codingPct));

  // Attempt series per student per exam (chronological) — first-attempt avg + trend chart
  const attemptsByKey = new Map<string, number[]>();
  [...examResults]
    .sort((a: any, b: any) => new Date(a.date || a.createdAt || 0).getTime() - new Date(b.date || b.createdAt || 0).getTime())
    .forEach((r: any) => {
      const key = `${idOf(r.userId)}|${r.courseId}`;
      attemptsByKey.set(key, [...(attemptsByKey.get(key) || []), r.percentage || 0]);
    });
  const examAvgFirstAttempt = avgOf([...attemptsByKey.values()].map(a => a[0]));

  // ── Derived chart data ──
  const attemptChartData = [1, 2, 3, 4, 5].map(n => {
    const vals = [...attemptsByKey.values()].filter(a => a.length >= n).map(a => a[n - 1]);
    return { name: `Attempt ${n}`, avg: avgOf(vals), records: vals.length };
  }).filter(d => d.records > 0);

  // Enrolled students + exam/coding scores grouped by a student attribute (program, batch…)
  const groupStats = (keyOfStudent: (s: any) => string) => {
    const map = new Map<string, { students: number; exam: number[]; coding: number[] }>();
    const get = (k: string) => {
      if (!map.has(k)) map.set(k, { students: 0, exam: [], coding: [] });
      return map.get(k)!;
    };
    visibleStudents.forEach((s: any) => { get(keyOfStudent(s)).students += 1; });
    examResults.forEach((r: any) => get(keyOfStudent(stuOf(r.userId))).exam.push(r.percentage || 0));
    codingSubmissions.forEach((r: any) => get(keyOfStudent(stuOf(r.studentId))).coding.push(codingPct(r)));
    return map;
  };

  const programOf = (s: any) => s.program || 'Unassigned';
  const programChartData = Array.from(groupStats(programOf).entries())
    .map(([name, d]) => ({
      name,
      students: d.students,
      exam: avgOf(d.exam), examCount: d.exam.length,
      coding: avgOf(d.coding), codingCount: d.coding.length,
    }))
    .sort((a, b) => a.name.localeCompare(b.name));
  // Only programs that actually have results — a 0% slice for "no attempts" would be misleading
  const programExamData   = programChartData.filter(p => p.examCount > 0);
  const programCodingData = programChartData.filter(p => p.codingCount > 0);

  const batchChartData = Array.from(groupStats((s: any) => s.batch || '').entries())
    .filter(([name, d]) => name && (d.exam.length || d.coding.length))
    .map(([name, d]) => ({
      name,
      exam: avgOf(d.exam), examCount: d.exam.length,
      coding: avgOf(d.coding), codingCount: d.coding.length,
    }))
    .sort((a, b) => a.name.localeCompare(b.name));

  const aspirationData = aspirations.map((a: any) => ({
    name: a._id,
    value: a.count,
  }));

  const trainingData = training.slice(0, 7).map((t: any) => ({
    name: t._id,
    value: t.count,
  }));

  // Skill radar data — flatten heatmap by skill across all programs
  const SKILL_KEYS = [
    { key: 'communication',        label: 'Comm.' },
    { key: 'problemSolving',        label: 'Problem' },
    { key: 'technical',             label: 'Technical' },
    { key: 'teamwork',              label: 'Teamwork' },
    { key: 'timeManagement',        label: 'Time Mgmt' },
    { key: 'leadership',            label: 'Leadership' },
    { key: 'criticalThinking',      label: 'Critical' },
    { key: 'emotionalIntelligence', label: 'Emotional' },
    { key: 'industryReadiness',     label: 'Industry' },
  ];

  const skillAvgData = SKILL_KEYS.map(sk => {
    const vals = heatmap.map(row => row[sk.key]).filter(Boolean);
    const avg = vals.length ? vals.reduce((a: number, b: number) => a + b, 0) / vals.length : 0;
    return { skill: sk.label, avg: +avg.toFixed(1), pct: Math.round((avg / 5) * 100) };
  });

  // Skill gap: compute exam gaps
  const examGapMap = new Map<string, { sum: number; count: number; weak: number }>();
  examResults.forEach((r: any) => {
    const subj = r.subjectName || r.courseName || 'Unknown';
    const e = examGapMap.get(subj) ?? { sum: 0, count: 0, weak: 0 };
    e.sum += r.percentage || 0; e.count += 1;
    if ((r.percentage || 0) < 60) e.weak += 1;
    examGapMap.set(subj, e);
  });
  const examGapData = Array.from(examGapMap.entries())
    .map(([subj, d]) => ({ name: subj, avg: Math.round(d.sum / d.count), weak: d.weak }))
    .sort((a, b) => a.avg - b.avg);

  const codingGapMap = new Map<string, { sum: number; count: number; weak: number }>();
  codingSubmissions.forEach((r: any) => {
    if (!r.testTitle) return;
    const pct = codingPct(r);
    const e = codingGapMap.get(r.testTitle) ?? { sum: 0, count: 0, weak: 0 };
    e.sum += pct; e.count += 1;
    if (pct < 60) e.weak += 1;
    codingGapMap.set(r.testTitle, e);
  });
  const codingGapData = Array.from(codingGapMap.entries())
    .map(([title, d]) => ({ name: title, avg: Math.round(d.sum / d.count), weak: d.weak }))
    .sort((a, b) => a.avg - b.avg);

  const classLabel = (s: any) => {
    const prog = s.program || '';
    const year = s.year    || s.class || '';
    if (prog && year) return `${prog} - Year ${year}`;
    if (prog)         return prog;
    if (year)         return `Year ${year}`;
    return '—';
  };

  // ── Aptitude analysis ──────────────────────────────────────────────────────
  const APTITUDE_CATEGORIES: Record<string, string[]> = {
    Quantitative: ['Time & Work','Time, Speed & Distance','Pipes & Cisterns','Profit & Loss',
      'Percentages','Ratio & Proportion','Simple & Compound Interest','Averages',
      'Number Systems','Permutation & Combination','Probability'],
    Logical: ['Blood Relations','Seating Arrangements','Syllogisms','Coding & Decoding',
      'Direction Sense','Number Series','Analogies','Statement & Conclusion',
      'Puzzles','Input-Output'],
    Verbal: ['Reading Comprehension','Sentence Completion','Error Spotting',
      'Para Jumbles','Synonyms & Antonyms','Idioms & Phrases','Cloze Test',
      'Fill in the Blanks'],
    'Data Interpretation': ['Bar Charts','Pie Charts','Line Graphs','Tables & Caselets'],
  };
  const topicToCategory = new Map<string, string>();
  Object.entries(APTITUDE_CATEGORIES).forEach(([cat, topics]) =>
    topics.forEach(t => topicToCategory.set(t, cat))
  );

  // Per-category aggregation
  const aptCatMap = new Map<string, { sum: number; count: number; weak: number; results: any[] }>();
  aptitudeResults.forEach((r: any) => {
    const cat = topicToCategory.get(r.topic) || 'Other';
    const e = aptCatMap.get(cat) ?? { sum: 0, count: 0, weak: 0, results: [] };
    e.sum += r.percentage || 0; e.count += 1;
    if ((r.percentage || 0) < 60) e.weak += 1;
    e.results.push(r);
    aptCatMap.set(cat, e);
  });
  const aptCategoryData = Array.from(aptCatMap.entries()).map(([cat, d]) => ({
    name: cat,
    avg: Math.round(d.sum / d.count),
    count: d.count,
    weak: d.weak,
    results: d.results,
  })).sort((a, b) => b.count - a.count);

  // Per-topic aggregation (for Logical & Verbal drill)
  const aptTopicMap = new Map<string, { sum: number; count: number; weak: number; results: any[] }>();
  aptitudeResults.forEach((r: any) => {
    const e = aptTopicMap.get(r.topic) ?? { sum: 0, count: 0, weak: 0, results: [] };
    e.sum += r.percentage || 0; e.count += 1;
    if ((r.percentage || 0) < 60) e.weak += 1;
    e.results.push(r);
    aptTopicMap.set(r.topic, e);
  });
  const aptTopicData = Array.from(aptTopicMap.entries()).map(([topic, d]) => ({
    name: topic,
    category: topicToCategory.get(topic) || 'Other',
    avg: Math.round(d.sum / d.count),
    count: d.count,
    weak: d.weak,
    results: d.results,
  })).sort((a, b) => a.avg - b.avg);

  const APT_RESULT_COLS = ['#', 'Name', 'Roll No', 'Topic', 'Category', 'Score', 'Total', '%', 'Date'];
  const aptResultRow = (r: any, idx: number) => {
    const stu = stuOf(r.userId);
    return [
      idx + 1,
      r.userName || '—',
      stu.rollNumber || '—',
      r.topic || '—',
      topicToCategory.get(r.topic) || 'Other',
      r.score ?? '—',
      r.total ?? '—',
      `${Math.round(r.percentage || 0)}%`,
      r.date ? format(new Date(r.date), 'dd/MM/yyyy') : '—',
    ];
  };

  // Technical exam results (all scheduled exam results — teacher-created tests)
  const TECH_RESULT_COLS = ['#', 'Name', 'Roll No', 'Class', 'Exam', 'Subject', 'Score', 'Total', '%', '1st Attempt', 'Date'];
  const techResultRow = (r: any, idx: number) => {
    const stu = stuOf(r.userId);
    return [
      idx + 1,
      r.userName || '—',
      stu.rollNumber || '—',
      classLabel(stu),
      r.courseName || '—',
      r.subjectName || '—',
      r.score ?? '—',
      r.total ?? '—',
      `${Math.round(r.percentage || 0)}%`,
      r.isFirstAttempt ? 'Yes' : 'No',
      r.date ? format(new Date(r.date), 'dd/MM/yyyy') : '—',
    ];
  };

  // Per-subject aggregation for technical
  const techSubjectMap = new Map<string, { sum: number; count: number; weak: number; results: any[] }>();
  examResults.forEach((r: any) => {
    const key = r.subjectName || r.courseName || 'Unknown';
    const e = techSubjectMap.get(key) ?? { sum: 0, count: 0, weak: 0, results: [] };
    e.sum += r.percentage || 0; e.count += 1;
    if ((r.percentage || 0) < 60) e.weak += 1;
    e.results.push(r);
    techSubjectMap.set(key, e);
  });
  const techSubjectData = Array.from(techSubjectMap.entries()).map(([subj, d]) => ({
    name: subj,
    avg: Math.round(d.sum / d.count),
    count: d.count,
    weak: d.weak,
    results: d.results,
  })).sort((a, b) => a.avg - b.avg);

  // Completion donut
  const assessedStudents = visibleStudents.filter((s: any) => assessedIds.has(idOf(s._id)));
  const pendingStudents  = visibleStudents.filter((s: any) => !assessedIds.has(idOf(s._id)));
  const completionDonut = summary ? [
    { name: 'Assessed', value: assessedStudents.length },
    { name: 'Pending',  value: pendingStudents.length },
  ] : [];

  // Additional lookup helpers for drill-down
  const studentByBatch = (batch: string) => visibleStudents.filter((s: any) => s.batch === batch);
  const examsBySubject = (subj: string) => examResults.filter((r: any) => (r.subjectName || r.courseName || 'Unknown') === subj);
  const codingByTest   = (title: string) => codingSubmissions.filter((r: any) => r.testTitle === title);

  const STUDENT_COLS = ['#', 'Name', 'Roll No', 'Class', 'Section'];
  const studentRow = (s: any, idx: number) => [
    idx + 1,
    s.name       || '—',
    s.rollNumber || '—',
    classLabel(s),
    s.section    || '—',
  ];

  const EXAM_COLS   = ['#', 'Name', 'Roll No', 'Class', 'Section', 'Subject', 'Marks', 'Total', '%', 'Date'];
  const examRow = (r: any, idx: number) => {
    const stu = stuOf(r.userId);
    return [
      idx + 1,
      r.userName         || '—',
      stu.rollNumber || r.rollNumber || '—',
      classLabel(stu),
      stu.section || '—',
      r.subjectName || r.courseName || '—',
      r.score ?? '—',
      r.total ?? '—',
      `${Math.round(r.percentage || 0)}%`,
      r.date ? format(new Date(r.date), 'dd/MM/yyyy') : '—',
    ];
  };

  const SPEECH_COLS = ['#', 'Name', 'Roll No', 'Class', 'Batch', 'Attempts', 'Clarity /10', 'Grammar /10', 'Confidence /10', 'Overall /100', 'Last Practice'];
  // Latest scored attempt per student; missing scores stay null so they never skew averages
  const speechByStudent = (() => {
    const map = new Map<string, any>();
    const sorted = [...commHistory].sort((a: any, b: any) =>
      new Date(a.date || a.createdAt || 0).getTime() - new Date(b.date || b.createdAt || 0).getTime()
    );
    sorted.forEach((h: any) => {
      if (h.clarityScore == null && h.overallScore == null) return;
      const userId = idOf(h.userId);
      const stu = stuOf(userId);
      const existing = map.get(userId);
      map.set(userId, {
        userId,
        name:       stu.name       || h.userId?.name || '—',
        rollNumber: stu.rollNumber || h.userId?.rollNumber || '—',
        program:    stu.program    || '—',
        year:       stu.year       || '—',
        batch:      stu.batch      || 'Unknown',
        attempts:   (existing?.attempts ?? 0) + 1,
        recentClarity:    h.clarityScore    ?? null,
        recentGrammar:    h.grammarScore    ?? null,
        recentConfidence: h.confidenceScore ?? null,
        recentOverall:    h.overallScore    ?? null,
        recentDate:       h.date || h.createdAt || '',
      });
    });
    return Array.from(map.values()).sort((a, b) =>
      new Date(b.recentDate).getTime() - new Date(a.recentDate).getTime()
    );
  })();
  const speechScored = speechByStudent.filter(s => s.recentOverall != null);
  const speechAvgOf = (key: 'recentOverall' | 'recentClarity' | 'recentGrammar' | 'recentConfidence') =>
    avgOf(speechByStudent.map(s => s[key]).filter((v: any) => v != null));

  const speechRow = (s: any, idx: number) => [
    idx + 1,
    s.name,
    s.rollNumber,
    s.program !== '—' && s.year !== '—' ? `${s.program} - Year ${s.year}` : s.program,
    s.batch,
    s.attempts,
    s.recentClarity    ?? '—',
    s.recentGrammar    ?? '—',
    s.recentConfidence ?? '—',
    s.recentOverall    ?? '—',
    s.recentDate ? format(new Date(s.recentDate), 'dd/MM/yyyy HH:mm') : '—',
  ];

  // Speech averages by batch (lowest first)
  const speechByBatch = (() => {
    const map = new Map<string, { sum: number; count: number }>();
    speechScored.forEach(s => {
      const e = map.get(s.batch) ?? { sum: 0, count: 0 };
      e.sum += s.recentOverall; e.count += 1;
      map.set(s.batch, e);
    });
    return Array.from(map.entries()).map(([batch, d]) => ({
      batch,
      avg: Math.round(d.sum / d.count),
      count: d.count,
    })).sort((a, b) => a.avg - b.avg);
  })();

  const CODING_COLS = ['#', 'Name', 'Roll No', 'Class', 'Section', 'Test', 'Marks', 'Total', '%'];
  const codingRow = (r: any, idx: number) => {
    const stu = stuOf(r.studentId);
    return [
      idx + 1,
      r.studentName        || '—',
      stu.rollNumber || r.rollNumber || '—',
      classLabel(stu),
      stu.section || '—',
      r.testTitle          || '—',
      r.obtainedMarks      ?? '—',
      r.totalMarks         ?? '—',
      `${Math.round(codingPct(r))}%`,
    ];
  };

  const downloadReport = () => {
    const wb = XLSX.utils.book_new();
    const sumRows = [
      ['SRM Academic Excellence Platform — Strategic Report'],
      [`Generated: ${format(new Date(), 'dd/MM/yyyy HH:mm')}`], [],
      ['Metric', 'Value'],
      ['Total Students',                         totalStudents],
      ['Self-Assessments Done',                  assessedCount],
      ['Completion Rate (%)',                    completionRate],
      ['Technical Test Avg — All Attempts (%)',  examAvgAll],
      ['Technical Test Avg — First Attempt (%)', examAvgFirstAttempt],
      ['Total Technical Test Attempts',          examResults.length],
      ['Students Attempted Technical Tests',     new Set(examResults.map((r: any) => idOf(r.userId))).size],
      ['Aptitude Avg (%)',                       avgOf(aptitudeResults.map((r: any) => r.percentage || 0))],
      ['Aptitude Attempts',                      aptitudeResults.length],
      ['Coding Test Avg (%)',                    codingAvg],
      ['Coding Test Submissions',                codingSubmissions.length],
    ];
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(sumRows), 'Summary');
    if (examResults.length > 0) {
      const erRows = [['Student Name', 'Exam Title', 'Subject', 'Score', 'Total', 'Percentage (%)', 'Time (sec)', 'First Attempt', 'Date']];
      examResults.forEach((r: any) => erRows.push([r.userName, r.courseName, r.subjectName || '—', r.score, r.total, Math.round(r.percentage || 0), r.timeTaken || 0, r.isFirstAttempt ? 'Yes' : 'No', r.date ? format(new Date(r.date), 'dd/MM/yyyy') : '—']));
      XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(erRows), 'Technical Test Results');
    }
    if (speechByStudent.length > 0) {
      const spRows = [SPEECH_COLS, ...speechByStudent.map(speechRow)];
      XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(spRows), 'Speech Lab');
    }
    XLSX.writeFile(wb, `SRM_Strategic_Report_${format(new Date(), 'yyyy-MM-dd')}.xlsx`);
  };

  const CustomTooltip = ({ active, payload, label }: any) =>
    active && payload?.length ? (
      <div className="bg-white border border-slate-200 rounded-xl px-3 py-2 shadow-lg text-xs">
        <p className="font-semibold text-slate-700 mb-1">{label}</p>
        {payload.map((p: any) => (
          <p key={p.name} style={{ color: p.color }}>{p.name}: <strong>{p.value}%</strong></p>
        ))}
      </div>
    ) : null;

  return (
    <div className="space-y-5 pb-8">
      {drill && <DrillModal data={drill} onClose={() => setDrill(null)} />}
      {/* HOD scope banner */}
      {isHOD && (
        <div className={`flex items-center gap-3 px-4 py-3 rounded-xl border text-sm font-medium ${
          isCSHOD  ? 'bg-blue-50 border-blue-200 text-blue-800' :
          isCDCHOD ? 'bg-amber-50 border-amber-200 text-amber-800' :
                     'bg-slate-50 border-slate-200 text-slate-700'
        }`}>
          <GraduationCap className="h-4 w-4 flex-shrink-0" />
          <span>
            Logged in as <strong>HOD — {hodDept || 'Unknown Department'}</strong>.{' '}
            {isCSHOD  && `Showing data for Computer Science programs (${[...CS_PROGRAMS].join(', ')}).`}
            {isCDCHOD && 'Showing institution-wide data for Career Development Centre.'}
          </span>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-headline font-bold text-slate-900">
            {isCSHOD ? 'CS Department Dashboard' : isCDCHOD ? 'Career Development Centre Dashboard' : 'Strategic Dashboard'}
          </h1>
          <p className="text-slate-500 text-sm">
            {isCSHOD ? 'Computer Science department academic performance' : isCDCHOD ? 'Placement & career readiness overview' : 'Institution-wide academic performance at a glance'}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => loadAll()} className="gap-1.5 rounded-xl">
            <RefreshCw className="h-3.5 w-3.5" /> Refresh
          </Button>
          <Button onClick={downloadReport}
            className="bg-green-600 hover:bg-green-700 text-white rounded-xl flex items-center gap-2 shadow-sm">
            <Download className="h-4 w-4" /> Export Report
          </Button>
        </div>
      </div>

      {/* KPI strip */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        <KpiCard label="Total Students"     value={totalStudents}                icon={Users}        color="text-blue-600 bg-blue-50" />
        <KpiCard label="Completion Rate"    value={`${completionRate}%`}         icon={Target}       color="text-indigo-600 bg-indigo-50" />
        <KpiCard label="Exam Avg (1st try)" value={`${examAvgFirstAttempt}%`}    icon={Trophy}       color="text-amber-600 bg-amber-50" />
        <KpiCard label="Coding Avg"         value={`${codingAvg}%`}              icon={Code2}        color="text-emerald-600 bg-emerald-50" />
        <KpiCard label="Technical Test Attempts" value={examResults.length}      icon={TrendingUp}   color="text-violet-600 bg-violet-50" />
      </div>

      <Tabs defaultValue="overview" className="w-full">
        <TabsList className="mb-4 flex-wrap h-auto gap-1">
          <TabsTrigger value="overview"     className="flex items-center gap-1.5"><BarChart2 className="h-3.5 w-3.5" /> Overview</TabsTrigger>
          <TabsTrigger value="performance"  className="flex items-center gap-1.5"><Trophy className="h-3.5 w-3.5" /> Performance</TabsTrigger>
          <TabsTrigger value="insights"     className="flex items-center gap-1.5"><Brain className="h-3.5 w-3.5" /> Insights</TabsTrigger>
          <TabsTrigger value="skillgap"     className="flex items-center gap-1.5"><AlertTriangle className="h-3.5 w-3.5" /> Skill Gap</TabsTrigger>
          <TabsTrigger value="testanalysis" className="flex items-center gap-1.5"><Brain className="h-3.5 w-3.5" /> Test Analysis</TabsTrigger>
          <TabsTrigger value="speechlab"    className="flex items-center gap-1.5"><Mic className="h-3.5 w-3.5" /> Speech Lab</TabsTrigger>
        </TabsList>

        {/* ── Tab 1: Overview ── */}
        <TabsContent value="overview" className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {/* Assessment coverage donut */}
            <Card className="border-slate-200 shadow-sm">
              <CardHeader className="pb-1">
                <CardTitle className="text-sm font-semibold text-slate-700 flex items-center gap-2">
                  <Users className="h-4 w-4 text-indigo-500" /> Assessment Coverage
                </CardTitle>
              </CardHeader>
              <CardContent>
                {completionDonut.length > 0 ? (
                  <>
                    <DonutChart data={completionDonut} total={totalStudents} label="Students"
                      onSliceClick={(entry) => {
                        const list = entry.name === 'Assessed' ? assessedStudents : pendingStudents;
                        openDrill({
                          title: `${entry.name} Students`,
                          subtitle: `${list.length} students`,
                          columns: STUDENT_COLS,
                          rows: list.map(studentRow),
                        });
                      }}
                    />
                    <div className="flex justify-center gap-4 mt-2">
                      {completionDonut.map((d, i) => (
                        <div key={d.name} className="flex items-center gap-1.5 text-xs text-slate-600">
                          <span className="w-2.5 h-2.5 rounded-full inline-block" style={{ background: PALETTE[i] }} />
                          {d.name} ({d.value})
                        </div>
                      ))}
                    </div>
                  </>
                ) : <p className="text-slate-400 text-sm text-center py-10">No data yet.</p>}
              </CardContent>
            </Card>

            {/* Program student distribution donut */}
            <Card className="border-slate-200 shadow-sm">
              <CardHeader className="pb-1">
                <CardTitle className="text-sm font-semibold text-slate-700 flex items-center gap-2">
                  <GraduationCap className="h-4 w-4 text-violet-500" /> Students by Program
                </CardTitle>
              </CardHeader>
              <CardContent>
                {programChartData.length === 0
                  ? <p className="text-slate-400 text-sm text-center py-10">No data yet.</p>
                  : (
                    <>
                      <DonutChart
                        data={programChartData.map(p => ({ name: p.name, value: p.students }))}
                        total={totalStudents}
                        label="Students"
                        onSliceClick={(entry) => {
                          const list = visibleStudents.filter((s: any) => programOf(s) === entry.name);
                          openDrill({
                            title: `${entry.name} — Student List`,
                            subtitle: `${list.length} students enrolled`,
                            columns: STUDENT_COLS,
                            rows: list.map(studentRow),
                          });
                        }}
                      />
                      <div className="flex flex-wrap justify-center gap-x-3 gap-y-1.5 mt-2">
                        {programChartData.map((p, i) => (
                          <div key={p.name} className="flex items-center gap-1.5 text-xs text-slate-600">
                            <span className="w-2.5 h-2.5 rounded-full inline-block" style={{ background: PALETTE[i % PALETTE.length] }} />
                            {p.name} ({p.students})
                          </div>
                        ))}
                      </div>
                    </>
                  )}
              </CardContent>
            </Card>

            {/* Attempt trend area */}
            <Card className="border-slate-200 shadow-sm">
              <CardHeader className="pb-1">
                <CardTitle className="text-sm font-semibold text-slate-700 flex items-center gap-2">
                  <TrendingUp className="h-4 w-4 text-indigo-500" /> Score Trend by Attempt
                </CardTitle>
              </CardHeader>
              <CardContent>
                {attemptChartData.length === 0
                  ? <p className="text-slate-400 text-sm text-center py-10">No attempt data yet.</p>
                  : chartsMounted && (
                    <ResponsiveContainer width="100%" height={180}>
                      <AreaChart data={attemptChartData} margin={{ top: 8, right: 8, left: -24, bottom: 0 }}
                        style={{ cursor: 'pointer' }}
                        onClick={(state: any) => {
                          const d = state?.activePayload?.[0]?.payload;
                          if (!d) return;
                          openDrill({ title: `${d.name} — Summary`, subtitle: `Avg ${d.avg}% across ${d.records} record(s)`, columns: ['Metric', 'Value'], rows: [['Attempt', d.name], ['Average Score', `${d.avg}%`], ['Total Records', d.records]] });
                        }}>
                        <defs>
                          <linearGradient id="avgGrad" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#6366f1" stopOpacity={0.3} />
                            <stop offset="95%" stopColor="#6366f1" stopOpacity={0} />
                          </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                        <XAxis dataKey="name" tick={{ fontSize: 10 }} />
                        <YAxis domain={[0, 100]} tick={{ fontSize: 10 }} />
                        <Tooltip contentStyle={{ fontSize: 11, borderRadius: 8 }} formatter={(v: any) => [`${v}%`, 'Avg']} />
                        <Area type="monotone" dataKey="avg" name="Avg %" stroke="#6366f1" strokeWidth={2.5}
                          fill="url(#avgGrad)" dot={{ r: 4, fill: '#6366f1' }} activeDot={{ r: 6 }}
                        />
                      </AreaChart>
                    </ResponsiveContainer>
                  )}
              </CardContent>
            </Card>
          </div>

          {/* Program exam vs coding — pie side by side */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <Card className="border-slate-200 shadow-sm">
              <CardHeader className="pb-1">
                <CardTitle className="text-sm font-semibold text-slate-700 flex items-center gap-2">
                  <Trophy className="h-4 w-4 text-amber-500" /> Program Exam Average (pie)
                </CardTitle>
              </CardHeader>
              <CardContent>
                {programExamData.length === 0
                  ? <p className="text-slate-400 text-sm text-center py-10">No data yet.</p>
                  : (
                    <>
                      <DonutChart
                        data={programExamData.map(p => ({ name: p.name, value: p.exam }))}
                        total={examAvgAll}
                        label="Avg %"
                        onSliceClick={(entry) => {
                          const results = examResults.filter((r: any) => programOf(stuOf(r.userId)) === entry.name);
                          openDrill({
                            title: `${entry.name} — Exam Results`,
                            subtitle: `${results.length} attempt(s) · Avg ${entry.value}%`,
                            columns: EXAM_COLS,
                            rows: results.map(examRow),
                          });
                        }}
                      />
                      <div className="flex flex-wrap justify-center gap-x-3 gap-y-1.5 mt-2">
                        {programExamData.map((p, i) => (
                          <div key={p.name} className="flex items-center gap-1.5 text-xs text-slate-600">
                            <span className="w-2.5 h-2.5 rounded-full inline-block" style={{ background: PALETTE[i % PALETTE.length] }} />
                            {p.name}: {p.exam}%
                          </div>
                        ))}
                      </div>
                    </>
                  )}
              </CardContent>
            </Card>

            <Card className="border-slate-200 shadow-sm">
              <CardHeader className="pb-1">
                <CardTitle className="text-sm font-semibold text-slate-700 flex items-center gap-2">
                  <Code2 className="h-4 w-4 text-emerald-500" /> Program Coding Average (pie)
                </CardTitle>
              </CardHeader>
              <CardContent>
                {programCodingData.length === 0
                  ? <p className="text-slate-400 text-sm text-center py-10">No data yet.</p>
                  : (
                    <>
                      <DonutChart
                        data={programCodingData.map(p => ({ name: p.name, value: p.coding }))}
                        total={codingAvg}
                        label="Avg %"
                        onSliceClick={(entry) => {
                          const subs = codingSubmissions.filter((r: any) => programOf(stuOf(r.studentId)) === entry.name);
                          openDrill({
                            title: `${entry.name} — Coding Submissions`,
                            subtitle: `${subs.length} submission(s) · Avg ${entry.value}%`,
                            columns: CODING_COLS,
                            rows: subs.map(codingRow),
                          });
                        }}
                      />
                      <div className="flex flex-wrap justify-center gap-x-3 gap-y-1.5 mt-2">
                        {programCodingData.map((p, i) => (
                          <div key={p.name} className="flex items-center gap-1.5 text-xs text-slate-600">
                            <span className="w-2.5 h-2.5 rounded-full inline-block" style={{ background: PALETTE[i % PALETTE.length] }} />
                            {p.name}: {p.coding}%
                          </div>
                        ))}
                      </div>
                    </>
                  )}
              </CardContent>
            </Card>
          </div>

          <AITestComparison />
        </TabsContent>

        {/* ── Tab 2: Performance ── */}
        <TabsContent value="performance" className="space-y-5">
          {/* Batch performance cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {batchChartData.length === 0
              ? (
                <Card className="border-slate-200 shadow-sm col-span-3">
                  <CardContent><p className="text-slate-400 text-sm text-center py-10">No batch data yet.</p></CardContent>
                </Card>
              )
              : batchChartData.slice(0, 6).map((b) => {
                const bIds = new Set(studentByBatch(b.name).map((s: any) => idOf(s._id)));
                const speechEntry = speechByBatch.find(sb => sb.batch === b.name);
                const speechAvg = speechEntry?.avg ?? 0;
                const BATCH_COLORS = ['#6366f1', '#10b981', '#f59e0b'];

                // Only pillars the batch actually has data for count towards its overall average
                const pillars = [
                  { name: 'Technical', value: b.exam,    has: b.examCount > 0,   color: BATCH_COLORS[0] },
                  { name: 'Coding',    value: b.coding,  has: b.codingCount > 0, color: BATCH_COLORS[1] },
                  { name: 'Speech',    value: speechAvg, has: !!speechEntry,      color: BATCH_COLORS[2] },
                ];
                const slices     = pillars.filter(p => p.has && p.value > 0);
                const overallAvg = avgOf(pillars.filter(p => p.has).map(p => p.value));

                return (
                  <Card key={b.name} className="border-slate-200 shadow-sm">
                    <CardHeader className="pb-0 pt-3">
                      <CardTitle className="text-xs font-semibold text-slate-700 text-center">{b.name || 'Unknown Batch'}</CardTitle>
                    </CardHeader>
                    <CardContent className="pt-1">
                      <DonutChart
                        data={slices.map(p => ({ name: p.name, value: p.value }))}
                        total={overallAvg}
                        label="Avg %"
                        colors={slices.map(p => p.color)}
                        onSliceClick={(entry) => {
                          if (entry.name === 'Technical') {
                            const results = examResults.filter((r: any) => bIds.has(idOf(r.userId)));
                            openDrill({ title: `${b.name} — Technical Exam Results`, subtitle: `Avg ${b.exam}%`, columns: EXAM_COLS, rows: results.map(examRow) });
                          } else if (entry.name === 'Coding') {
                            const subs = codingSubmissions.filter((r: any) => bIds.has(idOf(r.studentId)));
                            openDrill({ title: `${b.name} — Coding Results`, subtitle: `Avg ${b.coding}%`, columns: CODING_COLS, rows: subs.map(codingRow) });
                          } else {
                            const list = speechByStudent.filter(s => s.batch === b.name);
                            openDrill({ title: `${b.name} — Speech Lab Results`, subtitle: `${list.length} student(s) · Avg ${speechAvg}/100`, columns: SPEECH_COLS, rows: list.map(speechRow) });
                          }
                        }}
                      />
                      <div className="flex justify-center gap-3 mt-1">
                        {pillars.map(p => (
                          <div key={p.name} className="flex items-center gap-1 text-[10px] text-slate-500">
                            <span className="w-2 h-2 rounded-full inline-block" style={{ background: p.color }} />
                            {p.name}: {p.has ? `${p.value}%` : '—'}
                          </div>
                        ))}
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
          </div>

          {/* Speech Lab section */}
          <Card className="border-slate-200 shadow-sm">
            <CardHeader className="pb-1">
              <CardTitle className="text-sm font-semibold text-slate-700 flex items-center gap-2">
                <Mic className="h-4 w-4 text-violet-500" /> Speech Lab Practice Results
              </CardTitle>
            </CardHeader>
            <CardContent>
              {speechByStudent.length === 0
                ? <p className="text-slate-400 text-sm text-center py-8">No speech practice data yet.</p>
                : (
                  <div className="space-y-4">
                    {/* Batch-wise speech bar */}
                    {speechByBatch.length > 0 && chartsMounted && (
                      <div>
                        <p className="text-xs font-semibold text-slate-500 mb-2">Avg Overall Score by Batch</p>
                        <ResponsiveContainer width="100%" height={Math.max(60, speechByBatch.length * 36)}>
                          <BarChart data={speechByBatch} layout="vertical" margin={{ top: 2, right: 40, left: 8, bottom: 2 }}>
                            <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" horizontal={false} />
                            <XAxis type="number" domain={[0, 100]} tick={{ fontSize: 10 }} />
                            <YAxis dataKey="batch" type="category" width={100} tick={{ fontSize: 10 }} />
                            <Tooltip contentStyle={{ fontSize: 11, borderRadius: 8 }} formatter={(v: any) => [`${v}/100`, 'Avg Score']} />
                            <Bar dataKey="avg" name="Avg /100" radius={[0, 4, 4, 0]} maxBarSize={18}
                              onClick={(d: any) => {
                                const list = speechByStudent.filter(s => (s.batch || 'Unknown') === d.batch);
                                openDrill({
                                  title: `Speech Lab — Batch ${d.batch}`,
                                  subtitle: `${list.length} student(s) · Avg ${d.avg}/100`,
                                  columns: SPEECH_COLS,
                                  rows: list.map(speechRow),
                                });
                              }}
                              style={{ cursor: 'pointer' }}>
                              {speechByBatch.map((d) => <Cell key={d.batch} fill={pctColor(d.avg)} />)}
                            </Bar>
                          </BarChart>
                        </ResponsiveContainer>
                      </div>
                    )}
                    {/* All students table preview */}
                    <div>
                      <div className="flex items-center justify-between mb-2">
                        <p className="text-xs font-semibold text-slate-500">All Students ({speechByStudent.length})</p>
                        <Button size="sm" variant="outline" className="rounded-xl gap-1.5 text-xs h-7"
                          onClick={() => openDrill({
                            title: 'Speech Lab — All Students',
                            subtitle: `${speechByStudent.length} student(s) with speech practice records`,
                            columns: SPEECH_COLS,
                            rows: speechByStudent.map(speechRow),
                          })}>
                          <Download className="h-3 w-3" /> View & Download
                        </Button>
                      </div>
                      <div className="overflow-x-auto">
                        <table className="w-full text-xs">
                          <thead>
                            <tr className="border-b border-slate-200">
                              {['Student', 'Batch', 'Attempts', 'Clarity', 'Grammar', 'Confidence', 'Overall /100', 'Last Practice'].map(h => (
                                <th key={h} className="text-left py-1.5 px-2 font-semibold text-slate-500 whitespace-nowrap">{h}</th>
                              ))}
                            </tr>
                          </thead>
                          <tbody>
                            {speechByStudent.slice(0, 10).map((s, i) => (
                              <tr key={s.userId} className={`border-b border-slate-50 ${i % 2 === 0 ? '' : 'bg-slate-50/50'}`}>
                                <td className="py-1.5 px-2 font-medium text-slate-800 whitespace-nowrap">{s.name}</td>
                                <td className="py-1.5 px-2 text-slate-500">{s.batch || '—'}</td>
                                <td className="py-1.5 px-2 text-slate-600 text-center">{s.attempts}</td>
                                <td className="py-1.5 px-2 text-center">{s.recentClarity ?? '—'}</td>
                                <td className="py-1.5 px-2 text-center">{s.recentGrammar ?? '—'}</td>
                                <td className="py-1.5 px-2 text-center">{s.recentConfidence ?? '—'}</td>
                                <td className="py-1.5 px-2 text-center">
                                  {s.recentOverall != null ? (
                                    <span className={`font-bold ${s.recentOverall >= 70 ? 'text-emerald-600' : s.recentOverall >= 50 ? 'text-amber-600' : 'text-red-500'}`}>
                                      {s.recentOverall}
                                    </span>
                                  ) : '—'}
                                </td>
                                <td className="py-1.5 px-2 text-slate-400 whitespace-nowrap">
                                  {s.recentDate ? format(new Date(s.recentDate), 'dd MMM yyyy') : '—'}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                        {speechByStudent.length > 10 && (
                          <p className="text-xs text-slate-400 text-center pt-2">
                            Showing 10 of {speechByStudent.length} — click "View & Download" for all
                          </p>
                        )}
                      </div>
                    </div>
                  </div>
                )}
            </CardContent>
          </Card>

          {/* Coding tests — card grid */}
          <Card className="border-slate-200 shadow-sm">
            <CardHeader className="pb-1">
              <CardTitle className="text-sm font-semibold text-slate-700 flex items-center gap-2">
                <Code2 className="h-4 w-4 text-emerald-500" /> Coding Test Schedule
              </CardTitle>
            </CardHeader>
            <CardContent>
              {codingTests.length === 0
                ? <p className="text-slate-400 text-sm text-center py-8">No coding tests scheduled yet.</p>
                : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
                    {codingTests.map((t: any) => (
                      <div key={t._id} className="rounded-xl border border-slate-200 bg-gradient-to-br from-white to-emerald-50 p-4 space-y-2">
                        <p className="font-semibold text-sm text-slate-800 leading-tight">{t.title}</p>
                        <p className="text-xs text-slate-500">{t.teacherName || 'Teacher TBD'}</p>
                        <div className="flex flex-wrap gap-1">
                          {(t.targetPrograms?.length > 0 ? t.targetPrograms : ['All']).map((p: string) => (
                            <span key={p} className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 text-[10px] font-medium">{p}</span>
                          ))}
                          {t.targetYears?.map((y: number) => (
                            <span key={y} className="px-2 py-0.5 rounded-full bg-blue-100 text-blue-700 text-[10px] font-medium">Year {y}</span>
                          ))}
                        </div>
                        <div className="flex items-center justify-between text-xs text-slate-500 pt-1 border-t border-slate-100">
                          <span>{(t.problems || []).length} problems · {t.durationMins} min</span>
                          <span className="font-medium text-slate-700">{t.examDate || 'TBD'}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* ── Tab 3: Insights ── */}
        <TabsContent value="insights" className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {/* Career aspiration donut */}
            <Card className="border-slate-200 shadow-sm">
              <CardHeader className="pb-1">
                <CardTitle className="text-sm font-semibold text-slate-700 flex items-center gap-2">
                  <Target className="h-4 w-4 text-violet-500" /> Career Aspirations
                </CardTitle>
              </CardHeader>
              <CardContent>
                {aspirationData.length === 0
                  ? <p className="text-slate-400 text-sm text-center py-10">No data yet.</p>
                  : (
                    <>
                      <DonutChart
                        data={aspirationData}
                        total={aspirations.reduce((a: number, x: any) => a + x.count, 0)}
                        label="Responses"
                        onSliceClick={(entry) => {
                          const aList = visibleStudents.filter((s: any) => s.careerAspiration === entry.name || s.aspiration === entry.name);
                          openDrill({
                            title: `Career: ${entry.name}`,
                            subtitle: `${entry.value} student(s) selected this aspiration`,
                            columns: aList.length ? STUDENT_COLS : ['Info'],
                            rows: aList.length ? aList.map(studentRow) : [[`${entry.value} students aspire to: ${entry.name}`]],
                          });
                        }}
                      />
                      <div className="flex flex-wrap justify-center gap-x-3 gap-y-1.5 mt-2">
                        {aspirationData.map((d, i) => (
                          <div key={d.name} className="flex items-center gap-1.5 text-xs text-slate-600">
                            <span className="w-2.5 h-2.5 rounded-full inline-block shrink-0" style={{ background: PALETTE[i % PALETTE.length] }} />
                            {d.name}
                          </div>
                        ))}
                      </div>
                    </>
                  )}
              </CardContent>
            </Card>

            {/* Training demand donut */}
            <Card className="border-slate-200 shadow-sm">
              <CardHeader className="pb-1">
                <CardTitle className="text-sm font-semibold text-slate-700 flex items-center gap-2">
                  <Brain className="h-4 w-4 text-orange-500" /> Top Training Demands
                </CardTitle>
              </CardHeader>
              <CardContent>
                {trainingData.length === 0
                  ? <p className="text-slate-400 text-sm text-center py-10">No data yet.</p>
                  : (
                    <>
                      <DonutChart
                        data={trainingData}
                        total={trainingData.reduce((a, d) => a + d.value, 0)}
                        label="Requests"
                        onSliceClick={(entry) => {
                          const tList = visibleStudents.filter((s: any) => s.trainingInterest === entry.name || (Array.isArray(s.trainingPreferences) && s.trainingPreferences.includes(entry.name)));
                          openDrill({
                            title: `Training Demand: ${entry.name}`,
                            subtitle: `${entry.value} student(s) requested this`,
                            columns: tList.length ? STUDENT_COLS : ['Info'],
                            rows: tList.length ? tList.map(studentRow) : [[`${entry.value} students requested: ${entry.name}`]],
                          });
                        }}
                      />
                      <div className="flex flex-wrap justify-center gap-x-3 gap-y-1.5 mt-2">
                        {trainingData.map((d, i) => (
                          <div key={d.name} className="flex items-center gap-1.5 text-xs text-slate-600">
                            <span className="w-2.5 h-2.5 rounded-full inline-block shrink-0" style={{ background: PALETTE[i % PALETTE.length] }} />
                            {d.name}
                          </div>
                        ))}
                      </div>
                    </>
                  )}
              </CardContent>
            </Card>

            {/* Skill level donut — strong vs average vs weak */}
            {heatmap.length > 0 && (() => {
              const strong  = skillAvgData.filter(d => d.avg >= 3.5).length;
              const average = skillAvgData.filter(d => d.avg >= 2.5 && d.avg < 3.5).length;
              const weak    = skillAvgData.filter(d => d.avg < 2.5).length;
              const skillHealthData = [
                { name: 'Strong (≥3.5)', value: strong },
                { name: 'Average', value: average },
                { name: 'Weak (<2.5)', value: weak },
              ].filter(d => d.value > 0);
              return (
                <Card className="border-slate-200 shadow-sm">
                  <CardHeader className="pb-1">
                    <CardTitle className="text-sm font-semibold text-slate-700 flex items-center gap-2">
                      <BarChart2 className="h-4 w-4 text-rose-500" /> Skill Health Overview
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <DonutChart data={skillHealthData} total={skillAvgData.length} label="Skills"
                      colors={['#10b981','#f59e0b','#ef4444']}
                      onSliceClick={(entry) => {
                        const bucket = entry.name.startsWith('Strong') ? skillAvgData.filter(d => d.avg >= 3.5) : entry.name.startsWith('Average') ? skillAvgData.filter(d => d.avg >= 2.5 && d.avg < 3.5) : skillAvgData.filter(d => d.avg < 2.5);
                        openDrill({ title: `Skills — ${entry.name}`, subtitle: `${bucket.length} skill(s) in this category`, columns: ['Skill', 'Avg Score', 'Institution %'], rows: bucket.map(d => [d.skill, `${d.avg}/5`, `${d.pct}%`]) });
                      }}
                    />
                    <div className="flex flex-wrap justify-center gap-x-3 gap-y-1.5 mt-2">
                      {skillHealthData.map((d, i) => (
                        <div key={d.name} className="flex items-center gap-1.5 text-xs text-slate-600">
                          <span className="w-2.5 h-2.5 rounded-full inline-block" style={{ background: ['#10b981','#f59e0b','#ef4444'][i] }} />
                          {d.name} ({d.value})
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              );
            })()}
          </div>

          {/* Skill radial bars */}
          <Card className="border-slate-200 shadow-sm">
            <CardHeader className="pb-1">
              <CardTitle className="text-sm font-semibold text-slate-700 flex items-center gap-2">
                <Brain className="h-4 w-4 text-rose-500" /> Institution-wide Skill Profile (avg out of 5)
              </CardTitle>
            </CardHeader>
            <CardContent>
              {heatmap.length === 0
                ? <p className="text-slate-400 text-sm text-center py-8">No assessment data yet.</p>
                : (
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-center">
                    {chartsMounted && <ResponsiveContainer width="100%" height={260}>
                      <RadialBarChart cx="50%" cy="50%" innerRadius="20%" outerRadius="90%"
                        data={skillAvgData.map((d, i) => ({ ...d, fill: PALETTE[i % PALETTE.length] }))}
                        startAngle={90} endAngle={-270}>
                        <RadialBar dataKey="pct" cornerRadius={6} label={false} />
                        <Tooltip formatter={(v: any) => [`${v}%`, 'Score']} contentStyle={{ fontSize: 11, borderRadius: 8 }} />
                      </RadialBarChart>
                    </ResponsiveContainer>}
                    <div className="space-y-2">
                      {skillAvgData.map((d, i) => (
                        <div key={d.skill} className="flex items-center gap-2">
                          <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ background: PALETTE[i % PALETTE.length] }} />
                          <span className="text-xs text-slate-700 w-20 shrink-0">{d.skill}</span>
                          <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden">
                            <div className="h-full rounded-full" style={{ width: `${d.pct}%`, background: PALETTE[i % PALETTE.length] }} />
                          </div>
                          <span className="text-xs font-bold text-slate-700 w-8 text-right">{d.avg}/5</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* ── Tab 4: Skill Gap ── */}
        <TabsContent value="skillgap" className="space-y-5">
          {(() => {
            // ── Derived values for all four pillars ──────────────────────────
            const techAvg   = examResults.length ? Math.round(examResults.reduce((a,r)=>a+(r.percentage||0),0)/examResults.length) : 0;
            const techWeak  = examResults.filter(r=>(r.percentage||0)<60).length;

            const aptAvg    = aptitudeResults.length ? Math.round(aptitudeResults.reduce((a,r)=>a+(r.percentage||0),0)/aptitudeResults.length) : 0;
            const aptWeak   = aptitudeResults.filter(r=>(r.percentage||0)<60).length;

            const codingPcts = codingSubmissions.map((r:any) => r.totalMarks>0 ? (r.obtainedMarks/r.totalMarks)*100 : 0);
            const codingAvgPct = codingPcts.length ? Math.round(codingPcts.reduce((a,v)=>a+v,0)/codingPcts.length) : 0;
            const codingWeak   = codingPcts.filter(p=>p<60).length;

            const speechScores = speechScored.map(s=>s.recentOverall as number);
            const speechAvgPct = speechScores.length ? Math.round(speechScores.reduce((a,v)=>a+v,0)/speechScores.length) : 0;
            const speechWeak   = speechScores.filter(v=>v<60).length;

            // ── Pillar summary bar data ──────────────────────────────────────
            const pillarData = [
              { name: 'Technical',  avg: techAvg,     weak: techWeak,    count: examResults.length,      color: '#6366f1' },
              { name: 'Aptitude',   avg: aptAvg,      weak: aptWeak,     count: aptitudeResults.length,  color: '#f59e0b' },
              { name: 'Coding',     avg: codingAvgPct,weak: codingWeak,  count: codingSubmissions.length,color: '#10b981' },
              { name: 'Speech',     avg: speechAvgPct,weak: speechWeak,  count: speechScores.length,     color: '#8b5cf6' },
            ];

            // ── Combined at-risk donut ───────────────────────────────────────
            const atRiskData = pillarData
              .filter(p => p.weak > 0)
              .map(p => ({ name: `${p.name} <60%`, value: p.weak, color: p.color }));

            return (
              <>
                {/* ── 4-pillar KPI strip ── */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {pillarData.map(p => (
                    <Card key={p.name} className="border-slate-200 shadow-sm">
                      <CardContent className="pt-4 pb-4 flex flex-col items-center text-center gap-1.5">
                        <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                          <div className="h-full rounded-full transition-all" style={{ width: `${p.avg}%`, background: p.color }} />
                        </div>
                        <p className="text-2xl font-black text-slate-900 leading-none mt-1">{p.avg}%</p>
                        <p className="text-xs font-semibold text-slate-700">{p.name}</p>
                        <p className="text-[10px] text-slate-400">{p.count} attempt{p.count !== 1 ? 's' : ''}</p>
                        {p.weak > 0 && (
                          <span className="text-[10px] font-semibold text-red-500 bg-red-50 px-2 py-0.5 rounded-full">
                            {p.weak} below 60%
                          </span>
                        )}
                      </CardContent>
                    </Card>
                  ))}
                </div>

                {/* ── Combined pillar comparison bar + at-risk donut ── */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                  <Card className="border-slate-200 shadow-sm">
                    <CardHeader className="pb-1">
                      <CardTitle className="text-sm font-semibold text-slate-700 flex items-center gap-2">
                        <BarChart2 className="h-4 w-4 text-indigo-500" /> Average Score — All Pillars
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                      {chartsMounted && (
                        <ResponsiveContainer width="100%" height={200}>
                          <BarChart data={pillarData} margin={{ top: 8, right: 24, left: -16, bottom: 0 }}>
                            <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                            <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                            <YAxis domain={[0, 100]} tick={{ fontSize: 10 }} />
                            <Tooltip contentStyle={{ fontSize: 11, borderRadius: 8 }}
                              formatter={(v: any, _: any, props: any) => [`${v}% (${props.payload.weak} below 60%)`, 'Avg']} />
                            <Bar dataKey="avg" name="Avg %" radius={[6,6,0,0]} maxBarSize={48}>
                              {pillarData.map(p => <Cell key={p.name} fill={p.color} />)}
                            </Bar>
                          </BarChart>
                        </ResponsiveContainer>
                      )}
                      <div className="flex flex-wrap justify-center gap-x-4 gap-y-1 mt-2">
                        {pillarData.map(p => (
                          <div key={p.name} className="flex items-center gap-1.5 text-xs text-slate-600">
                            <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ background: p.color }} />
                            {p.name}: <strong className="ml-0.5">{p.avg}%</strong>
                          </div>
                        ))}
                      </div>
                    </CardContent>
                  </Card>

                  <Card className="border-slate-200 shadow-sm">
                    <CardHeader className="pb-1">
                      <CardTitle className="text-sm font-semibold text-slate-700 flex items-center gap-2">
                        <AlertTriangle className="h-4 w-4 text-red-500" /> At-Risk Breakdown (below 60%)
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                      {atRiskData.length === 0
                        ? <p className="text-slate-400 text-sm text-center py-10">No at-risk records.</p>
                        : (
                          <>
                            <DonutChart
                              data={atRiskData}
                              total={atRiskData.reduce((a,d)=>a+d.value,0)}
                              label="At-Risk"
                              colors={atRiskData.map(d=>d.color)}
                              onSliceClick={(entry) => {
                                const pillar = entry.name.split(' ')[0];
                                if (pillar === 'Technical') {
                                  const rows = examResults.filter((r:any)=>(r.percentage||0)<60);
                                  openDrill({ title:'Technical — Below 60%', subtitle:`${rows.length} attempt(s)`, columns: EXAM_COLS, rows: rows.map(examRow) });
                                } else if (pillar === 'Aptitude') {
                                  const rows = aptitudeResults.filter((r:any)=>(r.percentage||0)<60);
                                  openDrill({ title:'Aptitude — Below 60%', subtitle:`${rows.length} attempt(s)`, columns: APT_RESULT_COLS, rows: rows.map(aptResultRow) });
                                } else if (pillar === 'Coding') {
                                  const rows = codingSubmissions.filter((r:any)=>r.totalMarks>0&&(r.obtainedMarks/r.totalMarks)*100<60);
                                  openDrill({ title:'Coding — Below 60%', subtitle:`${rows.length} submission(s)`, columns: CODING_COLS, rows: rows.map(codingRow) });
                                } else {
                                  const rows = speechScored.filter(s=>s.recentOverall<60);
                                  openDrill({ title:'Speech — Below 60%', subtitle:`${rows.length} student(s)`, columns: SPEECH_COLS, rows: rows.map(speechRow) });
                                }
                              }}
                            />
                            <div className="flex flex-wrap justify-center gap-x-3 gap-y-1 mt-2">
                              {atRiskData.map(d => (
                                <div key={d.name} className="flex items-center gap-1.5 text-xs text-slate-600">
                                  <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ background: d.color }} />
                                  {d.name}: <strong className="ml-0.5">{d.value}</strong>
                                </div>
                              ))}
                            </div>
                          </>
                        )}
                    </CardContent>
                  </Card>
                </div>

                {/* ── Per-pillar drill-down bars ── */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                  {/* Technical */}
                  <Card className="border-slate-200 shadow-sm">
                    <CardHeader className="pb-1">
                      <CardTitle className="text-sm font-semibold text-slate-700 flex items-center gap-2">
                        <span className="w-2.5 h-2.5 rounded-full bg-indigo-500 shrink-0" /> Technical — By Subject
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                      {examGapData.length === 0
                        ? <p className="text-sm text-slate-400 text-center py-8">No exam results yet.</p>
                        : chartsMounted && (
                          <ResponsiveContainer width="100%" height={Math.max(200, examGapData.length * 36)}>
                            <BarChart data={examGapData} layout="vertical" margin={{ top: 4, right: 24, left: 8, bottom: 0 }}>
                              <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" horizontal={false} />
                              <XAxis type="number" domain={[0,100]} tick={{ fontSize: 10 }} />
                              <YAxis dataKey="name" type="category" width={140}
                                tick={({ x, y, payload }:any) => {
                                  const lbl:string = payload.value.length>18 ? payload.value.slice(0,17)+'…' : payload.value;
                                  return <text x={x} y={y} dy={4} textAnchor="end" fontSize={10} fill="#475569">{lbl}</text>;
                                }} />
                              <Tooltip contentStyle={{ fontSize:11, borderRadius:8 }} formatter={(v:any)=>[`${v}%`,'Avg']} />
                              <Bar dataKey="avg" radius={[0,4,4,0]} maxBarSize={18} style={{ cursor:'pointer' }}
                                onClick={(d:any) => openDrill({ title:`Technical — ${d.name}`, subtitle:`Avg ${d.avg}% · ${d.weak} below 60%`, columns: EXAM_COLS, rows: examsBySubject(d.name).map(examRow) })}>
                                {examGapData.map(d=><Cell key={d.name} fill={pctColor(d.avg)} />)}
                              </Bar>
                            </BarChart>
                          </ResponsiveContainer>
                        )}
                    </CardContent>
                  </Card>

                  {/* Aptitude */}
                  <Card className="border-slate-200 shadow-sm">
                    <CardHeader className="pb-1">
                      <CardTitle className="text-sm font-semibold text-slate-700 flex items-center gap-2">
                        <span className="w-2.5 h-2.5 rounded-full bg-amber-500 shrink-0" /> Aptitude — By Category
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                      {aptCategoryData.length === 0
                        ? <p className="text-sm text-slate-400 text-center py-8">No aptitude data yet.</p>
                        : chartsMounted && (
                          <ResponsiveContainer width="100%" height={Math.max(200, aptCategoryData.length * 36)}>
                            <BarChart data={aptCategoryData} layout="vertical" margin={{ top: 4, right: 24, left: 8, bottom: 0 }}>
                              <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" horizontal={false} />
                              <XAxis type="number" domain={[0,100]} tick={{ fontSize: 10 }} />
                              <YAxis dataKey="name" type="category" width={140}
                                tick={({ x, y, payload }:any) => {
                                  const lbl:string = payload.value.length>18 ? payload.value.slice(0,17)+'…' : payload.value;
                                  return <text x={x} y={y} dy={4} textAnchor="end" fontSize={10} fill="#475569">{lbl}</text>;
                                }} />
                              <Tooltip contentStyle={{ fontSize:11, borderRadius:8 }} formatter={(v:any,_:any,props:any)=>[`${v}% (${props.payload.count} attempts)`,'Avg']} />
                              <Bar dataKey="avg" radius={[0,4,4,0]} maxBarSize={18} style={{ cursor:'pointer' }}
                                onClick={(d:any) => openDrill({ title:`Aptitude — ${d.name}`, subtitle:`Avg ${d.avg}% · ${d.weak} below 60%`, columns: APT_RESULT_COLS, rows: d.results.map(aptResultRow) })}>
                                {aptCategoryData.map(d=><Cell key={d.name} fill={pctColor(d.avg)} />)}
                              </Bar>
                            </BarChart>
                          </ResponsiveContainer>
                        )}
                    </CardContent>
                  </Card>

                  {/* Coding */}
                  <Card className="border-slate-200 shadow-sm">
                    <CardHeader className="pb-1">
                      <CardTitle className="text-sm font-semibold text-slate-700 flex items-center gap-2">
                        <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 shrink-0" /> Coding — By Test
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                      {codingGapData.length === 0
                        ? <p className="text-sm text-slate-400 text-center py-8">No coding submissions yet.</p>
                        : chartsMounted && (
                          <ResponsiveContainer width="100%" height={Math.max(200, codingGapData.length * 36)}>
                            <BarChart data={codingGapData} layout="vertical" margin={{ top: 4, right: 24, left: 8, bottom: 0 }}>
                              <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" horizontal={false} />
                              <XAxis type="number" domain={[0,100]} tick={{ fontSize: 10 }} />
                              <YAxis dataKey="name" type="category" width={140}
                                tick={({ x, y, payload }:any) => {
                                  const lbl:string = payload.value.length>18 ? payload.value.slice(0,17)+'…' : payload.value;
                                  return <text x={x} y={y} dy={4} textAnchor="end" fontSize={10} fill="#475569">{lbl}</text>;
                                }} />
                              <Tooltip contentStyle={{ fontSize:11, borderRadius:8 }} formatter={(v:any)=>[`${v}%`,'Avg']} />
                              <Bar dataKey="avg" radius={[0,4,4,0]} maxBarSize={18} style={{ cursor:'pointer' }}
                                onClick={(d:any) => openDrill({ title:`Coding — ${d.name}`, subtitle:`Avg ${d.avg}% · ${d.weak} below 60%`, columns: CODING_COLS, rows: codingByTest(d.name).map(codingRow) })}>
                                {codingGapData.map(d=><Cell key={d.name} fill={pctColor(d.avg)} />)}
                              </Bar>
                            </BarChart>
                          </ResponsiveContainer>
                        )}
                    </CardContent>
                  </Card>

                  {/* Speech */}
                  <Card className="border-slate-200 shadow-sm">
                    <CardHeader className="pb-1">
                      <CardTitle className="text-sm font-semibold text-slate-700 flex items-center gap-2">
                        <span className="w-2.5 h-2.5 rounded-full bg-violet-500 shrink-0" /> Speech — By Batch
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                      {speechByBatch.length === 0
                        ? <p className="text-sm text-slate-400 text-center py-8">No speech practice data yet.</p>
                        : chartsMounted && (
                          <ResponsiveContainer width="100%" height={Math.max(200, speechByBatch.length * 36)}>
                            <BarChart data={speechByBatch} layout="vertical" margin={{ top: 4, right: 24, left: 8, bottom: 0 }}>
                              <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" horizontal={false} />
                              <XAxis type="number" domain={[0,100]} tick={{ fontSize: 10 }} />
                              <YAxis dataKey="batch" type="category" width={100}
                                tick={({ x, y, payload }:any) => {
                                  const lbl:string = payload.value.length>14 ? payload.value.slice(0,13)+'…' : payload.value;
                                  return <text x={x} y={y} dy={4} textAnchor="end" fontSize={10} fill="#475569">{lbl}</text>;
                                }} />
                              <Tooltip contentStyle={{ fontSize:11, borderRadius:8 }} formatter={(v:any,_:any,props:any)=>[`${v}/100 (${props.payload.count} students)`,'Avg']} />
                              <Bar dataKey="avg" radius={[0,4,4,0]} maxBarSize={18} style={{ cursor:'pointer' }}
                                onClick={(d:any) => {
                                  const list = speechByStudent.filter(s=>(s.batch||'Unknown')===d.batch);
                                  openDrill({ title:`Speech — Batch ${d.batch}`, subtitle:`${list.length} student(s) · Avg ${d.avg}/100`, columns: SPEECH_COLS, rows: list.map(speechRow) });
                                }}>
                                {speechByBatch.map(d=><Cell key={d.batch} fill={pctColor(d.avg)} />)}
                              </Bar>
                            </BarChart>
                          </ResponsiveContainer>
                        )}
                    </CardContent>
                  </Card>
                </div>
              </>
            );
          })()}
        </TabsContent>

        {/* ── Tab 5: Test Analysis ── */}
        <TabsContent value="testanalysis" className="space-y-6">

          {/* ── Aptitude Section ── */}
          <div>
            <h2 className="text-sm font-bold text-slate-700 mb-3 flex items-center gap-2">
              <Brain className="h-4 w-4 text-amber-500" /> Aptitude Analysis
            </h2>

            {aptitudeResults.length === 0
              ? <Card className="border-slate-200 shadow-sm"><CardContent><p className="text-slate-400 text-sm text-center py-10">No aptitude practice data yet.</p></CardContent></Card>
              : (
                <div className="space-y-5">
                  {/* Category donuts */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                    {(['Quantitative','Logical','Verbal','Data Interpretation'] as const).map((cat, ci) => {
                      const catData  = aptCategoryData.find(d => d.name === cat);
                      const catTopics = aptTopicData.filter(d => d.category === cat);
                      const donutVal = catData?.avg ?? 0;
                      const sliceData = catTopics.length > 0
                        ? catTopics.map(t => ({ name: t.name, value: t.avg }))
                        : [{ name: cat, value: donutVal || 1 }];
                      const CAT_COLORS = ['#f59e0b','#6366f1','#10b981','#f43f5e'];
                      return (
                        <Card key={cat} className="border-slate-200 shadow-sm">
                          <CardHeader className="pb-0 pt-3">
                            <CardTitle className="text-xs font-semibold text-slate-700 text-center">{cat}</CardTitle>
                          </CardHeader>
                          <CardContent className="pt-0">
                            <DonutChart
                              data={sliceData}
                              total={donutVal}
                              label="Avg %"
                              colors={Array(sliceData.length).fill(CAT_COLORS[ci])}
                              onSliceClick={(entry) => {
                                const topicResults = aptTopicData.find(t => t.name === entry.name);
                                const rows = (topicResults?.results ?? catData?.results ?? []);
                                openDrill({
                                  title: `Aptitude — ${entry.name}`,
                                  subtitle: `Avg ${entry.value}% · ${rows.length} attempt(s)`,
                                  columns: APT_RESULT_COLS,
                                  rows: rows.map(aptResultRow),
                                });
                              }}
                            />
                            <p className="text-center text-[10px] text-slate-400 mt-1">
                              {catData?.count ?? 0} attempt{(catData?.count ?? 0) !== 1 ? 's' : ''} · {catData?.weak ?? 0} below 60%
                            </p>
                          </CardContent>
                        </Card>
                      );
                    })}
                  </div>

                  {/* Logical & Verbal per-topic bars side by side */}
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                    {(['Logical','Verbal'] as const).map((cat) => {
                      const topics = aptTopicData.filter(d => d.category === cat);
                      return (
                        <Card key={cat} className="border-slate-200 shadow-sm">
                          <CardHeader className="pb-1">
                            <CardTitle className="text-sm font-semibold text-slate-700 flex items-center gap-2">
                              <Brain className="h-4 w-4 text-indigo-500" /> {cat} — Topic Breakdown
                            </CardTitle>
                          </CardHeader>
                          <CardContent>
                            {topics.length === 0
                              ? <p className="text-slate-400 text-sm text-center py-6">No {cat.toLowerCase()} data yet.</p>
                              : chartsMounted && (
                                <ResponsiveContainer width="100%" height={Math.max(180, topics.length * 34)}>
                                  <BarChart data={topics} layout="vertical" margin={{ top: 4, right: 40, left: 8, bottom: 0 }}>
                                    <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" horizontal={false} />
                                    <XAxis type="number" domain={[0, 100]} tick={{ fontSize: 10 }} />
                                    <YAxis dataKey="name" type="category" width={150}
                                      tick={({ x, y, payload }: any) => {
                                        const lbl: string = payload.value.length > 20 ? payload.value.slice(0, 19) + '…' : payload.value;
                                        return <text x={x} y={y} dy={4} textAnchor="end" fontSize={10} fill="#475569">{lbl}</text>;
                                      }} />
                                    <Tooltip contentStyle={{ fontSize: 11, borderRadius: 8 }}
                                      formatter={(v: any, _: any, props: any) => [`${v}% (${props.payload.count} attempts)`, 'Avg']} />
                                    <Bar dataKey="avg" name="Avg %" radius={[0, 4, 4, 0]} maxBarSize={16}
                                      onClick={(d: any) => {
                                        openDrill({
                                          title: `${cat} — ${d.name}`,
                                          subtitle: `Avg ${d.avg}% · ${d.count} attempt(s) · ${d.weak} below 60%`,
                                          columns: APT_RESULT_COLS,
                                          rows: d.results.map(aptResultRow),
                                        });
                                      }}
                                      style={{ cursor: 'pointer' }}>
                                      {topics.map((d) => <Cell key={d.name} fill={pctColor(d.avg)} />)}
                                    </Bar>
                                  </BarChart>
                                </ResponsiveContainer>
                              )}
                          </CardContent>
                        </Card>
                      );
                    })}
                  </div>

                  {/* All aptitude results drill button */}
                  <div className="flex justify-end">
                    <Button size="sm" variant="outline" className="rounded-xl gap-1.5 text-xs"
                      onClick={() => openDrill({
                        title: 'All Aptitude Results',
                        subtitle: `${aptitudeResults.length} attempt(s)`,
                        columns: APT_RESULT_COLS,
                        rows: aptitudeResults.map(aptResultRow),
                      })}>
                      <Download className="h-3.5 w-3.5" /> View & Download All Aptitude Results
                    </Button>
                  </div>
                </div>
              )}
          </div>

          {/* ── Technical Section ── */}
          <div>
            <h2 className="text-sm font-bold text-slate-700 mb-3 flex items-center gap-2">
              <Code2 className="h-4 w-4 text-indigo-500" /> Technical Exam Analysis
            </h2>

            {examResults.length === 0
              ? <Card className="border-slate-200 shadow-sm"><CardContent><p className="text-slate-400 text-sm text-center py-10">No technical exam results yet.</p></CardContent></Card>
              : (
                <div className="space-y-5">
                  {/* KPI strip */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    {[
                      { label: 'Total Attempts',    value: examResults.length,                                                                 color: 'text-indigo-600 bg-indigo-50', icon: Trophy },
                      { label: 'Unique Subjects',   value: techSubjectData.length,                                                             color: 'text-emerald-600 bg-emerald-50', icon: Brain },
                      { label: 'Avg Technical Score', value: `${examResults.length ? Math.round(examResults.reduce((a,r)=>a+(r.percentage||0),0)/examResults.length) : 0}%`, color: 'text-amber-600 bg-amber-50', icon: BarChart2 },
                      { label: 'Below 60%',         value: examResults.filter(r=>(r.percentage||0)<60).length,                                color: 'text-red-600 bg-red-50', icon: AlertTriangle },
                    ].map(k => <KpiCard key={k.label} label={k.label} value={k.value} icon={k.icon} color={k.color} />)}
                  </div>

                  {/* Per-subject bar chart */}
                  <Card className="border-slate-200 shadow-sm">
                    <CardHeader className="pb-1">
                      <CardTitle className="text-sm font-semibold text-slate-700 flex items-center gap-2">
                        <BarChart2 className="h-4 w-4 text-indigo-500" /> Avg Score by Subject
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                      {chartsMounted && (
                        <ResponsiveContainer width="100%" height={Math.max(240, techSubjectData.length * 36)}>
                          <BarChart data={techSubjectData} layout="vertical" margin={{ top: 4, right: 40, left: 8, bottom: 0 }}>
                            <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" horizontal={false} />
                            <XAxis type="number" domain={[0, 100]} tick={{ fontSize: 11 }} />
                            <YAxis dataKey="name" type="category" width={160}
                              tick={({ x, y, payload }: any) => {
                                const lbl: string = payload.value.length > 22 ? payload.value.slice(0, 21) + '…' : payload.value;
                                return <text x={x} y={y} dy={4} textAnchor="end" fontSize={10} fill="#475569">{lbl}</text>;
                              }} />
                            <Tooltip contentStyle={{ fontSize: 11, borderRadius: 8 }}
                              formatter={(v: any, _: any, props: any) => [`${v}% (${props.payload.count} attempts)`, 'Avg']} />
                            <Bar dataKey="avg" name="Avg %" radius={[0, 4, 4, 0]} maxBarSize={18}
                              onClick={(d: any) => {
                                openDrill({
                                  title: `Technical — ${d.name}`,
                                  subtitle: `Avg ${d.avg}% · ${d.count} attempt(s) · ${d.weak} below 60%`,
                                  columns: TECH_RESULT_COLS,
                                  rows: d.results.map(techResultRow),
                                });
                              }}
                              style={{ cursor: 'pointer' }}>
                              {techSubjectData.map((d) => <Cell key={d.name} fill={pctColor(d.avg)} />)}
                            </Bar>
                          </BarChart>
                        </ResponsiveContainer>
                      )}
                    </CardContent>
                  </Card>

                  {/* Pass/fail donut + first-attempt vs re-attempt */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                    <Card className="border-slate-200 shadow-sm">
                      <CardHeader className="pb-1">
                        <CardTitle className="text-sm font-semibold text-slate-700">Pass / Fail Distribution</CardTitle>
                      </CardHeader>
                      <CardContent>
                        {(() => {
                          const passed = examResults.filter(r => (r.percentage||0) >= 60).length;
                          const failed = examResults.length - passed;
                          const data = [{ name:'Passed (≥60%)', value: passed }, { name:'At Risk (<60%)', value: failed }].filter(d=>d.value>0);
                          return (
                            <>
                              <DonutChart data={data} total={examResults.length} label="Attempts"
                                colors={['#10b981','#ef4444']}
                                onSliceClick={(entry) => {
                                  const isPassed = entry.name.includes('Passed');
                                  const rows = examResults.filter(r => isPassed ? (r.percentage||0)>=60 : (r.percentage||0)<60);
                                  openDrill({ title: `Technical — ${entry.name}`, subtitle: `${rows.length} attempt(s)`, columns: TECH_RESULT_COLS, rows: rows.map(techResultRow) });
                                }}
                              />
                              <div className="flex justify-center gap-4 mt-1">
                                {data.map((d,i) => (
                                  <div key={d.name} className="flex items-center gap-1.5 text-xs text-slate-600">
                                    <span className="w-2.5 h-2.5 rounded-full" style={{ background: ['#10b981','#ef4444'][i] }} />
                                    {d.name}: {d.value}
                                  </div>
                                ))}
                              </div>
                            </>
                          );
                        })()}
                      </CardContent>
                    </Card>

                    <Card className="border-slate-200 shadow-sm">
                      <CardHeader className="pb-1">
                        <CardTitle className="text-sm font-semibold text-slate-700">Score Distribution</CardTitle>
                      </CardHeader>
                      <CardContent>
                        {(() => {
                          const buckets = [
                            { name: 'Excellent (≥80%)', min: 80, max: 101, color: '#10b981' },
                            { name: 'Good (60–79%)',    min: 60, max: 80,  color: '#6366f1' },
                            { name: 'Average (40–59%)', min: 40, max: 60,  color: '#f59e0b' },
                            { name: 'Weak (<40%)',       min: 0,  max: 40,  color: '#ef4444' },
                          ];
                          const data = buckets.map(b => ({
                            name: b.name,
                            value: examResults.filter(r => (r.percentage||0) >= b.min && (r.percentage||0) < b.max).length,
                            color: b.color,
                            min: b.min, max: b.max,
                          })).filter(d => d.value > 0);
                          return (
                            <>
                              <DonutChart data={data} total={examResults.length} label="Attempts"
                                colors={data.map(d => d.color)}
                                onSliceClick={(entry) => {
                                  const bucket = buckets.find(b => b.name === entry.name)!;
                                  const rows = examResults.filter(r => (r.percentage||0) >= bucket.min && (r.percentage||0) < bucket.max);
                                  openDrill({ title: `Technical — ${entry.name}`, subtitle: `${rows.length} attempt(s)`, columns: TECH_RESULT_COLS, rows: rows.map(techResultRow) });
                                }}
                              />
                              <div className="flex flex-wrap justify-center gap-x-3 gap-y-1 mt-1">
                                {data.map(d => (
                                  <div key={d.name} className="flex items-center gap-1.5 text-xs text-slate-600">
                                    <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ background: d.color }} />
                                    {d.name}: {d.value}
                                  </div>
                                ))}
                              </div>
                            </>
                          );
                        })()}
                      </CardContent>
                    </Card>
                  </div>

                  <div className="flex justify-end">
                    <Button size="sm" variant="outline" className="rounded-xl gap-1.5 text-xs"
                      onClick={() => openDrill({
                        title: 'All Technical Exam Results',
                        subtitle: `${examResults.length} attempt(s)`,
                        columns: TECH_RESULT_COLS,
                        rows: examResults.map(techResultRow),
                      })}>
                      <Download className="h-3.5 w-3.5" /> View & Download All Technical Results
                    </Button>
                  </div>
                </div>
              )}
          </div>

        </TabsContent>

        {/* ── Speech Lab tab ── */}
        <TabsContent value="speechlab" className="space-y-6">

          {/* Summary KPI strip */}
          {(() => {
            const speechAvg  = speechAvgOf('recentOverall');
            const clarityAvg = speechAvgOf('recentClarity');
            const grammarAvg = speechAvgOf('recentGrammar');
            const confAvg    = speechAvgOf('recentConfidence');
            return (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {[
                  { label: 'Overall Avg', value: speechAvg, max: 100, color: 'bg-violet-500', text: 'text-violet-700' },
                  { label: 'Clarity Avg', value: clarityAvg, max: 10, color: 'bg-indigo-500', text: 'text-indigo-700' },
                  { label: 'Grammar Avg', value: grammarAvg, max: 10, color: 'bg-emerald-500', text: 'text-emerald-700' },
                  { label: 'Confidence Avg', value: confAvg, max: 10, color: 'bg-amber-500', text: 'text-amber-700' },
                ].map(k => (
                  <Card key={k.label} className="border-slate-200 shadow-sm">
                    <CardContent className="pt-4 pb-4 flex flex-col items-center text-center gap-1.5">
                      <p className="text-2xl font-black text-slate-900">{k.value}<span className="text-xs font-normal text-slate-400">/{k.max}</span></p>
                      <p className="text-xs font-semibold text-slate-600">{k.label}</p>
                      <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden mt-1">
                        <div className={`h-full rounded-full ${k.color}`} style={{ width: `${(k.value/k.max)*100}%` }} />
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            );
          })()}

          {/* Batch breakdown */}
          <Card className="border-none shadow-lg">
            <CardHeader className="pb-3">
              <CardTitle className="font-headline flex items-center gap-2 text-base">
                <Mic className="h-4 w-4 text-violet-500" /> Speech Score by Batch
              </CardTitle>
            </CardHeader>
            <CardContent>
              {speechByBatch.length === 0
                ? <p className="text-sm text-muted-foreground text-center py-8">No speech practice data yet.</p>
                : (
                  <div className="space-y-3">
                    {speechByBatch.map((b: any) => {
                      const pct = Math.round((b.avg/100)*100);
                      const color = b.avg>=70?'bg-green-500':b.avg>=50?'bg-yellow-400':'bg-red-500';
                      const text  = b.avg>=70?'text-green-700':b.avg>=50?'text-yellow-700':'text-red-600';
                      return (
                        <div key={b.batch} className="space-y-1.5">
                          <div className="flex items-center justify-between text-sm">
                            <button
                              className="font-medium text-slate-800 hover:text-violet-600 transition-colors text-left"
                              onClick={() => {
                                const list = speechByStudent.filter(s => (s.batch||'Unknown')===b.batch);
                                openDrill({ title: `${b.batch} — Speech Lab`, subtitle: `${list.length} student(s) · Avg ${b.avg}/100`, columns: SPEECH_COLS, rows: list.map(speechRow) });
                              }}
                            >{b.batch}</button>
                            <div className="flex items-center gap-3">
                              <span className={`font-bold text-sm ${text}`}>{b.avg}/100</span>
                              <span className="text-xs text-slate-400">{b.count} student{b.count!==1?'s':''}</span>
                            </div>
                          </div>
                          <div className="w-full bg-slate-100 rounded-full h-2.5">
                            <div className={`${color} h-2.5 rounded-full transition-all`} style={{ width: `${pct}%` }} />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
            </CardContent>
          </Card>

          {/* Score distribution */}
          <Card className="border-none shadow-lg">
            <CardHeader className="pb-3">
              <CardTitle className="font-headline flex items-center gap-2 text-base">
                <Trophy className="h-4 w-4 text-amber-500" /> Score Distribution
              </CardTitle>
            </CardHeader>
            <CardContent>
              {speechByStudent.length === 0
                ? <p className="text-sm text-muted-foreground text-center py-8">No speech practice data yet.</p>
                : (
                  <div className="space-y-3">
                    {[
                      { label: 'Excellent (≥80)', min: 80, max: 101, color: 'bg-green-500',  text: 'text-green-700'  },
                      { label: 'Good (60–79)',    min: 60, max: 80,  color: 'bg-violet-500', text: 'text-violet-700' },
                      { label: 'Average (40–59)', min: 40, max: 60,  color: 'bg-amber-400',  text: 'text-amber-700'  },
                      { label: 'Weak (<40)',       min: 0,  max: 40,  color: 'bg-red-500',    text: 'text-red-600'    },
                    ].map(band => {
                      const count = speechScored.filter(s => s.recentOverall>=band.min&&s.recentOverall<band.max).length;
                      const pct = speechScored.length ? Math.round((count/speechScored.length)*100) : 0;
                      return (
                        <div key={band.label} className="space-y-1">
                          <div className="flex items-center justify-between text-xs">
                            <span className={`font-semibold ${band.text}`}>{band.label}</span>
                            <button
                              className="text-slate-500 hover:text-violet-600 transition-colors"
                              onClick={() => {
                                const rows = speechScored.filter(s=>s.recentOverall>=band.min&&s.recentOverall<band.max);
                                openDrill({ title: `Speech — ${band.label}`, subtitle: `${rows.length} student(s)`, columns: SPEECH_COLS, rows: rows.map(speechRow) });
                              }}
                            >{count} student{count!==1?'s':''} ({pct}%)</button>
                          </div>
                          <div className="w-full bg-slate-100 rounded-full h-2">
                            <div className={`${band.color} h-2 rounded-full transition-all`} style={{ width: `${pct}%` }} />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
            </CardContent>
          </Card>

          {/* All students table */}
          <Card className="border-none shadow-lg">
            <CardHeader className="pb-3 flex flex-row items-center justify-between">
              <CardTitle className="font-headline flex items-center gap-2 text-base">
                <Users className="h-4 w-4 text-slate-500" /> All Students
              </CardTitle>
              {speechByStudent.length > 0 && (
                <button
                  className="text-xs text-violet-600 hover:underline font-medium"
                  onClick={() => openDrill({ title: 'Speech Lab — All Students', subtitle: `${speechByStudent.length} student(s)`, columns: SPEECH_COLS, rows: speechByStudent.map(speechRow) })}
                >View &amp; Download</button>
              )}
            </CardHeader>
            <CardContent>
              {speechByStudent.length === 0
                ? <p className="text-sm text-muted-foreground text-center py-8">No speech practice data yet.</p>
                : (
                  <div className="divide-y divide-slate-100">
                    {speechByStudent.slice(0,15).map((s,i) => (
                      <div key={s.rollNumber||i} className="py-2.5 flex items-center justify-between">
                        <div>
                          <p className="text-sm font-medium text-slate-800">{s.name}</p>
                          <p className="text-xs text-slate-400">{s.rollNumber} · {s.batch}</p>
                        </div>
                        <div className="flex items-center gap-4 text-right">
                          <div className="text-xs text-slate-500 hidden sm:block">
                            <span>Clarity {s.recentClarity ?? '—'}/10</span> · <span>Grammar {s.recentGrammar ?? '—'}/10</span> · <span>Conf {s.recentConfidence ?? '—'}/10</span>
                          </div>
                          <span className={`text-sm font-bold ${(s.recentOverall??0)>=70?'text-green-600':(s.recentOverall??0)>=50?'text-amber-600':'text-red-600'}`}>{s.recentOverall ?? '—'}/100</span>
                        </div>
                      </div>
                    ))}
                    {speechByStudent.length > 15 && (
                      <p className="text-xs text-center text-slate-400 pt-3">Showing 15 of {speechByStudent.length} — click "View &amp; Download" for all</p>
                    )}
                  </div>
                )}
            </CardContent>
          </Card>

        </TabsContent>
      </Tabs>
    </div>
  );
}
