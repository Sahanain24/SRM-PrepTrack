import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/mongodb';
import { User } from '@/lib/models/User';

export async function GET(request: NextRequest) {
  try {
    await connectDB();
    const { searchParams } = new URL(request.url);
    const role = searchParams.get('role');

    const query: any = { isActive: true };
    if (role === 'teacher') {
      query.role = 'teacher';
    } else if (role === 'student') {
      query.role = 'student';
    } else if (role) {
      query.role = role;
    }

    const users = await User.find(query)
      .select('_id name email role program year section batch rollNumber assignedPrograms')
      .lean();
    return NextResponse.json(users);
  } catch (error: any) {
    console.error('GET /api/users error:', error?.message || error);
    return NextResponse.json({ error: 'Failed to fetch users', detail: error?.message }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    await connectDB();
    const body = await request.json();
    const user = new User(body);
    await user.save();
    return NextResponse.json(user, { status: 201 });
  } catch (error) {
    return NextResponse.json({ error: 'Failed to create user' }, { status: 500 });
  }
}

// PATCH /api/users — student self-update (name, email, program, year, section, batch)
export async function PATCH(request: NextRequest) {
  try {
    await connectDB();
    const { userId, name, email, program, year, section, batch, cgpa } = await request.json();
    if (!userId) return NextResponse.json({ error: 'userId required' }, { status: 400 });

    const allowed: any = {};
    if (name)             allowed.name    = name.trim();
    if (email)            allowed.email   = email.trim().toLowerCase();
    if (program)          allowed.program = program;
    if (year)             allowed.year    = Number(year);
    if (section)          allowed.section = section;
    if (batch)            allowed.batch   = batch.trim();
    if (cgpa !== undefined && cgpa !== null) allowed.cgpa = Number(cgpa);

    const updated = await User.findByIdAndUpdate(userId, { $set: allowed }, { new: true, runValidators: true })
      .select('_id name email role program year section batch cgpa rollNumber assignedPrograms')
      .lean();
    if (!updated) return NextResponse.json({ error: 'User not found' }, { status: 404 });
    return NextResponse.json(updated);
  } catch (error: any) {
    if (error?.code === 11000) {
      return NextResponse.json({ error: 'That email is already used by another account' }, { status: 409 });
    }
    if (error?.name === 'ValidationError') {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    return NextResponse.json({ error: 'Failed to update user', detail: error?.message }, { status: 500 });
  }
}
