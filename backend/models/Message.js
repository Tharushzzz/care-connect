import mongoose from 'mongoose';

const singleMessageSchema = new mongoose.Schema(
  {
    sender: {
      type: String,
      enum: ['me', 'them', 'family', 'caregiver'],
      required: true,
    },
    senderRole: {
      type: String,
      enum: ['family', 'caregiver'],
    },
    text: {
      type: String,
      required: true,
    },
    time: {
      type: String,
      default: () =>
        new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }),
    },
  },
  {
    timestamps: true,
  }
);

const messageThreadSchema = new mongoose.Schema(
  {
    familyUser: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
    caregiverUser: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
    caregiverProfileId: {
      type: String,
      default: '',
    },
    // Legacy numeric/mixed caregiver card id
    caregiverId: {
      type: mongoose.Schema.Types.Mixed,
      required: false,
    },
    familyName: {
      type: String,
      default: 'Family',
    },
    familyAvatar: {
      type: String,
      default: '',
    },
    name: {
      type: String,
      required: true,
    },
    role: {
      type: String,
      default: 'Caregiver',
    },
    avatar: {
      type: String,
      default: '',
    },
    lastMessage: {
      type: String,
      default: '',
    },
    time: {
      type: String,
      default: '',
    },
    unread: {
      type: Boolean,
      default: false,
    },
    unreadCount: {
      type: Number,
      default: 0,
    },
    familyUnread: {
      type: Boolean,
      default: false,
    },
    familyUnreadCount: {
      type: Number,
      default: 0,
    },
    caregiverUnread: {
      type: Boolean,
      default: false,
    },
    caregiverUnreadCount: {
      type: Number,
      default: 0,
    },
    online: {
      type: Boolean,
      default: true,
    },
    messages: [singleMessageSchema],
  },
  {
    timestamps: true,
  }
);

const MessageThread = mongoose.model('MessageThread', messageThreadSchema);

export default MessageThread;
