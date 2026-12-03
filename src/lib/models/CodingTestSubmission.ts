import mongoose from 'mongoose';

const CodingTestSubmissionSchema = new mongoose.Schema({
  testId:      { type: mongoose.Schema.Types.ObjectId, ref: 'CodingTest', required: true },
  studentId:   { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  studentName: { type: String },
  rollNumber:  { type: String },
  program:     { type: String },
  year:        { type: Number },
  section:     { type: String },

  answers: [{
    problemId:    { type: String, required: true },
    code:         { type: String, default: '' },
    language:     { type: String, default: 'javascript' },
    passedCount:  { type: Number, default: 0 },
    totalCount:   { type: Number, default: 0 },
    marksAwarded: { type: Number, default: 0 },

    // LeetCode-style evaluation
    verdict:      { type: String, default: 'Not Attempted' }, // Accepted / Wrong Answer / ... / Not Attempted
    runtimeMs:    { type: Number, default: null },
    memoryKb:     { type: Number, default: null },
    compileError: { type: String, default: null },
    cases: [{
      _id:      false,
      verdict:  { type: String },
      hidden:   { type: Boolean, default: false },
      timeMs:   { type: Number, default: null },
      memoryKb: { type: Number, default: null },
      // Only stored for visible (sample) cases, so hidden test data is never exposed
      input:          { type: String },
      expectedOutput: { type: String },
      output:         { type: String },
      error:          { type: String },
      mismatch: {
        line:          { type: Number },
        expected:      { type: String, default: null },
        actual:        { type: String, default: null },
        expectedLines: { type: Number },
        actualLines:   { type: Number },
      },
    }],
  }],

  totalMarks:    { type: Number, default: 0 },
  obtainedMarks: { type: Number, default: 0 },

  submittedAt: { type: Date, default: Date.now },
}, { timestamps: true });

CodingTestSubmissionSchema.index({ testId: 1, studentId: 1 }, { unique: true });

export const CodingTestSubmission = mongoose.models.CodingTestSubmission || mongoose.model('CodingTestSubmission', CodingTestSubmissionSchema);
