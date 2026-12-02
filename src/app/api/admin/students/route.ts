import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/mongodb';
import { User } from '@/lib/models/User';

export async function GET(request: NextRequest) {
  try {
    await connectDB();
    const { searchParams } = new URL(request.url);
    const program    = searchParams.get('program');
    const year       = searchParams.get('year');
    const batch      = searchParams.get('batch');
    const department = searchParams.get('department');

    const showInactive = searchParams.get('showInactive') === '1';
    const query: any = { role: 'student' };
    if (!showInactive) query.isActive = true;
    if (program)    query.program    = program;
    if (year)       query.year       = parseInt(year);
    if (batch)      query.batch      = batch;
    if (department) query.department = department;

    const students = await User.find(query)
      .select('-password')
      .sort({ rollNumber: 1 });

    return NextResponse.json(students);
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

const ROLL_RE  = /^[A-Z0-9]{15}$/;
const EMAIL_RE = /^[a-zA-Z0-9._%+-]+@srmist\.edu\.in$/i;
const BATCH_RE = /^\d{4}\s*-\s*\d{4}$/;

/** Normalise batch to "YYYY-YYYY" (no spaces, full 4-digit years). */
function normalizeBatch(raw: string | undefined | null): string {
  if (!raw) return '';
  const trimmed = raw.trim();
  if (!trimmed) return '';
  // Expand short-year: "2025-27" → "2025-2027"
  const shortMatch = trimmed.match(/^(\d{4})\s*-\s*(\d{2})$/);
  if (shortMatch) return `${shortMatch[1]}-20${shortMatch[2]}`;
  // Normalise spaces around dash: "2025 - 2027" → "2025-2027"
  return trimmed.replace(/\s*-\s*/, '-');
}

// 2-year PG programs and their correct batch duration
const PG_PROGRAMS: Record<string, number> = {
  'MCA': 2,
  'MCA GenAI': 2,
  'MSc(ADS)': 2,
  'MSc CS': 2,
  'MSc IT': 2,
  'MCom': 2,
};

export async function PATCH(request: NextRequest) {
  try {
    await connectDB();
    const body = await request.json();

    // action: fix-pg-batches — set batch for 2-year PG programs
    if (body.action === 'fix-pg-batches') {
      const { batch } = body; // e.g. "2025-2027"
      const normalised = normalizeBatch(batch);
      if (!normalised || !BATCH_RE.test(normalised)) {
        return NextResponse.json({ error: 'Provide batch in format YYYY-YYYY' }, { status: 400 });
      }
      const programs = Object.keys(PG_PROGRAMS);
      const result = await User.updateMany(
        { role: 'student', program: { $in: programs } },
        { $set: { batch: normalised } }
      );
      return NextResponse.json({ updated: result.modifiedCount });
    }

    // action: normalize-batches — fix spacing/short-year in ALL students' batch fields
    if (body.action === 'normalize-batches') {
      const all = await User.find({ role: 'student', batch: { $exists: true, $ne: '' } }).select('_id batch').lean() as any[];
      let updated = 0;
      for (const s of all) {
        const fixed = normalizeBatch(s.batch);
        if (fixed !== s.batch) {
          await User.findByIdAndUpdate(s._id, { $set: { batch: fixed } });
          updated++;
        }
      }
      return NextResponse.json({ updated });
    }

    return NextResponse.json({ error: 'Unknown action' }, { status: 400 });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

function validateStudent(name: string, roll: string, email: string, batch?: string): string | null {
  if (!name || !roll) return 'Name and roll number are required';
  if (!ROLL_RE.test(roll)) return `Registration number must be exactly 15 alphanumeric characters (e.g. RA2531212010001)`;
  if (email && !EMAIL_RE.test(email)) return `Email "${email}" must be a valid @srmist.edu.in address`;
  if (batch && !BATCH_RE.test(batch)) return `Batch must be in the format 2025 - 2027 (4 digits - 4 digits)`;
  return null;
}

export async function POST(request: NextRequest) {
  // Parse body once outside try so catch block can also access it
  let body: any;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  try {
    await connectDB();

    // Bulk import — array of students
    if (Array.isArray(body)) {
      const results = { created: 0, skipped: 0, errors: [] as string[] };

      for (const s of body) {
        const roll  = s.rollNumber?.toString().toUpperCase().trim();
        const email = s.email?.toString().trim().toLowerCase() || '';
        const name  = s.name?.toString().trim()  || '';

        const err = validateStudent(name, roll, email, s.batch?.toString().trim());
        if (err) { results.errors.push(err); continue; }

        try {
          const existing = await User.findOne({ rollNumber: roll });
          if (existing) {
            if (existing.isActive === false) {
              await User.findByIdAndUpdate(existing._id, {
                isActive:   true,
                name:       name                           || existing.name,
                email:      email                          || existing.email,
                program:    s.program?.toString().trim()    || existing.program    || '',
                department: s.department?.toString().trim() || existing.department || '',
                year:       parseInt(s.year)               || existing.year       || 1,
                batch:      normalizeBatch(s.batch?.toString()) || normalizeBatch(existing.batch) || '',
                section:    s.section?.toString().trim()    || existing.section    || '',
              });
              results.created++;
            } else {
              results.skipped++;
            }
            continue;
          }

          await User.create({
            name, rollNumber: roll, password: roll, email,
            role:       'student',
            program:    s.program?.toString().trim()    || '',
            department: s.department?.toString().trim() || '',
            year:       parseInt(s.year)               || 1,
            batch:      normalizeBatch(s.batch?.toString()) || '',
            section:    s.section?.toString().trim()    || '',
            isFirstLogin:            true,
            selfAssessmentCompleted: false,
            isActive:                true,
          });
          results.created++;
        } catch (err: any) {
          const msg = err.code === 11000
            ? `${roll}: email already registered by another student`
            : `${roll}: ${err.message}`;
          results.errors.push(msg);
        }
      }
      return NextResponse.json(results, { status: 201 });
    }

    // Single student
    const roll  = body.rollNumber?.toString().toUpperCase().trim();
    const email = body.email?.trim().toLowerCase() || '';
    const name  = body.name?.trim()  || '';

    const validErr = validateStudent(name, roll, email, body.batch?.trim());
    if (validErr) return NextResponse.json({ error: validErr }, { status: 400 });

    const existing = await User.findOne({ rollNumber: roll });
    if (existing) {
      // If the student was previously deactivated, reactivate with all new data
      if (existing.isActive === false) {
        const reactivated = await User.findByIdAndUpdate(
          existing._id,
          {
            isActive:   true,
            name:       name       || existing.name,
            email:      email      || existing.email,
            program:    body.program?.trim()    || existing.program    || '',
            department: body.department?.trim() || existing.department || '',
            year:       parseInt(body.year)     || existing.year       || 1,
            batch:      normalizeBatch(body.batch) || normalizeBatch(existing.batch) || '',
            section:    body.section?.trim()    || existing.section    || '',
            password:   roll,
            isFirstLogin:            true,
            selfAssessmentCompleted: false,
          },
          { new: true }
        ).select('-password');
        return NextResponse.json(reactivated, { status: 200 });
      }
      return NextResponse.json({ error: 'Roll number already exists' }, { status: 409 });
    }

    const student = await User.create({
      name, rollNumber: roll, password: roll, email,
      role:       'student',
      program:    body.program?.trim()    || '',
      department: body.department?.trim() || '',
      year:       parseInt(body.year)     || 1,
      batch:      normalizeBatch(body.batch) || '',
      section:    body.section?.trim()    || '',
      isFirstLogin:            true,
      selfAssessmentCompleted: false,
      isActive:                true,
    });

    const { password: _pw, ...safe } = student.toObject();
    return NextResponse.json(safe, { status: 201 });
  } catch (error: any) {
    if (error.code === 11000) {
      const field = Object.keys(error.keyPattern || {})[0];
      if (field === 'email') {
        // body is accessible here — look up who owns this email
        const emailVal = body?.email?.trim().toLowerCase() || '';
        const owner = emailVal ? await User.findOne({ email: emailVal }) : null;

        if (owner && owner.isActive === false && owner.role === 'student') {
          // Email belongs to a soft-deleted student — reactivate them
          const roll2 = body.rollNumber?.toString().toUpperCase().trim() || owner.rollNumber;
          const reactivated = await User.findByIdAndUpdate(
            owner._id,
            {
              isActive:   true,
              name:       body.name?.trim()       || owner.name,
              rollNumber: roll2,
              email:      emailVal               || owner.email,
              program:    body.program?.trim()    || owner.program    || '',
              department: body.department?.trim() || owner.department || '',
              year:       parseInt(body.year)     || owner.year       || 1,
              batch:      normalizeBatch(body.batch) || normalizeBatch(owner.batch) || '',
              section:    body.section?.trim()    || owner.section    || '',
              password:   roll2,
              isFirstLogin:            true,
              selfAssessmentCompleted: false,
            },
            { new: true }
          ).select('-password');
          return NextResponse.json(reactivated, { status: 200 });
        }

        const roleHint = owner ? ` (belongs to a ${owner.role} account)` : '';
        return NextResponse.json(
          { error: `This email is already registered${roleHint}. Each student must have a unique email address.` },
          { status: 409 }
        );
      }
      return NextResponse.json(
        { error: field === 'rollNumber' ? 'This roll number is already registered.' : `Duplicate entry: ${field} already exists.` },
        { status: 409 }
      );
    }
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
