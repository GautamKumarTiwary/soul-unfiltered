import mongoose from 'mongoose';

const mediaSchema = new mongoose.Schema(
  {
    url: { type: String, required: true },
    publicId: { type: String, default: '' },
    storage: { type: String, enum: ['cloudinary', 'local', 'mongodb'], default: 'mongodb' },
    resourceType: { type: String, enum: ['image', 'video'], required: true },
    format: { type: String, default: '' },
    width: { type: Number, default: null },
    height: { type: Number, default: null },
    duration: { type: Number, default: null },
    sizeBytes: { type: Number, default: 0 },
  },
  { _id: false }
);

const replySnapshotSchema = new mongoose.Schema(
  {
    messageId: { type: mongoose.Schema.Types.ObjectId, ref: 'Message', required: true },
    senderName: { type: String, required: true },
    textPreview: { type: String, default: '' },
    mediaType: { type: String, enum: ['image', 'video', null], default: null },
  },
  { _id: false }
);

const reactionSchema = new mongoose.Schema(
  {
    emoji: { type: String, required: true, maxlength: 16 },
    visitorIds: { type: [String], default: [] },
  },
  { _id: false }
);

const messageSchema = new mongoose.Schema(
  {
    visitorId: {
      type: String,
      required: true,
      index: true,
      maxlength: 100,
    },
    senderName: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 24,
    },
    text: {
      type: String,
      default: '',
      trim: true,
      maxlength: 1000,
    },
    media: {
      type: mediaSchema,
      default: null,
    },
    replyTo: {
      type: replySnapshotSchema,
      default: null,
    },
    likes: {
      type: [String],
      default: [],
    },
    reactions: {
      type: [reactionSchema],
      default: [],
    },
  },
  {
    timestamps: true,
  }
);

messageSchema.index({ createdAt: -1 });

export const Message = mongoose.model('Message', messageSchema);

