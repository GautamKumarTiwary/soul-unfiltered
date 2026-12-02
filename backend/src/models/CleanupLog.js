import mongoose from 'mongoose';

const cleanupLogSchema = new mongoose.Schema(
  {
    action: {
      type: String,
      enum: ['clear_today', 'clear_date', 'clear_all'],
      required: true,
    },
    targetDate: {
      type: String,
      default: null,
    },
    deletedMessages: {
      type: Number,
      required: true,
      default: 0,
    },
    deletedMedia: {
      type: Number,
      required: true,
      default: 0,
    },
    note: {
      type: String,
      default: '',
    },
  },
  {
    timestamps: true,
  }
);

cleanupLogSchema.index({ createdAt: -1 });

export const CleanupLog = mongoose.model('CleanupLog', cleanupLogSchema);
