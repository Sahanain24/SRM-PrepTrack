import mongoose from 'mongoose';

// Server-side record of when a student started a coding test, so the timer
// can't be reset or invalidated by client-side storage.
const CodingTestAttemptSchema = new mongoose.Schema({
  testId:    { type: mongoose.Schema.Types.ObjectId, ref: 'CodingTest', required: true },
  studentId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  startedAt: { type: Date, required: true, default: Date.now },
}, { timestamps: true });

CodingTestAttemptSchema.index({ testId: 1, studentId: 1 }, { unique: true });

export const CodingTestAttempt = mongoose.models.CodingTestAttempt || mongoose.model('CodingTestAttempt', CodingTestAttemptSchema);
