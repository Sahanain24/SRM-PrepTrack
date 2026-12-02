'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter,
} from '@/components/ui/dialog';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select';
import {
  BookOpen, Code, UserCircle, Bell, MessageSquare,
  Trophy, Brain, CheckCircle2, Pencil, Loader2, GraduationCap,
} from 'lucide-react';
import { getCurrentUser, setCurrentUser, User, TeacherFeedback } from '@/lib/mock-db';
import Link from 'next/link';

const PROGRAMS = ['BCA','BCA(DS)','BSc CS','BCom','MSc(ADS)','MSc CS','MSc IT','MCom','MCA','MCA GenAI'];
const PG_PROGRAMS = new Set(['MCA','MCA GenAI','MSc(ADS)','MSc CS','MSc IT','MCom']);
const SECTIONS = ['A','B','C','D','E','F','G','H','I','J'];

// Local types for API responses — avoids implicit any
interface ExamAttempt     { percentage: number }
interface AptitudeAttempt { percentage: number }

export default function DashboardOverview() {
  const router = useRouter();
  const [user, setUser]           = useState<User | null>(null);
  const [feedbacks, setFeedbacks] = useState<TeacherFeedback[]>([]);
  const [editOpen, setEditOpen]   = useState(false);
  const [saving, setSaving]       = useState(false);
  const [editForm, setEditForm]   = useState({ name: '', email: '', program: '', year: '', section: '', batch: '', cgpa: '' });
  const [stats, setStats]         = useState({
    quizzesTaken: 0, codingDone: 0, logsCount: 0,
    examsTaken: 0, aptitudeTaken: 0, examAvg: 0, aptitudeAvg: 0,
  });

  useEffect(() => {
    (async () => {
      try {
        const { db } = await import('@/lib/mock-db');
        const u = getCurrentUser();
        if (u?.role === 'teacher') { router.push('/dashboard/teacher'); return; }
        setUser(u);
        if (!u) return;
        const uid = u.id || u._id;

        const [sessions, quizzes, coding, logs, feedback] = await Promise.all([
          db.getStudySessions(uid), db.getQuizResults(uid),
          db.getCodingSubmissions(uid), db.getStudyLogs(uid),
          db.getTeacherFeedback(uid),
        ]);
        setFeedbacks(feedback);

        // Exam + aptitude results from MongoDB API
        const [examRes, aptRes] = await Promise.all([
          fetch(`/api/exam-results?userId=${uid}`).then(r => r.json()),
          fetch(`/api/aptitude-results?userId=${uid}`).then(r => r.json()),
        ]);

        const exams:    ExamAttempt[]     = Array.isArray(examRes) ? examRes : [];
        const aptitude: AptitudeAttempt[] = Array.isArray(aptRes)  ? aptRes  : [];

        const examAvg = exams.length
          ? Math.round(exams.reduce((a: number, e: ExamAttempt) => a + e.percentage, 0) / exams.length)
          : 0;
        const aptAvg = aptitude.length
          ? Math.round(aptitude.reduce((a: number, e: AptitudeAttempt) => a + e.percentage, 0) / aptitude.length)
          : 0;

        setStats({
          quizzesTaken: quizzes.length, codingDone: coding.length, logsCount: logs.length,
          examsTaken: exams.length, aptitudeTaken: aptitude.length,
          examAvg, aptitudeAvg: aptAvg,
        });
      } catch (e) { console.error(e); }
    })();
  }, [router]);

  const openEdit = async () => {
    const uid = (user as any)?._id || (user as any)?.id;
    // Fetch fresh data from DB so all fields are current
    let fresh: any = user;
    try {
      const res = await fetch(`/api/users/${uid}`);
      if (res.ok) fresh = await res.json();
    } catch { /* fall back to local user */ }
    setEditForm({
      name:    fresh?.name    || '',
      email:   fresh?.email   || '',
      program: fresh?.program || '',
      year:    String(fresh?.year || ''),
      section: fresh?.section || '',
      batch:   fresh?.batch   || '',
      cgpa:    fresh?.cgpa != null ? String(fresh.cgpa) : '',
    });
    setEditOpen(true);
  };

  const saveProfile = async () => {
    if (!user) return;
    setSaving(true);
    try {
      const uid = (user as any)._id || (user as any).id;
      const res = await fetch('/api/users', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: uid, ...editForm, cgpa: editForm.cgpa !== '' ? parseFloat(editForm.cgpa) : undefined }),
      });
      if (!res.ok) throw new Error((await res.json()).error || 'Update failed');
      const updated = await res.json();
      // Persist the session copy so the change survives a reload
      setCurrentUser({ ...(getCurrentUser() as any), ...updated });
      setUser((prev: any) => ({ ...prev, ...updated }));
      setEditOpen(false);
    } catch (e: any) {
      alert(e.message);
    } finally { setSaving(false); }
  };

  if (!user || user.role === 'teacher') return null;

  return (
    <div className="space-y-8">
      <div className="flex justify-between items-center flex-wrap gap-3">
        <div>
          <h1 className="text-3xl font-headline font-bold bg-gradient-to-r from-blue-600 to-indigo-600 bg-clip-text text-transparent">
            Academic Overview
          </h1>
          <p className="text-slate-600 mt-1">Welcome back, {user.name}! 🎓</p>
        </div>
        <Button asChild className="bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 shadow-lg">
          <Link href="/dashboard/study"><BookOpen className="mr-2 h-4 w-4" />Manage Study Logs</Link>
        </Button>
      </div>

      {/* Edit Profile Dialog */}
      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2"><UserCircle className="h-5 w-5 text-indigo-500" /> Edit Profile</DialogTitle>
            <DialogDescription>Update your personal and academic information.</DialogDescription>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Full Name</Label>
                <Input value={editForm.name} onChange={e => setEditForm(f => ({ ...f, name: e.target.value }))} className="rounded-xl" />
              </div>
              <div className="space-y-1.5">
                <Label>Email</Label>
                <Input type="email" value={editForm.email} onChange={e => setEditForm(f => ({ ...f, email: e.target.value }))} className="rounded-xl" />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>Program</Label>
              <Select value={editForm.program} onValueChange={v => setEditForm(f => ({ ...f, program: v, year: '' }))}>
                <SelectTrigger className="rounded-xl"><SelectValue placeholder="Select program" /></SelectTrigger>
                <SelectContent>
                  {PROGRAMS.map(p => <SelectItem key={p} value={p}>{p}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>CGPA</Label>
              <Input
                type="number" min="0" max="10" step="0.01"
                placeholder={!PG_PROGRAMS.has(editForm.program) && editForm.year === '1' ? '0.00' : 'e.g. 7.85'}
                value={editForm.cgpa}
                onChange={e => setEditForm(f => ({ ...f, cgpa: e.target.value }))}
                className="rounded-xl"
              />
              <p className="text-xs text-slate-400">
                {!PG_PROGRAMS.has(editForm.program) && editForm.year === '1'
                  ? 'UG 1st years: enter 0.00'
                  : PG_PROGRAMS.has(editForm.program) && editForm.year === '1'
                  ? 'PG 1st years: enter your UG CGPA'
                  : 'Enter your current semester CGPA (0.00 – 10.00)'}
              </p>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div className="space-y-1.5">
                <Label>Year</Label>
                <Select value={editForm.year} onValueChange={v => setEditForm(f => ({ ...f, year: v }))}>
                  <SelectTrigger className="rounded-xl"><SelectValue placeholder="Year" /></SelectTrigger>
                  <SelectContent>
                    {(PG_PROGRAMS.has(editForm.program) ? [1,2] : [1,2,3]).map(y =>
                      <SelectItem key={y} value={String(y)}>{y === 1 ? '1st' : y === 2 ? '2nd' : '3rd'} Year</SelectItem>
                    )}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Section</Label>
                <Select value={editForm.section} onValueChange={v => setEditForm(f => ({ ...f, section: v }))}>
                  <SelectTrigger className="rounded-xl"><SelectValue placeholder="Section" /></SelectTrigger>
                  <SelectContent>
                    {SECTIONS.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Batch</Label>
                <Input placeholder="e.g. 2023-2026" value={editForm.batch} onChange={e => setEditForm(f => ({ ...f, batch: e.target.value }))} className="rounded-xl" />
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditOpen(false)} className="rounded-xl">Cancel</Button>
            <Button onClick={saveProfile} disabled={saving} className="rounded-xl bg-indigo-600 hover:bg-indigo-700 gap-2">
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : null} Save Changes
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Profile Card */}
      <Card className="border-none shadow-lg bg-gradient-to-br from-white to-indigo-50">
        <CardContent className="pt-5 pb-5">
          <div className="flex items-center justify-between flex-wrap gap-4">
            <div className="flex items-center gap-4">
              <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-indigo-500 to-violet-600 flex items-center justify-center text-white text-xl font-bold shadow-md flex-shrink-0">
                {(user as any)?.name?.charAt(0)?.toUpperCase() || '?'}
              </div>
              <div>
                <p className="text-lg font-bold text-slate-900">{(user as any)?.name}</p>
                <p className="text-sm text-slate-500">{(user as any)?.email}</p>
                <div className="flex flex-wrap gap-1.5 mt-1.5">
                  {(user as any)?.rollNumber && <Badge variant="outline" className="text-xs font-mono">{(user as any).rollNumber}</Badge>}
                  {(user as any)?.program    && <Badge className="text-xs bg-indigo-100 text-indigo-700 border-none">{(user as any).program}</Badge>}
                  {(user as any)?.year       && <Badge className="text-xs bg-slate-100 text-slate-600 border-none">Year {(user as any).year}</Badge>}
                  {(user as any)?.section    && <Badge className="text-xs bg-slate-100 text-slate-600 border-none">Sec {(user as any).section}</Badge>}
                  {(user as any)?.batch      && <Badge className="text-xs bg-emerald-100 text-emerald-700 border-none">{(user as any).batch}</Badge>}
                </div>
              </div>
            </div>
            <Button onClick={openEdit} variant="outline" className="rounded-xl gap-2 border-indigo-200 text-indigo-700 hover:bg-indigo-50">
              <Pencil className="h-3.5 w-3.5" /> Edit Profile
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Stats grid */}
      <div className="grid gap-4 grid-cols-2 lg:grid-cols-3">
        {[
          { label: 'Study Logs',       value: stats.logsCount,     sub: 'Ready for quizzes',              icon: BookOpen,    bg: 'from-white to-blue-50',   iconBg: 'bg-blue-100 text-blue-600' },
          { label: 'Quizzes Taken',    value: stats.quizzesTaken,  sub: 'Goal: 5 per week',               icon: CheckCircle2, bg: 'from-white to-indigo-50', iconBg: 'bg-indigo-100 text-indigo-600' },
          { label: 'Coding Exercises', value: stats.codingDone,    sub: 'Building history',               icon: Code,        bg: 'from-white to-emerald-50', iconBg: 'bg-emerald-100 text-emerald-600' },
          { label: 'Exams Taken',      value: stats.examsTaken,    sub: `Avg score ${stats.examAvg}%`,    icon: Trophy,      bg: 'from-white to-violet-50',  iconBg: 'bg-violet-100 text-violet-600' },
          { label: 'Aptitude Tests',   value: stats.aptitudeTaken, sub: `Avg score ${stats.aptitudeAvg}%`,icon: Brain,       bg: 'from-white to-orange-50',  iconBg: 'bg-orange-100 text-orange-600' },
          { label: 'User Role',        value: user.role,           sub: 'SRM PrepTrack',                icon: UserCircle,  bg: 'from-white to-purple-50',  iconBg: 'bg-purple-100 text-purple-600' },
        ].map(s => (
          <Card key={s.label} className={`border-none shadow-lg bg-gradient-to-br ${s.bg} hover:shadow-xl transition-all duration-300`}>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-slate-600">{s.label}</CardTitle>
              <div className={`p-2 rounded-lg ${s.iconBg}`}><s.icon className="h-4 w-4" /></div>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-headline font-bold text-slate-900 capitalize">{s.value}</div>
              <p className="text-xs text-slate-500 mt-1">{s.sub}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Exam Arena summary */}
      {stats.examsTaken > 0 && (
        <Card className="border-none shadow-lg bg-gradient-to-br from-white to-violet-50">
          <CardHeader className="pb-3">
            <CardTitle className="font-headline flex items-center gap-3 text-xl">
              <div className="p-2 rounded-lg bg-violet-100 text-violet-600"><Trophy className="h-5 w-5" /></div>
              Exam Arena Performance
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
              <div className="bg-violet-50 rounded-xl p-3 text-center border border-violet-100">
                <p className="text-2xl font-bold text-violet-700">{stats.examsTaken}</p>
                <p className="text-xs text-slate-500 mt-1">Exams Taken</p>
              </div>
              <div className="bg-violet-50 rounded-xl p-3 text-center border border-violet-100">
                <p className={`text-2xl font-bold ${stats.examAvg >= 80 ? 'text-green-600' : stats.examAvg >= 60 ? 'text-yellow-600' : 'text-red-500'}`}>
                  {stats.examAvg}%
                </p>
                <p className="text-xs text-slate-500 mt-1">Average Score</p>
              </div>
              <div className="bg-violet-50 rounded-xl p-3 text-center border border-violet-100 col-span-2 sm:col-span-1">
                <Button asChild size="sm" className="bg-violet-600 hover:bg-violet-700 text-white rounded-xl w-full">
                  <Link href="/dashboard/exam">Take Exam</Link>
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Aptitude Arena summary */}
      {stats.aptitudeTaken > 0 && (
        <Card className="border-none shadow-lg bg-gradient-to-br from-white to-orange-50">
          <CardHeader className="pb-3">
            <CardTitle className="font-headline flex items-center gap-3 text-xl">
              <div className="p-2 rounded-lg bg-orange-100 text-orange-600"><Brain className="h-5 w-5" /></div>
              Aptitude Arena Performance
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
              <div className="bg-orange-50 rounded-xl p-3 text-center border border-orange-100">
                <p className="text-2xl font-bold text-orange-600">{stats.aptitudeTaken}</p>
                <p className="text-xs text-slate-500 mt-1">Tests Taken</p>
              </div>
              <div className="bg-orange-50 rounded-xl p-3 text-center border border-orange-100">
                <p className={`text-2xl font-bold ${stats.aptitudeAvg >= 80 ? 'text-green-600' : stats.aptitudeAvg >= 60 ? 'text-yellow-600' : 'text-red-500'}`}>
                  {stats.aptitudeAvg}%
                </p>
                <p className="text-xs text-slate-500 mt-1">Average Score</p>
              </div>
              <div className="bg-orange-50 rounded-xl p-3 text-center border border-orange-100 col-span-2 sm:col-span-1">
                <Button asChild size="sm" className="bg-orange-500 hover:bg-orange-600 text-white rounded-xl w-full">
                  <Link href="/dashboard/aptitude">Practice Now</Link>
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      <div className="grid gap-6 md:grid-cols-2">
        {/* Feedback with notification dot */}
        <Card className="border-none shadow-xl bg-gradient-to-br from-white to-blue-50">
          <CardHeader className="pb-4">
            <CardTitle className="font-headline flex items-center gap-3 text-xl">
              <div className="p-2 rounded-lg bg-blue-100 text-blue-600 relative">
                <Bell className="h-5 w-5" />
                {feedbacks.some(f => !f.read) && (
                  <span className="absolute -top-1 -right-1 w-3 h-3 bg-red-500 rounded-full border-2 border-white" />
                )}
              </div>
              Teacher Feedback
              {feedbacks.filter(f => !f.read).length > 0 && (
                <Badge className="bg-red-500 text-white text-xs ml-1">
                  {feedbacks.filter(f => !f.read).length} new
                </Badge>
              )}
            </CardTitle>
            <CardDescription>Targeted advice from your educators.</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {feedbacks.length === 0 ? (
                <div className="text-center py-8 text-slate-500">
                  <MessageSquare className="h-8 w-8 mx-auto mb-2 opacity-20" />
                  <p>No feedback yet. Keep studying!</p>
                </div>
              ) : feedbacks.slice(0, 5).map(f => (
                <div key={f._id || f.id} className="p-4 bg-gradient-to-r from-blue-50 to-indigo-50 rounded-xl border border-blue-100">
                  <p className="text-sm mb-2 text-slate-700">{f.message}</p>
                  <div className="flex justify-between items-center text-xs text-slate-500">
                    <span>Teacher · {new Intl.DateTimeFormat('en-GB').format(new Date(f.date))}</span>
                    {!f.read && <Badge variant="secondary" className="bg-red-100 text-red-700 text-[10px]">New</Badge>}
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Recommended next steps */}
        <Card className="border-none shadow-lg bg-gradient-to-br from-white to-slate-50">
          <CardHeader><CardTitle className="font-headline text-xl">Recommended Next Steps</CardTitle></CardHeader>
          <CardContent>
            <ul className="space-y-3">
              {stats.logsCount === 0 ? (
                <li className="p-4 bg-gradient-to-r from-blue-50 to-blue-100 border border-blue-200 rounded-xl flex items-center justify-between">
                  <div>
                    <h5 className="font-bold text-sm text-slate-900">Create your first Study Log</h5>
                    <p className="text-xs text-slate-600 mt-1">Add notes to generate personalized quizzes.</p>
                  </div>
                  <Button size="sm" className="bg-blue-600 hover:bg-blue-700" asChild>
                    <Link href="/dashboard/study">Start</Link>
                  </Button>
                </li>
              ) : (
                <li className="p-4 bg-gradient-to-r from-indigo-50 to-indigo-100 border border-indigo-200 rounded-xl flex items-center justify-between">
                  <div>
                    <h5 className="font-bold text-sm text-slate-900">Test your knowledge</h5>
                    <p className="text-xs text-slate-600 mt-1">Take a quiz based on your latest study log.</p>
                  </div>
                  <Button size="sm" className="bg-indigo-600 hover:bg-indigo-700" asChild>
                    <Link href="/dashboard/quiz">Quiz Me</Link>
                  </Button>
                </li>
              )}
              <li className="p-4 bg-gradient-to-r from-violet-50 to-violet-100 border border-violet-200 rounded-xl flex items-center justify-between">
                <div>
                  <h5 className="font-bold text-sm text-slate-900">Take a Subject Exam</h5>
                  <p className="text-xs text-slate-600 mt-1">AI-generated exam from your course syllabus.</p>
                </div>
                <Button size="sm" className="bg-violet-600 hover:bg-violet-700 text-white" asChild>
                  <Link href="/dashboard/exam">Exam</Link>
                </Button>
              </li>
              <li className="p-4 bg-gradient-to-r from-orange-50 to-orange-100 border border-orange-200 rounded-xl flex items-center justify-between">
                <div>
                  <h5 className="font-bold text-sm text-slate-900">Practice Aptitude</h5>
                  <p className="text-xs text-slate-600 mt-1">Placement-level aptitude with step-by-step solutions.</p>
                </div>
                <Button size="sm" className="bg-orange-500 hover:bg-orange-600 text-white" asChild>
                  <Link href="/dashboard/aptitude">Practice</Link>
                </Button>
              </li>
              <li className="p-4 bg-gradient-to-r from-emerald-50 to-emerald-100 border border-emerald-200 rounded-xl flex items-center justify-between">
                <div>
                  <h5 className="font-bold text-sm text-slate-900">Coding Lab</h5>
                  <p className="text-xs text-slate-600 mt-1">Generate a challenge to improve logic.</p>
                </div>
                <Button size="sm" variant="outline" className="border-emerald-300 text-emerald-700" asChild>
                  <Link href="/dashboard/coding">Practice</Link>
                </Button>
              </li>
            </ul>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}