import mongoose from 'mongoose';

const CommunicationHistorySchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  transcription: {
    type: String,
    required: true,
  },
  sentiment: {
    type: String,
    required: true,
    trim: true,
  },
  overallFeedback: {
    type: String,
    required: true,
  },
  clarityScore: {
    type: Number,
    min: 1,
    max: 10,
  },
  grammarScore: {
    type: Number,
    min: 1,
    max: 10,
  },
  confidenceScore: {
    type: Number,
    min: 1,
    max: 10,
  },
  overallScore: {
    type: Number,
    min: 0,
    max: 100,
  },
  prompt: {
    type: String,
  },
  date: {
    type: Date,
    default: Date.now,
  },
}, {
  timestamps: true,
});

export const CommunicationHistory = mongoose.models.CommunicationHistory || mongoose.model('CommunicationHistory', CommunicationHistorySchema);
