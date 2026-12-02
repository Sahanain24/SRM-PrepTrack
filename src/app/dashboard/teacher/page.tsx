'use client';

import { useEffect, useState, useRef, useCallback } from 'react';
import * as XLSX from 'xlsx';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useToast } from '@/hooks/use-toast';
import { getCurrentUser } from '@/lib/mock-db';
import { format } from 'date-fns';
import {
  GraduationCap, MessageSquare,
  Send, Search, Users, BarChart2,
  ChevronRight, Eye,
  Download, FileSpreadsheet, Code2, Loader2, Filter, X,
  LineChart, TrendingUp, AlertTriangle, Mic, Brain, Trophy,
} from 'lucide-react';
import { AITestComparison } from '@/components/dashboard/AITestComparison';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  PieChart, Pie, Cell, ResponsiveContainer,
} from 'recharts';

// ── Types ─────────────────────────────────────────────────────────────────────
interface AptitudeAttempt {
  _id: string; userName: string; topic: string;
  score: number; total: number; percentage: number; timeTaken: number;
  answers: number[]; correctAnswers: number[]; questions: any[];
  date: string;
}

function fmt(s: number) {
  return `${Math.floor(s / 60).toString().padStart(2, '0')}:${(s % 60).toString().padStart(2, '0')}`;
}
function pctColor(p: number) {
  return p >= 80 ? 'text-green-600' : p >= 60 ? 'text-yellow-600' : 'text-red-500';
}
function pctHex(p: number) {
  return p >= 70 ? '#10b981' : p >= 50 ? '#f59e0b' : '#ef4444';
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

// ── Excel helpers ─────────────────────────────────────────────────────────────
function setColWidths(ws: XLSX.WorkSheet, widths: number[]) {
  ws['!cols'] = widths.map(w => ({ wch: w }));
}

function getFirstAptAttemptsForUser(attempts: AptitudeAttempt[], userName: string): AptitudeAttempt[] {
  const userAttempts = attempts.filter(a => a.userName === userName);
  const map = new Map<string, AptitudeAttempt>();
  [...userAttempts].sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime())
    .forEach(a => { if (!map.has(a.topic)) map.set(a.topic, a); });
  return Array.from(map.values());
}

// ── Download: Full Class Report ───────────────────────────────────────────────
function downloadClassReport(students: any[], aptAttempts: AptitudeAttempt[], examResults: any[]) {
  const wb = XLSX.utils.book_new();

  // Sheet 1: Class Overview
  const overviewRows: any[][] = [
    ['SRM PrepTrack — Student Performance Report'],
    [`Generated on: ${format(new Date(), 'dd/MM/yyyy HH:mm')}`],
    [],
    ['#', 'Student Name', 'Roll Number', 'Program', 'Year', 'Section',
     'AI Tests Taken', 'AI Test Avg (%)', 'AI Test Best (%)',
     'Aptitude Tests Taken', 'Aptitude Avg (%)',
     'Overall Avg (%)', 'Status'],
  ];

  students.forEach((student, idx) => {
    // AI test results (ExamResult) — match by userId or userName
    const sExam    = examResults.filter(r => r.userId?.toString() === (student._id || student.id) || r.userName === student.name);
    const examAvg  = sExam.length ? Math.round(sExam.reduce((a, r) => a + (r.percentage || 0), 0) / sExam.length) : null;
    const examBest = sExam.length ? Math.round(Math.max(...sExam.map(r => r.percentage || 0))) : null;

    // Aptitude Arena results
    const sApt    = aptAttempts.filter(a => a.userName === student.name);
    const aptAvg  = sApt.length ? Math.round(sApt.reduce((a, e) => a + e.percentage, 0) / sApt.length) : null;

    const scores  = [examAvg, aptAvg].filter(s => s !== null) as number[];
    const overall = scores.length ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : null;
    const status  = overall !== null
      ? overall >= 80 ? 'Excellent' : overall >= 60 ? 'Satisfactory' : 'Needs Improvement'
      : 'No Data';

    overviewRows.push([
      idx + 1,
      student.name,
      student.rollNumber || '—',
      student.program    || '—',
      student.year       || '—',
      student.section    || '—',
      sExam.length,
      examAvg  !== null ? examAvg  : '—',
      examBest !== null ? examBest : '—',
      sApt.length,
      aptAvg   !== null ? aptAvg   : '—',
      overall  !== null ? overall  : '—',
      status,
    ]);
  });

  const ws1 = XLSX.utils.aoa_to_sheet(overviewRows);
  ws1['A1'] = { t: 's', v: 'SRM PrepTrack — Student Performance Report', s: { font: { bold: true, sz: 14, color: { rgb: '4F46E5' } } } };
  ws1['!merges'] = [{ s: { r: 0, c: 0 }, e: { r: 0, c: 12 } }];
  setColWidths(ws1, [4, 22, 14, 12, 6, 10, 14, 16, 16, 18, 16, 16, 20]);
  XLSX.utils.book_append_sheet(wb, ws1, 'Class Overview');

  // Sheet 2: Technical Test Results
  if (examResults.length > 0) {
    const examRows: any[][] = [
      ['Student Name', 'Roll Number', 'Exam Title', 'Subject', 'Score', 'Total', 'Percentage (%)', 'Time Taken', 'Date'],
    ];
    examResults.forEach(r => {
      const student = students.find(s => s._id === r.userId?.toString() || s.name === r.userName);
      examRows.push([
        r.userName, student?.rollNumber || '—', r.courseName, r.subjectName || '—',
        r.score, r.total, Math.round(r.percentage || 0),
        fmt(r.timeTaken || 0), r.date ? format(new Date(r.date), 'dd/MM/yyyy') : '—',
      ]);
    });
    const ws2 = XLSX.utils.aoa_to_sheet(examRows);
    setColWidths(ws2, [22, 14, 30, 20, 8, 8, 16, 12, 14]);
    XLSX.utils.book_append_sheet(wb, ws2, 'Technical Test Results');
  }

  // Sheet 3: Aptitude Results
  if (aptAttempts.length > 0) {
    const aptRows: any[][] = [
      ['Student Name', 'Topic', 'Score', 'Total', 'Percentage (%)', 'Time Taken', 'Date'],
    ];
    aptAttempts.forEach(a => {
      aptRows.push([
        a.userName, a.topic, a.score, a.total,
        Math.round(a.percentage), fmt(a.timeTaken),
        format(new Date(a.date), 'dd/MM/yyyy'),
      ]);
    });
    const ws3 = XLSX.utils.aoa_to_sheet(aptRows);
    setColWidths(ws3, [22, 30, 8, 8, 16, 12, 14]);
    XLSX.utils.book_append_sheet(wb, ws3, 'Aptitude Arena Results');
  }

  XLSX.writeFile(wb, `SRM_ClassReport_${format(new Date(), 'yyyy-MM-dd')}.xlsx`);
}

// ── Download: Single Student Report ──────────────────────────────────────────
function downloadStudentReport(student: any, aptAttempts: AptitudeAttempt[], examResults: any[] = []) {
  const wb       = XLSX.utils.book_new();
  const selApt   = aptAttempts.filter(a => a.userName === student.name);
  const firstApt = getFirstAptAttemptsForUser(aptAttempts, student.name);
  const selExam  = examResults.filter(r => r.userId?.toString() === (student._id || student.id) || r.userName === student.name);

  const aptAvg   = selApt.length   ? Math.round(selApt.reduce((a, e) => a + e.percentage, 0) / selApt.length)   : null;
  const firstAvg = firstApt.length ? Math.round(firstApt.reduce((a, e) => a + e.percentage, 0) / firstApt.length) : null;
  const examAvg  = selExam.length  ? Math.round(selExam.reduce((a, r) => a + (r.percentage || 0), 0) / selExam.length) : null;
  const examBest = selExam.length  ? Math.round(Math.max(...selExam.map(r => r.percentage || 0))) : null;

  // Sheet 1: Summary
  const summaryRows = [
    [`Student Report — ${student.name}`],
    [`Roll Number: ${student.rollNumber || '—'}`],
    [`Program: ${student.program || '—'}  |  Year: ${student.year || '—'}  |  Section: ${student.section || '—'}`],
    [`Email: ${student.email}`],
    [`Report Generated: ${format(new Date(), 'dd/MM/yyyy HH:mm')}`],
    [],
    ['Module', 'Performance', 'Details'],
    ['AI Scheduled Tests',            examAvg  !== null ? `${examAvg}% avg  |  Best: ${examBest}%` : 'Not taken', `${selExam.length} attempt(s)`],
    ['Aptitude Arena (All Attempts)', aptAvg   !== null ? `${aptAvg}% average`                      : 'Not taken', `${selApt.length} attempt(s)`],
    ['Aptitude Arena (1st Attempt)',  firstAvg !== null ? `${firstAvg}% first attempt avg`           : 'Not taken', `${firstApt.length} topic(s)`],
  ];

  const ws1 = XLSX.utils.aoa_to_sheet(summaryRows);
  ws1['A1'] = { t: 's', v: `Student Report — ${student.name}`, s: { font: { bold: true, sz: 14, color: { rgb: '4F46E5' } } } };
  ws1['!merges'] = [
    { s: { r: 0, c: 0 }, e: { r: 0, c: 2 } },
    { s: { r: 1, c: 0 }, e: { r: 1, c: 2 } },
    { s: { r: 2, c: 0 }, e: { r: 2, c: 2 } },
    { s: { r: 3, c: 0 }, e: { r: 3, c: 2 } },
    { s: { r: 4, c: 0 }, e: { r: 4, c: 2 } },
  ];
  setColWidths(ws1, [28, 30, 30]);
  XLSX.utils.book_append_sheet(wb, ws1, 'Summary');

  // Sheet 2: Technical Test Results
  if (selExam.length > 0) {
    const examRows: any[][] = [
      [`Technical Test Results — ${student.name}`],
      [],
      ['Exam Title', 'Subject', 'Score', 'Total', 'Percentage (%)', 'Time Taken', 'Date'],
    ];
    selExam.forEach(r => {
      examRows.push([
        r.courseName, r.subjectName || '—', r.score, r.total,
        Math.round(r.percentage || 0), fmt(r.timeTaken || 0),
        r.date ? format(new Date(r.date), 'dd/MM/yyyy') : '—',
      ]);
    });
    const wsExam = XLSX.utils.aoa_to_sheet(examRows);
    setColWidths(wsExam, [32, 20, 8, 8, 16, 12, 14]);
    XLSX.utils.book_append_sheet(wb, wsExam, 'Technical Test Results');
  }

  // Sheet 3: Aptitude Attempts with question-level detail
  if (selApt.length > 0) {
    const aptRows: any[][] = [
      [`Aptitude Results — ${student.name}`],
      [],
      ['Topic', 'Score', 'Total', 'Percentage (%)', 'Time Taken', 'Date'],
    ];
    selApt.forEach(a => {
      aptRows.push([a.topic, a.score, a.total, Math.round(a.percentage), fmt(a.timeTaken), format(new Date(a.date), 'dd/MM/yyyy')]);
    });

    aptRows.push([], ['— Detailed Question Analysis —']);
    selApt.forEach((a, ai) => {
      aptRows.push([]);
      aptRows.push([`Attempt ${ai + 1}: ${a.topic} — ${format(new Date(a.date), 'dd/MM/yyyy')} — Score: ${a.score}/${a.total} (${Math.round(a.percentage)}%)`]);
      aptRows.push(['Q#', 'Question', 'Sub-Topic', 'Student Answer', 'Correct Answer', 'Result']);
      a.questions?.forEach((q: any, qi: number) => {
        const ua      = a.answers[qi];
        const correct = a.correctAnswers[qi];
        const isSkip  = ua === -1;
        const isRight = ua === correct;
        aptRows.push([
          qi + 1, q.question, q.topic ?? '',
          isSkip ? 'Skipped' : q.options?.[ua] ?? `Option ${ua + 1}`,
          q.options?.[correct] ?? `Option ${correct + 1}`,
          isSkip ? 'Skipped' : isRight ? 'Correct ✓' : 'Wrong ✗',
        ]);
      });
    });

    const ws2 = XLSX.utils.aoa_to_sheet(aptRows);
    setColWidths(ws2, [30, 8, 8, 16, 12, 14]);
    XLSX.utils.book_append_sheet(wb, ws2, 'Aptitude Results');
  }

  const safeN = student.name.replace(/[^a-z0-9]/gi, '_');
  XLSX.writeFile(wb, `SRM_Report_${safeN}_${format(new Date(), 'yyyy-MM-dd')}.xlsx`);
}

// ─────────────────────────────────────────────────────────────────────────────
export default function TeacherDashboard() {
  const { toast } = useToast();
  const scrollRef = useRef<HTMLDivElement>(null);

  const [students, setStudents]               = useState<any[]>([]);
  const [rawAptAttempts, setAptAttempts]      = useState<AptitudeAttempt[]>([]);
  const [searchQuery, setSearchQuery]         = useState('');
  const [filterProgram, setFilterProgram]     = useState('');
  const [filterYear, setFilterYear]           = useState('');
  const [filterSection, setFilterSection]     = useState('');
  const [selectedStudent, setSelectedStudent] = useState<any | null>(null);
  const [feedbackMsg, setFeedbackMsg]         = useState('');
  const [sendingFb, setSendingFb]             = useState(false);
  const [downloading, setDownloading]         = useState(false);
  const [codingTests, setCodingTests]         = useState<any[]>([]);   // this teacher's own tests (Coding Tests tab)
  const [publishedTestIds, setPublishedTestIds] = useState<string[]>([]);
  const [rawCodingSubs, setRawCodingSubs]     = useState<any[]>([]);   // submissions of own + published tests, tagged with testTitle
  const [codingLoading, setCodingLoading]     = useState(true);
  const [studentsLoading, setStudentsLoading] = useState(true);
  const [expandedTestId, setExpandedTestId]   = useState<string | null>(null);
  const [rawExamResults, setExamResults]      = useState<any[]>([]);
  const [examLoading, setExamLoading]         = useState(true);
  const [rawCommHistory, setCommHistory]      = useState<any[]>([]);
  const [commLoading, setCommLoading]         = useState(true);
  const [chartsMounted, setChartsMounted]     = useState(false);
  const [drill, setDrill]                     = useState<DrillData | null>(null);
  const openDrill = useCallback((data: DrillData) => setDrill(data), []);

  // ── Load ──────────────────────────────────────────────────────────────────
  useEffect(() => { setChartsMounted(true); }, []);

  useEffect(() => {
    // Students
    (async () => {
      try {
        setStudentsLoading(true);
        const res = await fetch('/api/users?role=student');
        const list: any[] = res.ok ? await res.json() : [];
        setStudents(list);
      } catch (e) { console.error('Failed to load students:', e); }
      finally { setStudentsLoading(false); }
    })();

    // All aptitude results (for Excel reports + skill gap)
    (async () => {
      try {
        const res = await fetch('/api/aptitude-results');
        const data = await res.json();
        setAptAttempts(Array.isArray(data) ? data : []);
      } catch (e) { console.error('Failed to load aptitude results:', e); }
    })();

    // Exam results (for skill gap analysis)
    (async () => {
      try {
        const res = await fetch('/api/exam-results');
        const data = await res.json();
        setExamResults(Array.isArray(data) ? data : []);
      } catch (e) { console.error('Failed to load exam results:', e); }
      finally { setExamLoading(false); }
    })();

    // Coding tests: this teacher's own tests (Coding Tests tab) + all published tests
    // (analytics — same scope as every other pillar and as the Dean dashboard)
    (async () => {
      try {
        setCodingLoading(true);
        const teacher   = getCurrentUser() as any;
        const teacherId = teacher?._id || teacher?.id;
        const [own, published] = await Promise.all([
          teacherId ? fetch(`/api/coding-tests?teacherId=${teacherId}`).then(r => r.json()) : Promise.resolve([]),
          fetch('/api/coding-tests').then(r => r.json()),
        ]);
        const ownTests: any[] = Array.isArray(own) ? own : [];
        const pubTests: any[] = Array.isArray(published) ? published : [];
        setCodingTests(ownTests);
        setPublishedTestIds(pubTests.map(t => String(t._id)));
        const uniqueTests = new Map([...pubTests, ...ownTests].map(t => [String(t._id), t]));
        const subs = (await Promise.all([...uniqueTests.values()].map(async (t: any) => {
          const r    = await fetch(`/api/coding-tests/${t._id}/results`);
          const list = await r.json();
          return Array.isArray(list) ? list.map((s: any) => ({ ...s, testTitle: t.title })) : [];
        }))).flat();
        setRawCodingSubs(subs);
      } catch (e) { console.error(e); }
      finally { setCodingLoading(false); }
    })();

    // Communication history (speech practice)
    (async () => {
      try {
        setCommLoading(true);
        const res = await fetch('/api/communication-history');
        const data = await res.json();
        console.log('[SpeechLab] raw API response:', JSON.stringify(data).slice(0, 800));
        console.log('[SpeechLab] count:', Array.isArray(data) ? data.length : 'NOT ARRAY', 'status:', res.status);
        if (Array.isArray(data) && data.length > 0) {
          console.log('[SpeechLab] first record:', JSON.stringify(data[0]).slice(0, 300));
        }
        setCommHistory(Array.isArray(data) ? data : []);
      } catch (e) { console.error('Failed to load communication history:', e); }
      finally { setCommLoading(false); }
    })();
  }, []);

  // ── Derived ───────────────────────────────────────────────────────────────
  const programs = [...new Set(students.map(s => s.program).filter(Boolean))].sort();
  const years    = [...new Set(students.map(s => String(s.year)).filter(Boolean))].sort();
  const sections = [...new Set(students.map(s => s.section).filter(Boolean))].sort();

  // Every pillar is scoped to the same set — active students, matched by id — so the figures
  // tally with "Total Students", with each other, and with the Dean dashboard.
  const idOf = (v: any): string => String(v?._id ?? v ?? '');
  const studentById   = new Map<string, any>(students.map(s => [idOf(s._id || s.id), s]));
  const aptAttempts   = rawAptAttempts.filter((r: any) => studentById.has(idOf(r.userId)));
  const examResults   = rawExamResults.filter((r: any) => studentById.has(idOf(r.userId)));
  const commHistory   = rawCommHistory.filter((h: any) => studentById.has(idOf(h.userId)));
  const publishedSet  = new Set(publishedTestIds);
  const allCodingSubs = rawCodingSubs.filter((r: any) =>
    r.totalMarks > 0 && publishedSet.has(idOf(r.testId)) && studentById.has(idOf(r.studentId)));
  const subsForTest   = (testId: any) => rawCodingSubs.filter((r: any) => idOf(r.testId) === idOf(testId));
  const skillGapLoading = examLoading || studentsLoading || codingLoading || commLoading;

  const avgOf = (vals: number[]) => vals.length ? Math.round(vals.reduce((a, v) => a + v, 0) / vals.length) : 0;
  const codingPct = (r: any) => r.totalMarks > 0 ? (r.obtainedMarks / r.totalMarks) * 100 : 0;

  const classAvgScore = aptAttempts.length ? avgOf(aptAttempts.map(a => a.percentage || 0)) : null;

  const filtered = students.filter(s => {
    const q = searchQuery.toLowerCase();
    if (q && !s.name?.toLowerCase().includes(q) && !s.email?.toLowerCase().includes(q) && !s.rollNumber?.toLowerCase().includes(q)) return false;
    if (filterProgram && s.program !== filterProgram) return false;
    if (filterYear    && String(s.year) !== filterYear) return false;
    if (filterSection && s.section !== filterSection) return false;
    return true;
  });
  const hasFilters = searchQuery || filterProgram || filterYear || filterSection;

  // ── Skill Gap Derivations ─────────────────────────────────────────────────
  const rollByName = new Map(students.map(s => [s.name, s.rollNumber || '']));

  const codingTestGaps = (() => {
    const map = new Map<string, { total: number; sum: number; weak: { name: string; roll: string }[] }>();
    allCodingSubs.forEach((r: any) => {
      const pct = codingPct(r);
      const entry = map.get(r.testTitle) ?? { total: 0, sum: 0, weak: [] };
      entry.total += 1;
      entry.sum   += pct;
      if (pct < 60 && r.studentName && !entry.weak.find(w => w.name === r.studentName))
        entry.weak.push({ name: r.studentName, roll: r.rollNumber || '' });
      map.set(r.testTitle, entry);
    });
    return Array.from(map.entries())
      .map(([title, d]) => ({ subject: title, avg: Math.round(d.sum / d.total), attempts: d.total, weak: d.weak }))
      .sort((a, b) => a.avg - b.avg);
  })();

  const examSubjectGaps = (() => {
    const map = new Map<string, { total: number; sum: number; weak: { name: string; roll: string }[] }>();
    examResults.forEach(r => {
      const subj = r.subjectName || r.courseName || 'Unknown';
      const entry = map.get(subj) ?? { total: 0, sum: 0, weak: [] };
      entry.total += 1;
      entry.sum   += r.percentage || 0;
      if ((r.percentage || 0) < 60 && r.userName && !entry.weak.find(w => w.name === r.userName))
        entry.weak.push({ name: r.userName, roll: rollByName.get(r.userName) || '' });
      map.set(subj, entry);
    });
    return Array.from(map.entries())
      .map(([subject, d]) => ({ subject, avg: Math.round(d.sum / d.total), attempts: d.total, weak: d.weak }))
      .sort((a, b) => a.avg - b.avg);
  })();

  // ── Aptitude Category Gaps ────────────────────────────────────────────────
  const APT_CATS: Record<string, string[]> = {
    Quantitative: ['Time & Work','Time, Speed & Distance','Pipes & Cisterns','Profit & Loss','Percentages','Ratio & Proportion','Simple & Compound Interest','Averages','Number Systems','Permutation & Combination','Probability'],
    Logical:      ['Blood Relations','Seating Arrangements','Syllogisms','Coding & Decoding','Direction Sense','Number Series','Analogies','Statement & Conclusion','Puzzles','Input-Output'],
    Verbal:       ['Reading Comprehension','Sentence Completion','Error Spotting','Para Jumbles','Synonyms & Antonyms','Idioms & Phrases','Cloze Test','Fill in the Blanks'],
    'Data Interpretation': ['Bar Charts','Pie Charts','Line Graphs','Tables & Caselets'],
  };
  const aptTopicToCat = new Map<string, string>();
  Object.entries(APT_CATS).forEach(([cat, topics]) => topics.forEach(t => aptTopicToCat.set(t, cat)));

  const aptCategoryGaps = (() => {
    const map = new Map<string, { sum: number; count: number; weak: { name: string; roll: string }[] }>();
    aptAttempts.forEach(r => {
      const cat = aptTopicToCat.get(r.topic) || 'Other';
      const entry = map.get(cat) ?? { sum: 0, count: 0, weak: [] };
      entry.sum += r.percentage || 0; entry.count += 1;
      if ((r.percentage || 0) < 60 && r.userName && !entry.weak.find(w => w.name === r.userName))
        entry.weak.push({ name: r.userName, roll: rollByName.get(r.userName) || '' });
      map.set(cat, entry);
    });
    return Array.from(map.entries())
      .map(([cat, d]) => ({ subject: cat, avg: Math.round(d.sum / d.count), attempts: d.count, weak: d.weak }))
      .sort((a, b) => a.avg - b.avg);
  })();

  // ── Test Analysis KPIs ────────────────────────────────────────────────────
  const techAvgAll    = avgOf(examResults.map(r => r.percentage || 0));
  const aptAvgAll     = avgOf(aptAttempts.map(r => r.percentage || 0));
  const codingAvgAll  = avgOf(allCodingSubs.map(codingPct));

  // ── Speech Lab Derivations ────────────────────────────────────────────────
  // Latest scored attempt per student; missing scores stay null so they never skew averages
  const speechByStudent = (() => {
    const map = new Map<string, any>();
    const sorted = [...commHistory].sort((a: any, b: any) =>
      new Date(a.date || a.createdAt || 0).getTime() - new Date(b.date || b.createdAt || 0).getTime()
    );
    sorted.forEach((h: any) => {
      if (h.clarityScore == null && h.overallScore == null) return;
      const userId = idOf(h.userId);
      const stu = studentById.get(userId) || {};
      const existing = map.get(userId);
      map.set(userId, {
        userId,
        name:             stu.name       || h.userId?.name       || '—',
        roll:             stu.rollNumber || h.userId?.rollNumber || '—',
        batch:            stu.batch      || 'Unknown',
        attempts:         (existing?.attempts ?? 0) + 1,
        recentClarity:    h.clarityScore    ?? null,
        recentGrammar:    h.grammarScore    ?? null,
        recentConfidence: h.confidenceScore ?? null,
        recentOverall:    h.overallScore    ?? null,
        recentDate:       h.date || h.createdAt || '',
        recentPrompt:     h.prompt || '',
      });
    });
    return Array.from(map.values()).sort((a, b) =>
      new Date(b.recentDate).getTime() - new Date(a.recentDate).getTime()
    );
  })();
  const speechScored = speechByStudent.filter(s => s.recentOverall != null);
  const speechAvgOf = (key: 'recentOverall' | 'recentClarity' | 'recentGrammar' | 'recentConfidence') =>
    avgOf(speechByStudent.map(s => s[key]).filter((v: any) => v != null));

  // ── Speech by batch (lowest first) ──
  const speechByBatch = (() => {
    const map = new Map<string, { sum: number; count: number }>();
    speechScored.forEach(s => {
      const e = map.get(s.batch) ?? { sum: 0, count: 0 };
      e.sum += s.recentOverall; e.count += 1;
      map.set(s.batch, e);
    });
    return Array.from(map.entries())
      .map(([batch, d]) => ({ batch, avg: Math.round(d.sum / d.count), count: d.count }))
      .sort((a, b) => a.avg - b.avg);
  })();

  // ── Drill-down column/row helpers ────────────────────────────────────────
  const EXAM_COLS   = ['#', 'Name', 'Roll No', 'Subject', 'Marks', 'Total', '%', 'Date'];
  const examRow = (r: any, idx: number) => [
    idx + 1,
    r.userName || '—',
    studentById.get(idOf(r.userId))?.rollNumber || r.rollNumber || '—',
    r.subjectName || r.courseName || '—',
    r.score ?? '—',
    r.total ?? '—',
    `${Math.round(r.percentage || 0)}%`,
    r.date ? format(new Date(r.date), 'dd/MM/yyyy') : '—',
  ];

  const APT_COLS = ['#', 'Name', 'Roll No', 'Topic', 'Category', 'Score', 'Total', '%', 'Date'];
  const aptRow = (r: any, idx: number) => [
    idx + 1,
    r.userName || '—',
    studentById.get(idOf(r.userId))?.rollNumber || '—',
    r.topic || '—',
    aptTopicToCat.get(r.topic) || 'Other',
    r.score ?? '—',
    r.total ?? '—',
    `${Math.round(r.percentage || 0)}%`,
    r.date ? format(new Date(r.date), 'dd/MM/yyyy') : '—',
  ];

  const CODING_COLS = ['#', 'Name', 'Roll No', 'Test', 'Marks', 'Total', '%'];
  const codingRow = (r: any, idx: number) => {
    const pct = Math.round(codingPct(r));
    return [
      idx + 1,
      r.studentName || '—',
      studentById.get(idOf(r.studentId))?.rollNumber || r.rollNumber || '—',
      r.testTitle || '—',
      r.obtainedMarks ?? '—',
      r.totalMarks ?? '—',
      `${pct}%`,
    ];
  };

  const SPEECH_COLS = ['#', 'Name', 'Roll No', 'Attempts', 'Clarity /10', 'Grammar /10', 'Confidence /10', 'Overall /100', 'Last Practice'];
  const speechRow = (s: any, idx: number) => [
    idx + 1,
    s.name,
    s.roll || '—',
    s.attempts,
    s.recentClarity ?? '—',
    s.recentGrammar ?? '—',
    s.recentConfidence ?? '—',
    s.recentOverall ?? '—',
    s.recentDate ? format(new Date(s.recentDate), 'dd/MM/yyyy') : '—',
  ];

  const examsBySubject = (subj: string) => examResults.filter(r => (r.subjectName || r.courseName || 'Unknown') === subj);
  const codingByTest   = (title: string) => allCodingSubs.filter(r => r.testTitle === title);

  // ── Download handlers ─────────────────────────────────────────────────────
  const handleDownloadClass = async () => {
    setDownloading(true);
    try {
      const [aptRes, examRes] = await Promise.all([
        fetch('/api/aptitude-results').then(r => r.json()),
        fetch('/api/exam-results').then(r => r.json()),
      ]);
      const freshApt: AptitudeAttempt[] = Array.isArray(aptRes)  ? aptRes  : aptAttempts;
      const freshExam: any[]            = Array.isArray(examRes) ? examRes : [];
      downloadClassReport(students, freshApt, freshExam);
      toast({ title: 'Class report downloaded', description: 'Check your Downloads folder.' });
    } catch (e) {
      toast({ title: 'Download failed', variant: 'destructive' });
    } finally { setDownloading(false); }
  };

  const handleDownloadStudent = async (student: any) => {
    try {
      const uid = student._id || student.id;
      const [aptRes, examRes] = await Promise.all([
        fetch(`/api/aptitude-results${uid ? `?userId=${uid}` : ''}`).then(r => r.json()),
        fetch(`/api/exam-results${uid ? `?userId=${uid}` : ''}`).then(r => r.json()),
      ]);
      const studentApt: AptitudeAttempt[] = Array.isArray(aptRes)  ? aptRes  : aptAttempts.filter(a => a.userName === student.name);
      const studentExam: any[]            = Array.isArray(examRes) ? examRes : [];
      downloadStudentReport(student, studentApt, studentExam);
      toast({ title: `${student.name}'s report downloaded` });
    } catch (e) {
      toast({ title: 'Download failed', variant: 'destructive' });
    }
  };

  // ── Send feedback ─────────────────────────────────────────────────────────
  const sendFeedback = async () => {
    if (!selectedStudent || !feedbackMsg.trim()) return;
    setSendingFb(true);
    try {
      const teacher = getCurrentUser();
      if (!teacher) return;
      const { db } = await import('@/lib/mock-db');
      await db.createTeacherFeedback({
        teacherId: (teacher as any)._id || (teacher as any).id,
        studentId: selectedStudent._id || selectedStudent.id,
        message:   feedbackMsg,
        date:      new Date().toISOString(),
        read:      false,
      });
      toast({ title: 'Feedback sent', description: `Sent to ${selectedStudent.name}` });
      setFeedbackMsg('');
    } catch {
      toast({ title: 'Error sending feedback', variant: 'destructive' });
    } finally { setSendingFb(false); }
  };

  // ── Render ────────────────────────────────────────────────────────────────
  return (
    <div className="space-y-4 pb-6">
      {drill && <DrillModal data={drill} onClose={() => setDrill(null)} />}

      {/* ── Header ── */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-headline font-bold text-primary">Student Performance Hub</h1>
          <p className="text-sm text-muted-foreground">Evaluate students across all modules and send targeted feedback.</p>
        </div>
        <Button
          onClick={handleDownloadClass}
          disabled={downloading || students.length === 0}
          className="bg-green-600 hover:bg-green-700 text-white rounded-xl shadow-sm flex items-center gap-2 whitespace-nowrap"
        >
          <FileSpreadsheet className="h-4 w-4" />
          {downloading ? 'Generating…' : 'Download Class Report'}
        </Button>
      </div>

      {/* ── Summary cards ── */}
      <div className="grid grid-cols-3 gap-3">
        {[
          {
            label: 'Total Students',
            value: studentsLoading ? '…' : students.length,
            icon: Users, color: 'text-blue-600 bg-blue-50',
          },
          {
            label: 'Avg Aptitude Score',
            value: classAvgScore !== null ? `${classAvgScore}%` : studentsLoading ? '…' : 'No data',
            icon: TrendingUp, color: 'text-violet-600 bg-violet-50',
          },
          {
            label: 'Coding Submissions',
            value: codingLoading || studentsLoading ? '…' : allCodingSubs.length,
            icon: Code2, color: 'text-indigo-600 bg-indigo-50',
          },
        ].map(s => (
          <Card key={s.label} className="border-slate-200 shadow-sm">
            <CardContent className="flex items-center gap-3 pt-4 pb-4">
              <div className={`p-2.5 rounded-xl ${s.color}`}><s.icon className="h-4 w-4" /></div>
              <div>
                <p className="text-lg font-bold text-slate-900">{s.value}</p>
                <p className="text-[11px] text-slate-500">{s.label}</p>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* ── Tabs ── */}
      <Tabs defaultValue="students" className="w-full">
        <TabsList className="mb-2">
          <TabsTrigger value="students" className="flex items-center gap-1.5">
            <GraduationCap className="h-4 w-4" /> Class Overview
          </TabsTrigger>
          <TabsTrigger value="progress" className="flex items-center gap-1.5">
            <LineChart className="h-4 w-4" /> Technical Progress
          </TabsTrigger>
          <TabsTrigger value="coding" className="flex items-center gap-1.5">
            <Code2 className="h-4 w-4" /> Coding Tests
          </TabsTrigger>
          <TabsTrigger value="testanalysis" className="flex items-center gap-1.5">
            <Brain className="h-4 w-4" /> Test Analysis
          </TabsTrigger>
          <TabsTrigger value="skillgap" className="flex items-center gap-1.5">
            <AlertTriangle className="h-4 w-4" /> Skill Gap
          </TabsTrigger>
          <TabsTrigger value="speechlab" className="flex items-center gap-1.5">
            <Mic className="h-4 w-4" /> Speech Lab
          </TabsTrigger>
        </TabsList>

        {/* ── Tab 1: Class Overview ── */}
        <TabsContent value="students">
          <Card className="border-none shadow-lg">
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <CardTitle className="font-headline flex items-center gap-2 text-base">
                  <GraduationCap className="h-4 w-4" /> Class Overview
                  {hasFilters && (
                    <Badge className="ml-1 bg-indigo-100 text-indigo-700 text-xs font-normal">
                      {filtered.length} of {students.length}
                    </Badge>
                  )}
                </CardTitle>
                {hasFilters && (
                  <Button variant="ghost" size="sm" className="text-xs gap-1 text-slate-500"
                    onClick={() => { setSearchQuery(''); setFilterProgram(''); setFilterYear(''); setFilterSection(''); }}>
                    <X className="h-3.5 w-3.5" /> Clear filters
                  </Button>
                )}
              </div>
              <CardDescription className="text-xs">
                Click <strong>View</strong> to see student details and send feedback.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {/* Filter bar */}
              <div className="flex flex-wrap gap-2 mb-3">
                <div className="relative flex-1 min-w-40">
                  <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                  <Input
                    placeholder="Search name, email or roll no…"
                    className="pl-9 h-9 rounded-xl text-sm"
                    value={searchQuery}
                    onChange={e => setSearchQuery(e.target.value)}
                  />
                </div>
                <Select value={filterProgram || '__all__'} onValueChange={v => setFilterProgram(v === '__all__' ? '' : v)}>
                  <SelectTrigger className="h-9 w-36 rounded-xl text-sm">
                    <Filter className="h-3.5 w-3.5 mr-1.5 text-slate-400" />
                    <SelectValue placeholder="Program" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__all__">All Programs</SelectItem>
                    {programs.map(p => <SelectItem key={p} value={p}>{p}</SelectItem>)}
                  </SelectContent>
                </Select>
                <Select value={filterYear || '__all__'} onValueChange={v => setFilterYear(v === '__all__' ? '' : v)}>
                  <SelectTrigger className="h-9 w-28 rounded-xl text-sm">
                    <SelectValue placeholder="Year" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__all__">All Years</SelectItem>
                    {years.map(y => <SelectItem key={y} value={y}>Year {y}</SelectItem>)}
                  </SelectContent>
                </Select>
                <Select value={filterSection || '__all__'} onValueChange={v => setFilterSection(v === '__all__' ? '' : v)}>
                  <SelectTrigger className="h-9 w-32 rounded-xl text-sm">
                    <SelectValue placeholder="Section" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__all__">All Sections</SelectItem>
                    {sections.map(s => <SelectItem key={s} value={s}>Section {s}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>

              <div className="overflow-x-auto">
                {studentsLoading ? (
                  <div className="flex justify-center py-10">
                    <Loader2 className="h-6 w-6 animate-spin text-indigo-500" />
                  </div>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Student</TableHead>
                        <TableHead>Roll No.</TableHead>
                        <TableHead>Batch / Section</TableHead>
                        <TableHead className="text-right">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filtered.length === 0 ? (
                        <TableRow>
                          <TableCell colSpan={4} className="text-center py-8 text-muted-foreground">
                            No students found.
                          </TableCell>
                        </TableRow>
                      ) : filtered.map(student => (
                        <TableRow key={student._id || student.id}>
                          <TableCell>
                            <div className="font-medium">{student.name}</div>
                            <div className="text-xs text-muted-foreground">{student.email}</div>
                          </TableCell>
                          <TableCell>
                            <span className="text-xs font-mono text-slate-600">{student.rollNumber || '—'}</span>
                          </TableCell>
                          <TableCell>
                            <div className="flex flex-wrap gap-1">
                              {student.program && <Badge variant="outline" className="text-[10px] bg-emerald-50 text-emerald-700 border-emerald-200">{student.program}</Badge>}
                              {student.year    && <Badge variant="outline" className="text-[10px] bg-blue-50 text-blue-700 border-blue-200">Y{student.year}</Badge>}
                              {student.section && <Badge variant="outline" className="text-[10px] bg-violet-50 text-violet-700 border-violet-200">§{student.section}</Badge>}
                              {!student.program && !student.year && !student.section && <span className="text-xs text-slate-400">—</span>}
                            </div>
                          </TableCell>
                          <TableCell className="text-right">
                            <div className="flex items-center justify-end gap-2">
                              <Button variant="ghost" size="sm"
                                onClick={() => { setSelectedStudent(student); setFeedbackMsg(''); }}>
                                <Eye className="h-4 w-4 mr-1" />View
                              </Button>
                              <Button variant="outline" size="sm"
                                onClick={() => handleDownloadStudent(student)}
                                className="text-green-700 border-green-300 hover:bg-green-50"
                                title="Download student Excel report">
                                <Download className="h-4 w-4" />
                              </Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* ── Tab 2: Technical Progress ── */}
        <TabsContent value="progress">
          <AITestComparison />
        </TabsContent>

        {/* ── Tab 3: Coding Tests ── */}
        <TabsContent value="coding">
          <Card className="border-none shadow-lg">
            <CardHeader>
              <CardTitle className="font-headline flex items-center gap-2 text-base">
                <Code2 className="h-4 w-4" /> Coding Test Reports
              </CardTitle>
              <CardDescription className="text-xs">
                Click a test to expand and view per-student scores.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {codingLoading ? (
                <div className="flex justify-center py-10">
                  <Loader2 className="h-6 w-6 animate-spin text-emerald-500" />
                </div>
              ) : codingTests.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-8">No coding tests scheduled yet.</p>
              ) : (
                <div className="space-y-3">
                  {codingTests.map(t => {
                    const totalMarks = (t.problems || []).reduce((s: number, p: any) => s + (p.marks || 0), 0);
                    const subs  = subsForTest(t._id);
                    const isOpen = expandedTestId === t._id;
                    return (
                      <div key={t._id} className="border border-slate-200 rounded-xl overflow-hidden">
                        <button type="button"
                          onClick={() => setExpandedTestId(isOpen ? null : t._id)}
                          className="w-full flex items-center justify-between gap-3 p-3 bg-slate-50 hover:bg-slate-100 transition-colors text-left">
                          <div className="flex items-center gap-2 flex-wrap">
                            <p className="font-semibold text-slate-900 text-sm">{t.title}</p>
                            <Badge variant="outline" className="text-[10px]">{(t.problems || []).length} problem(s)</Badge>
                            <Badge variant="outline" className="text-[10px]">Total: {totalMarks} marks</Badge>
                            <Badge className="text-[10px] bg-emerald-100 text-emerald-700">{subs.length} submission(s)</Badge>
                          </div>
                          <ChevronRight className={`h-4 w-4 text-slate-400 transition-transform ${isOpen ? 'rotate-90' : ''}`} />
                        </button>
                        {isOpen && (
                          <div className="p-3 space-y-2">
                            {subs.length === 0 ? (
                              <p className="text-sm text-muted-foreground text-center py-4">No submissions yet.</p>
                            ) : (
                              subs.slice().sort((a: any, b: any) => b.obtainedMarks - a.obtainedMarks).map((r: any) => (
                                <div key={r._id} className="p-2 rounded-lg bg-slate-50 border border-slate-200">
                                  <div className="flex items-center gap-2 flex-wrap">
                                    <p className="font-medium text-sm text-slate-900">{r.studentName}</p>
                                    <span className="text-xs text-slate-400">{r.rollNumber}</span>
                                    {r.section && <Badge variant="outline" className="text-[10px]">{r.program} Y{r.year} §{r.section}</Badge>}
                                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700">
                                      {r.obtainedMarks}/{r.totalMarks} marks
                                    </span>
                                  </div>
                                  <div className="flex flex-wrap gap-2 text-xs text-slate-500 mt-1">
                                    {(r.answers || []).map((a: any) => {
                                      const p = (t.problems || []).find((x: any) => x.problemId === a.problemId);
                                      return (
                                        <span key={a.problemId} className="px-2 py-0.5 rounded-full bg-white border border-slate-200">
                                          {p?.title || 'Problem'}: {a.marksAwarded}/{p?.marks ?? 0} ({a.passedCount}/{a.totalCount} tests)
                                        </span>
                                      );
                                    })}
                                  </div>
                                </div>
                              ))
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* ── Tab 4: Test Analysis ── */}
        <TabsContent value="testanalysis">
          <div className="space-y-4">
            {/* 4-pillar KPI strip */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {[
                { label: 'Technical Avg',  value: techAvgAll,   count: examResults.length,    unit: 'attempts', color: 'bg-indigo-500',  icon: Trophy },
                { label: 'Aptitude Avg',   value: aptAvgAll,    count: aptAttempts.length,    unit: 'attempts', color: 'bg-amber-500',   icon: Brain  },
                { label: 'Coding Avg',     value: codingAvgAll, count: allCodingSubs.length,  unit: 'submissions', color: 'bg-emerald-500', icon: Code2  },
                { label: 'Speech Avg',     value: speechAvgOf('recentOverall'),
                  count: speechScored.length, unit: 'students', color: 'bg-violet-500', icon: Mic },
              ].map(p => (
                <Card key={p.label} className="border-slate-200 shadow-sm">
                  <CardContent className="pt-4 pb-4 flex flex-col items-center text-center gap-1.5">
                    <div className={`p-2 rounded-xl text-white ${p.color}`}><p.icon className="h-4 w-4" /></div>
                    <p className="text-2xl font-black text-slate-900">{p.value}%</p>
                    <p className="text-xs font-semibold text-slate-600">{p.label}</p>
                    <p className="text-[10px] text-slate-400">{p.count} {p.unit}</p>
                    <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden mt-1">
                      <div className={`h-full rounded-full ${p.color}`} style={{ width: `${p.value}%` }} />
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>

            {/* Technical score distribution */}
            <Card className="border-none shadow-lg">
              <CardHeader className="pb-3">
                <CardTitle className="font-headline flex items-center gap-2 text-base">
                  <Trophy className="h-4 w-4 text-indigo-500" /> Technical — Score Distribution
                </CardTitle>
                <CardDescription className="text-xs">How exam attempts are distributed across score bands.</CardDescription>
              </CardHeader>
              <CardContent>
                {examResults.length === 0
                  ? <p className="text-sm text-muted-foreground text-center py-6">No technical exam results yet.</p>
                  : (
                    <div className="space-y-3">
                      {[
                        { label: 'Excellent (≥80%)', min: 80, max: 101, color: 'bg-green-500', text: 'text-green-700' },
                        { label: 'Good (60–79%)',    min: 60, max: 80,  color: 'bg-indigo-500', text: 'text-indigo-700' },
                        { label: 'Average (40–59%)', min: 40, max: 60,  color: 'bg-amber-400',  text: 'text-amber-700' },
                        { label: 'Weak (<40%)',       min: 0,  max: 40,  color: 'bg-red-500',    text: 'text-red-600'   },
                      ].map(b => {
                        const count = examResults.filter(r=>(r.percentage||0)>=b.min&&(r.percentage||0)<b.max).length;
                        const pct = examResults.length ? Math.round((count/examResults.length)*100) : 0;
                        return (
                          <div key={b.label} className="space-y-1">
                            <div className="flex items-center justify-between text-xs">
                              <span className={`font-semibold ${b.text}`}>{b.label}</span>
                              <span className="text-slate-500">{count} attempt{count!==1?'s':''} ({pct}%)</span>
                            </div>
                            <div className="w-full bg-slate-100 rounded-full h-2">
                              <div className={`${b.color} h-2 rounded-full transition-all`} style={{ width: `${pct}%` }} />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
              </CardContent>
            </Card>

            {/* Aptitude category breakdown */}
            <Card className="border-none shadow-lg">
              <CardHeader className="pb-3">
                <CardTitle className="font-headline flex items-center gap-2 text-base">
                  <Brain className="h-4 w-4 text-amber-500" /> Aptitude — By Category
                </CardTitle>
                <CardDescription className="text-xs">Average aptitude score per category across all students.</CardDescription>
              </CardHeader>
              <CardContent>
                {aptCategoryGaps.length === 0
                  ? <p className="text-sm text-muted-foreground text-center py-6">No aptitude data yet.</p>
                  : (
                    <div className="space-y-3">
                      {aptCategoryGaps.map(({ subject, avg, attempts, weak }) => {
                        const color = avg>=70?'bg-green-500':avg>=50?'bg-yellow-400':'bg-red-500';
                        const text  = avg>=70?'text-green-700':avg>=50?'text-yellow-700':'text-red-600';
                        return (
                          <div key={subject} className="space-y-1.5">
                            <div className="flex items-center justify-between text-sm">
                              <span className="font-medium text-slate-800">{subject}</span>
                              <div className="flex items-center gap-3">
                                {weak.length>0 && <span className="text-xs text-red-500 flex items-center gap-1"><AlertTriangle className="h-3 w-3" />{weak.length} &lt;60%</span>}
                                <span className={`font-bold text-sm ${text}`}>{avg}%</span>
                                <span className="text-xs text-slate-400">{attempts} attempt{attempts>1?'s':''}</span>
                              </div>
                            </div>
                            <div className="w-full bg-slate-100 rounded-full h-2.5">
                              <div className={`${color} h-2.5 rounded-full transition-all`} style={{ width: `${avg}%` }} />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
              </CardContent>
            </Card>

            {/* Coding summary */}
            <Card className="border-none shadow-lg">
              <CardHeader className="pb-3">
                <CardTitle className="font-headline flex items-center gap-2 text-base">
                  <Code2 className="h-4 w-4 text-emerald-500" /> Coding — Score Distribution
                </CardTitle>
                <CardDescription className="text-xs">How coding submissions are distributed across score bands.</CardDescription>
              </CardHeader>
              <CardContent>
                {allCodingSubs.length === 0
                  ? <p className="text-sm text-muted-foreground text-center py-6">No coding submissions yet.</p>
                  : (
                    <div className="space-y-3">
                      {[
                        { label: 'Excellent (≥80%)', min: 80, max: 101, color: 'bg-green-500',  text: 'text-green-700'  },
                        { label: 'Good (60–79%)',    min: 60, max: 80,  color: 'bg-emerald-500',text: 'text-emerald-700'},
                        { label: 'Average (40–59%)', min: 40, max: 60,  color: 'bg-amber-400',  text: 'text-amber-700'  },
                        { label: 'Weak (<40%)',       min: 0,  max: 40,  color: 'bg-red-500',    text: 'text-red-600'    },
                      ].map(b => {
                        const count = allCodingSubs.filter((r:any)=>{const p=r.totalMarks>0?(r.obtainedMarks/r.totalMarks)*100:0;return p>=b.min&&p<b.max;}).length;
                        const pct = allCodingSubs.length ? Math.round((count/allCodingSubs.length)*100) : 0;
                        return (
                          <div key={b.label} className="space-y-1">
                            <div className="flex items-center justify-between text-xs">
                              <span className={`font-semibold ${b.text}`}>{b.label}</span>
                              <span className="text-slate-500">{count} submission{count!==1?'s':''} ({pct}%)</span>
                            </div>
                            <div className="w-full bg-slate-100 rounded-full h-2">
                              <div className={`${b.color} h-2 rounded-full transition-all`} style={{ width: `${pct}%` }} />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
              </CardContent>
            </Card>

            {/* Speech summary */}
            <Card className="border-none shadow-lg">
              <CardHeader className="pb-3">
                <CardTitle className="font-headline flex items-center gap-2 text-base">
                  <Mic className="h-4 w-4 text-violet-500" /> Speech — Score Distribution
                </CardTitle>
                <CardDescription className="text-xs">How students' recent overall speech scores are distributed.</CardDescription>
              </CardHeader>
              <CardContent>
                {speechByStudent.length === 0
                  ? <p className="text-sm text-muted-foreground text-center py-6">No speech practice data yet.</p>
                  : (
                    <div className="space-y-3">
                      {[
                        { label: 'Excellent (≥80)', min: 80, max: 101, color: 'bg-green-500',  text: 'text-green-700'  },
                        { label: 'Good (60–79)',     min: 60, max: 80,  color: 'bg-violet-500', text: 'text-violet-700' },
                        { label: 'Average (40–59)',  min: 40, max: 60,  color: 'bg-amber-400',  text: 'text-amber-700'  },
                        { label: 'Weak (<40)',        min: 0,  max: 40,  color: 'bg-red-500',    text: 'text-red-600'    },
                      ].map(b => {
                        const count = speechScored.filter(s=>s.recentOverall>=b.min&&s.recentOverall<b.max).length;
                        const pct = speechScored.length ? Math.round((count/speechScored.length)*100) : 0;
                        return (
                          <div key={b.label} className="space-y-1">
                            <div className="flex items-center justify-between text-xs">
                              <span className={`font-semibold ${b.text}`}>{b.label}</span>
                              <span className="text-slate-500">{count} student{count!==1?'s':''} ({pct}%)</span>
                            </div>
                            <div className="w-full bg-slate-100 rounded-full h-2">
                              <div className={`${b.color} h-2 rounded-full transition-all`} style={{ width: `${pct}%` }} />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* ── Tab 5: Skill Gap Analysis ── */}
        <TabsContent value="skillgap" className="space-y-5">
          {skillGapLoading ? (
            <div className="flex justify-center py-20"><Loader2 className="h-8 w-8 animate-spin text-violet-500" /></div>
          ) : (() => {
            // Derived pillar averages & weak counts
            const techAvg      = examResults.length    ? Math.round(examResults.reduce((a,r)=>a+(r.percentage||0),0)/examResults.length) : 0;
            const techWeak     = examResults.filter(r=>(r.percentage||0)<60).length;
            const aptAvg       = aptAttempts.length    ? Math.round(aptAttempts.reduce((a,r)=>a+(r.percentage||0),0)/aptAttempts.length) : 0;
            const aptWeak      = aptAttempts.filter(r=>(r.percentage||0)<60).length;
            const codingPcts   = allCodingSubs.map(codingPct);
            const codingAvgPct = codingPcts.length ? Math.round(codingPcts.reduce((a,v)=>a+v,0)/codingPcts.length) : 0;
            const codingWeak   = codingPcts.filter(p=>p<60).length;
            const speechScores = speechScored.map(s=>s.recentOverall as number);
            const speechAvgPct = speechScores.length ? Math.round(speechScores.reduce((a,v)=>a+v,0)/speechScores.length) : 0;
            const speechWeak   = speechScores.filter(v=>v<60).length;

            const pillarData = [
              { name:'Technical', avg:techAvg,      weak:techWeak,    count:examResults.length,   color:'#6366f1' },
              { name:'Aptitude',  avg:aptAvg,        weak:aptWeak,     count:aptAttempts.length,   color:'#f59e0b' },
              { name:'Coding',    avg:codingAvgPct,  weak:codingWeak,  count:allCodingSubs.length, color:'#10b981' },
              { name:'Speech',    avg:speechAvgPct,  weak:speechWeak,  count:speechScores.length,  color:'#8b5cf6' },
            ];
            const atRiskData = pillarData.filter(p=>p.weak>0).map(p=>({ name:`${p.name} <60%`, value:p.weak, color:p.color }));

            // Bar chart data shapes matching dean
            const techBarData  = examSubjectGaps.map(g=>({ name:g.subject, avg:g.avg, weak:g.weak.length }));
            const aptBarData   = aptCategoryGaps.map(g=>({ name:g.subject, avg:g.avg, count:g.attempts, weak:g.weak.length }));
            const codingBarData= codingTestGaps.map(g=>({ name:g.subject, avg:g.avg, weak:g.weak.length }));

            return (
              <>
                {/* 4-pillar KPI strip */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {pillarData.map(p => (
                    <Card key={p.name} className="border-slate-200 shadow-sm">
                      <CardContent className="pt-4 pb-4 flex flex-col items-center text-center gap-1.5">
                        <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                          <div className="h-full rounded-full transition-all" style={{ width:`${p.avg}%`, background:p.color }} />
                        </div>
                        <p className="text-2xl font-black text-slate-900 leading-none mt-1">{p.avg}%</p>
                        <p className="text-xs font-semibold text-slate-700">{p.name}</p>
                        <p className="text-[10px] text-slate-400">{p.count} attempt{p.count!==1?'s':''}</p>
                        {p.weak>0 && <span className="text-[10px] font-semibold text-red-500 bg-red-50 px-2 py-0.5 rounded-full">{p.weak} below 60%</span>}
                      </CardContent>
                    </Card>
                  ))}
                </div>

                {/* All-pillar bar + at-risk donut */}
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
                          <BarChart data={pillarData} margin={{ top:8, right:24, left:-16, bottom:0 }}>
                            <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                            <XAxis dataKey="name" tick={{ fontSize:11 }} />
                            <YAxis domain={[0,100]} tick={{ fontSize:10 }} />
                            <Tooltip contentStyle={{ fontSize:11, borderRadius:8 }}
                              formatter={(v:any,_:any,props:any)=>[`${v}% (${props.payload.weak} below 60%)`,'Avg']} />
                            <Bar dataKey="avg" name="Avg %" radius={[6,6,0,0]} maxBarSize={48}>
                              {pillarData.map(p=><Cell key={p.name} fill={p.color} />)}
                            </Bar>
                          </BarChart>
                        </ResponsiveContainer>
                      )}
                      <div className="flex flex-wrap justify-center gap-x-4 gap-y-1 mt-2">
                        {pillarData.map(p=>(
                          <div key={p.name} className="flex items-center gap-1.5 text-xs text-slate-600">
                            <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ background:p.color }} />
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
                            {chartsMounted && (
                              <ResponsiveContainer width="100%" height={200}>
                                <PieChart>
                                  <Pie data={atRiskData} dataKey="value" nameKey="name"
                                    cx="50%" cy="50%" innerRadius={52} outerRadius={80} paddingAngle={3}
                                    style={{ cursor:'pointer' }}
                                    onClick={(entry:any) => {
                                      const pillar = entry.name.split(' ')[0];
                                      if (pillar === 'Technical') {
                                        const rows = examResults.filter(r=>(r.percentage||0)<60);
                                        openDrill({ title:'Technical — Below 60%', subtitle:`${rows.length} attempt(s)`, columns: EXAM_COLS, rows: rows.map(examRow) });
                                      } else if (pillar === 'Aptitude') {
                                        const rows = aptAttempts.filter(r=>(r.percentage||0)<60);
                                        openDrill({ title:'Aptitude — Below 60%', subtitle:`${rows.length} attempt(s)`, columns: APT_COLS, rows: rows.map(aptRow) });
                                      } else if (pillar === 'Coding') {
                                        const rows = allCodingSubs.filter(r=>codingPct(r)<60);
                                        openDrill({ title:'Coding — Below 60%', subtitle:`${rows.length} submission(s)`, columns: CODING_COLS, rows: rows.map(codingRow) });
                                      } else {
                                        const rows = speechScored.filter(s=>s.recentOverall<60);
                                        openDrill({ title:'Speech — Below 60%', subtitle:`${rows.length} student(s)`, columns: SPEECH_COLS, rows: rows.map(speechRow) });
                                      }
                                    }}>
                                    {atRiskData.map((d,i)=><Cell key={i} fill={d.color} />)}
                                  </Pie>
                                  <Tooltip contentStyle={{ fontSize:11, borderRadius:8 }}
                                    formatter={(v:any,n:any)=>[v,n]} />
                                </PieChart>
                              </ResponsiveContainer>
                            )}
                            <div className="flex flex-wrap justify-center gap-x-3 gap-y-1 mt-1">
                              {atRiskData.map(d=>(
                                <div key={d.name} className="flex items-center gap-1.5 text-xs text-slate-600">
                                  <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ background:d.color }} />
                                  {d.name}: <strong className="ml-0.5">{d.value}</strong>
                                </div>
                              ))}
                            </div>
                          </>
                        )}
                    </CardContent>
                  </Card>
                </div>

                {/* 4 per-pillar breakdown bar charts */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                  {/* Technical by subject */}
                  <Card className="border-slate-200 shadow-sm">
                    <CardHeader className="pb-1">
                      <CardTitle className="text-sm font-semibold text-slate-700 flex items-center gap-2">
                        <span className="w-2.5 h-2.5 rounded-full bg-indigo-500 shrink-0" /> Technical — By Subject
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                      {techBarData.length === 0
                        ? <p className="text-sm text-slate-400 text-center py-8">No exam results yet.</p>
                        : chartsMounted && (
                          <ResponsiveContainer width="100%" height={Math.max(200, techBarData.length*36)}>
                            <BarChart data={techBarData} layout="vertical" margin={{ top:4, right:24, left:8, bottom:0 }}>
                              <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" horizontal={false} />
                              <XAxis type="number" domain={[0,100]} tick={{ fontSize:10 }} />
                              <YAxis dataKey="name" type="category" width={140}
                                tick={({ x,y,payload }:any)=>{
                                  const lbl=payload.value.length>18?payload.value.slice(0,17)+'…':payload.value;
                                  return <text x={x} y={y} dy={4} textAnchor="end" fontSize={10} fill="#475569">{lbl}</text>;
                                }} />
                              <Tooltip contentStyle={{ fontSize:11, borderRadius:8 }} formatter={(v:any,_:any,props:any)=>[`${v}% · ${props.payload.weak} below 60%`,'Avg']} />
                              <Bar dataKey="avg" radius={[0,4,4,0]} maxBarSize={18} style={{ cursor:'pointer' }}
                                onClick={(d:any) => {
                                  const rows = examsBySubject(d.name);
                                  openDrill({ title:`Technical — ${d.name}`, subtitle:`Avg ${d.avg}% · ${d.weak} below 60%`, columns: EXAM_COLS, rows: rows.map(examRow) });
                                }}>
                                {techBarData.map(d=><Cell key={d.name} fill={pctHex(d.avg)} />)}
                              </Bar>
                            </BarChart>
                          </ResponsiveContainer>
                        )}
                    </CardContent>
                  </Card>

                  {/* Aptitude by category */}
                  <Card className="border-slate-200 shadow-sm">
                    <CardHeader className="pb-1">
                      <CardTitle className="text-sm font-semibold text-slate-700 flex items-center gap-2">
                        <span className="w-2.5 h-2.5 rounded-full bg-amber-500 shrink-0" /> Aptitude — By Category
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                      {aptBarData.length === 0
                        ? <p className="text-sm text-slate-400 text-center py-8">No aptitude data yet.</p>
                        : chartsMounted && (
                          <ResponsiveContainer width="100%" height={Math.max(200, aptBarData.length*36)}>
                            <BarChart data={aptBarData} layout="vertical" margin={{ top:4, right:24, left:8, bottom:0 }}>
                              <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" horizontal={false} />
                              <XAxis type="number" domain={[0,100]} tick={{ fontSize:10 }} />
                              <YAxis dataKey="name" type="category" width={140}
                                tick={({ x,y,payload }:any)=>{
                                  const lbl=payload.value.length>18?payload.value.slice(0,17)+'…':payload.value;
                                  return <text x={x} y={y} dy={4} textAnchor="end" fontSize={10} fill="#475569">{lbl}</text>;
                                }} />
                              <Tooltip contentStyle={{ fontSize:11, borderRadius:8 }} formatter={(v:any,_:any,props:any)=>[`${v}% (${props.payload.count} attempts)`,'Avg']} />
                              <Bar dataKey="avg" radius={[0,4,4,0]} maxBarSize={18} style={{ cursor:'pointer' }}
                                onClick={(d:any) => {
                                  const rows = aptAttempts.filter(r => (aptTopicToCat.get(r.topic) || 'Other') === d.name);
                                  openDrill({ title:`Aptitude — ${d.name}`, subtitle:`Avg ${d.avg}% · ${d.weak} below 60%`, columns: APT_COLS, rows: rows.map(aptRow) });
                                }}>
                                {aptBarData.map(d=><Cell key={d.name} fill={pctHex(d.avg)} />)}
                              </Bar>
                            </BarChart>
                          </ResponsiveContainer>
                        )}
                    </CardContent>
                  </Card>

                  {/* Coding by test */}
                  <Card className="border-slate-200 shadow-sm">
                    <CardHeader className="pb-1">
                      <CardTitle className="text-sm font-semibold text-slate-700 flex items-center gap-2">
                        <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 shrink-0" /> Coding — By Test
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                      {codingBarData.length === 0
                        ? <p className="text-sm text-slate-400 text-center py-8">No coding submissions yet.</p>
                        : chartsMounted && (
                          <ResponsiveContainer width="100%" height={Math.max(200, codingBarData.length*36)}>
                            <BarChart data={codingBarData} layout="vertical" margin={{ top:4, right:24, left:8, bottom:0 }}>
                              <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" horizontal={false} />
                              <XAxis type="number" domain={[0,100]} tick={{ fontSize:10 }} />
                              <YAxis dataKey="name" type="category" width={140}
                                tick={({ x,y,payload }:any)=>{
                                  const lbl=payload.value.length>18?payload.value.slice(0,17)+'…':payload.value;
                                  return <text x={x} y={y} dy={4} textAnchor="end" fontSize={10} fill="#475569">{lbl}</text>;
                                }} />
                              <Tooltip contentStyle={{ fontSize:11, borderRadius:8 }} formatter={(v:any,_:any,props:any)=>[`${v}% · ${props.payload.weak} below 60%`,'Avg']} />
                              <Bar dataKey="avg" radius={[0,4,4,0]} maxBarSize={18} style={{ cursor:'pointer' }}
                                onClick={(d:any) => {
                                  const rows = codingByTest(d.name);
                                  openDrill({ title:`Coding — ${d.name}`, subtitle:`Avg ${d.avg}% · ${d.weak} below 60%`, columns: CODING_COLS, rows: rows.map(codingRow) });
                                }}>
                                {codingBarData.map(d=><Cell key={d.name} fill={pctHex(d.avg)} />)}
                              </Bar>
                            </BarChart>
                          </ResponsiveContainer>
                        )}
                    </CardContent>
                  </Card>

                  {/* Speech by batch */}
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
                          <ResponsiveContainer width="100%" height={Math.max(200, speechByBatch.length*36)}>
                            <BarChart data={speechByBatch} layout="vertical" margin={{ top:4, right:24, left:8, bottom:0 }}>
                              <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" horizontal={false} />
                              <XAxis type="number" domain={[0,100]} tick={{ fontSize:10 }} />
                              <YAxis dataKey="batch" type="category" width={100}
                                tick={({ x,y,payload }:any)=>{
                                  const lbl=payload.value.length>14?payload.value.slice(0,13)+'…':payload.value;
                                  return <text x={x} y={y} dy={4} textAnchor="end" fontSize={10} fill="#475569">{lbl}</text>;
                                }} />
                              <Tooltip contentStyle={{ fontSize:11, borderRadius:8 }} formatter={(v:any,_:any,props:any)=>[`${v}/100 (${props.payload.count} students)`,'Avg']} />
                              <Bar dataKey="avg" radius={[0,4,4,0]} maxBarSize={18} style={{ cursor:'pointer' }}
                                onClick={(d:any) => {
                                  const list = speechScored.filter(s => s.batch === d.batch);
                                  openDrill({ title:`Speech — ${d.batch}`, subtitle:`${list.length} student(s) · Avg ${d.avg}/100`, columns: SPEECH_COLS, rows: list.map(speechRow) });
                                }}>
                                {speechByBatch.map(d=><Cell key={d.batch} fill={pctHex(d.avg)} />)}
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
        {/* ── Tab 6: Speech Lab ── */}
        <TabsContent value="speechlab">
          {commLoading ? (
            <div className="flex justify-center py-20"><Loader2 className="h-8 w-8 animate-spin text-violet-500" /></div>
          ) : speechByStudent.length === 0 ? (
            <Card className="border-none shadow-lg">
              <CardContent className="py-16 text-center text-sm text-muted-foreground">
                No speech practice attempts yet.
                {commHistory.length > 0 && (
                  <p className="mt-2 text-xs text-amber-600">({commHistory.length} raw records found but could not be matched to students)</p>
                )}
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-4">
              {/* KPI strip */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {(() => {
                  return [
                    { label: 'Overall Avg',    value: speechAvgOf('recentOverall'),    max: 100, color: 'bg-violet-500', text: 'text-violet-700' },
                    { label: 'Clarity Avg',    value: speechAvgOf('recentClarity'),    max: 10,  color: 'bg-indigo-500', text: 'text-indigo-700' },
                    { label: 'Grammar Avg',    value: speechAvgOf('recentGrammar'),    max: 10,  color: 'bg-emerald-500',text: 'text-emerald-700' },
                    { label: 'Confidence Avg', value: speechAvgOf('recentConfidence'), max: 10,  color: 'bg-amber-500',  text: 'text-amber-700' },
                  ].map(k => (
                    <Card key={k.label} className="border-slate-200 shadow-sm">
                      <CardContent className="pt-4 pb-4 flex flex-col items-center text-center gap-1.5">
                        <p className={`text-2xl font-black ${k.text}`}>{k.value}<span className="text-xs font-normal text-slate-400">/{k.max}</span></p>
                        <p className="text-xs font-semibold text-slate-600">{k.label}</p>
                        <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                          <div className={`h-full rounded-full ${k.color}`} style={{ width: `${(k.value / k.max) * 100}%` }} />
                        </div>
                      </CardContent>
                    </Card>
                  ));
                })()}
              </div>

              {/* Score distribution + batch bars side by side */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <Card className="border-none shadow-lg">
                  <CardHeader className="pb-3">
                    <CardTitle className="font-headline flex items-center gap-2 text-base">
                      <Mic className="h-4 w-4 text-violet-500" /> Score Distribution
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    {[
                      { label: 'Excellent (≥80)', min: 80, max: 101, color: 'bg-green-500',  text: 'text-green-700'  },
                      { label: 'Good (60–79)',    min: 60, max: 80,  color: 'bg-violet-500', text: 'text-violet-700' },
                      { label: 'Average (40–59)', min: 40, max: 60,  color: 'bg-amber-400',  text: 'text-amber-700'  },
                      { label: 'Weak (<40)',       min: 0,  max: 40,  color: 'bg-red-500',    text: 'text-red-600'    },
                    ].map(b => {
                      const count = speechScored.filter(s => s.recentOverall >= b.min && s.recentOverall < b.max).length;
                      const pct   = speechScored.length ? Math.round((count / speechScored.length) * 100) : 0;
                      return (
                        <div key={b.label} className="space-y-1">
                          <div className="flex justify-between text-xs">
                            <span className={`font-semibold ${b.text}`}>{b.label}</span>
                            <button
                              className="text-slate-500 hover:text-violet-600 transition-colors"
                              onClick={() => {
                                const rows = speechScored.filter(s => s.recentOverall >= b.min && s.recentOverall < b.max);
                                openDrill({ title: `Speech — ${b.label}`, subtitle: `${rows.length} student(s)`, columns: SPEECH_COLS, rows: rows.map(speechRow) });
                              }}
                            >{count} student{count !== 1 ? 's' : ''} ({pct}%)</button>
                          </div>
                          <div className="w-full bg-slate-100 rounded-full h-2">
                            <div className={`${b.color} h-2 rounded-full`} style={{ width: `${pct}%` }} />
                          </div>
                        </div>
                      );
                    })}
                  </CardContent>
                </Card>

                {speechByBatch.length > 0 && (
                  <Card className="border-none shadow-lg">
                    <CardHeader className="pb-3">
                      <CardTitle className="font-headline flex items-center gap-2 text-base">
                        <Mic className="h-4 w-4 text-violet-500" /> Score by Batch
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                      {chartsMounted && (
                        <ResponsiveContainer width="100%" height={Math.max(160, speechByBatch.length * 44)}>
                          <BarChart data={speechByBatch} layout="vertical" margin={{ top: 4, right: 40, left: 8, bottom: 0 }}>
                            <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" horizontal={false} />
                            <XAxis type="number" domain={[0, 100]} tick={{ fontSize: 10 }} />
                            <YAxis dataKey="batch" type="category" width={90} tick={{ fontSize: 10, fill: '#475569' }} />
                            <Tooltip contentStyle={{ fontSize: 11, borderRadius: 8 }}
                              formatter={(v: any, _: any, props: any) => [`${v}/100 (${props.payload.count} students)`, 'Avg']} />
                            <Bar dataKey="avg" radius={[0, 4, 4, 0]} maxBarSize={20} style={{ cursor: 'pointer' }}
                              onClick={(d: any) => {
                                const list = speechScored.filter(s => s.batch === d.batch);
                                openDrill({ title: `Speech — ${d.batch}`, subtitle: `${list.length} student(s) · Avg ${d.avg}/100`, columns: SPEECH_COLS, rows: list.map(speechRow) });
                              }}>
                              {speechByBatch.map(d => <Cell key={d.batch} fill={pctHex(d.avg)} />)}
                            </Bar>
                          </BarChart>
                        </ResponsiveContainer>
                      )}
                    </CardContent>
                  </Card>
                )}
              </div>

              {/* Student detail table */}
              <Card className="border-none shadow-lg">
                <CardHeader className="pb-3 flex flex-row items-center justify-between">
                  <CardTitle className="font-headline flex items-center gap-2 text-base">
                    <Users className="h-4 w-4 text-slate-500" /> All Students ({speechByStudent.length})
                  </CardTitle>
                  <Button size="sm" variant="outline" className="rounded-xl text-xs flex items-center gap-1.5"
                    onClick={() => openDrill({ title: 'Speech Lab — All Students', subtitle: `${speechByStudent.length} student(s)`, columns: SPEECH_COLS, rows: speechByStudent.map(speechRow) })}>
                    <Download className="h-3.5 w-3.5" /> Download Report
                  </Button>
                </CardHeader>
                <CardContent>
                  <div className="overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Student</TableHead>
                          <TableHead>Recent Prompt</TableHead>
                          <TableHead className="text-center">Sessions</TableHead>
                          <TableHead className="text-center">Clarity /10</TableHead>
                          <TableHead className="text-center">Grammar /10</TableHead>
                          <TableHead className="text-center">Confidence /10</TableHead>
                          <TableHead className="text-center">Overall /100</TableHead>
                          <TableHead className="text-right">Last Practice</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {speechByStudent.map(s => {
                          const ov = s.recentOverall;
                          const overallCls = ov == null ? 'text-slate-400 bg-slate-50 border-slate-200'
                            : ov >= 70 ? 'text-green-600 bg-green-50 border-green-200'
                            : ov >= 50 ? 'text-yellow-700 bg-yellow-50 border-yellow-200'
                            : 'text-red-600 bg-red-50 border-red-200';
                          return (
                            <TableRow key={s.userId}>
                              <TableCell>
                                <p className="font-medium text-slate-900">{s.name}</p>
                                {s.roll && <p className="text-xs font-mono text-slate-400">{s.roll}</p>}
                              </TableCell>
                              <TableCell className="max-w-[160px]">
                                {s.recentPrompt
                                  ? <span className="text-xs text-slate-500 italic truncate block" title={s.recentPrompt}>"{s.recentPrompt}"</span>
                                  : <span className="text-xs text-slate-300">—</span>}
                              </TableCell>
                              <TableCell className="text-center">
                                <Badge variant="outline" className="text-[11px]">{s.attempts}</Badge>
                              </TableCell>
                              <TableCell className="text-center font-semibold text-indigo-700">{s.recentClarity ?? '—'}</TableCell>
                              <TableCell className="text-center font-semibold text-emerald-700">{s.recentGrammar ?? '—'}</TableCell>
                              <TableCell className="text-center font-semibold text-amber-700">{s.recentConfidence ?? '—'}</TableCell>
                              <TableCell className="text-center">
                                <span className={`inline-block text-sm font-bold px-3 py-1 rounded-full border ${overallCls}`}>{ov ?? '—'}</span>
                              </TableCell>
                              <TableCell className="text-right text-xs text-slate-500 whitespace-nowrap">
                                {s.recentDate ? format(new Date(s.recentDate), 'dd MMM yyyy, hh:mm a') : '—'}
                              </TableCell>
                            </TableRow>
                          );
                        })}
                      </TableBody>
                    </Table>
                  </div>
                </CardContent>
              </Card>
            </div>
          )}
        </TabsContent>
      </Tabs>

      {/* ── Student Detail Dialog ── */}
      <Dialog open={!!selectedStudent} onOpenChange={() => setSelectedStudent(null)}>
        <DialogContent className="max-w-2xl max-h-[85vh] flex flex-col">
          <DialogHeader>
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div>
                <DialogTitle className="text-xl font-headline flex items-center gap-2">
                  <GraduationCap className="h-5 w-5 text-primary" />{selectedStudent?.name}
                </DialogTitle>
                <DialogDescription className="text-xs mt-0.5">
                  {selectedStudent?.rollNumber && <span className="font-mono mr-2">{selectedStudent.rollNumber}</span>}
                  {selectedStudent?.email}
                </DialogDescription>
              </div>
              <Button variant="outline" size="sm"
                onClick={() => selectedStudent && handleDownloadStudent(selectedStudent)}
                className="text-green-700 border-green-300 hover:bg-green-50 rounded-xl flex items-center gap-2">
                <Download className="h-4 w-4" /> Download Report
              </Button>
            </div>
          </DialogHeader>

          <div className="flex-1 overflow-y-auto pr-1 space-y-3" ref={scrollRef}>
            <div className="flex items-center gap-2">
              <MessageSquare className="h-4 w-4 text-primary" />
              <Label className="text-sm font-bold">Send Feedback to {selectedStudent?.name}</Label>
            </div>
            <p className="text-xs text-slate-500">
              Write specific feedback — it appears as a notification on their dashboard.
            </p>
            <Textarea
              placeholder={`e.g. "Good improvement on Data Structures! Focus on linked list deletions for next attempt."`}
              value={feedbackMsg}
              onChange={e => setFeedbackMsg(e.target.value)}
              className="min-h-[100px] rounded-xl"
            />
            {selectedStudent?.feedback?.length > 0 && (
              <div className="space-y-2">
                <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Previously sent</p>
                {selectedStudent.feedback.slice(0, 3).map((f: any) => (
                  <div key={f._id || f.id} className="p-3 bg-slate-50 rounded-xl border text-xs text-slate-600">
                    <div className="flex justify-between mb-1">
                      <span className="font-semibold text-slate-700">You</span>
                      <span className="text-slate-400">{new Intl.DateTimeFormat('en-GB').format(new Date(f.date))}</span>
                    </div>
                    {f.message}
                  </div>
                ))}
              </div>
            )}
          </div>

          <DialogFooter className="pt-3 shrink-0 border-t mt-2">
            <Button variant="outline" onClick={() => setSelectedStudent(null)}>Close</Button>
            <Button onClick={sendFeedback} disabled={!feedbackMsg.trim() || sendingFb}
              className="bg-indigo-600 hover:bg-indigo-700 text-white">
              {sendingFb ? 'Sending…' : <><Send className="h-4 w-4 mr-2" />Send Feedback</>}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
