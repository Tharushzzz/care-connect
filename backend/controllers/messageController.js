import MessageThread from '../models/Message.js';
import Booking from '../models/Booking.js';
import Caregiver from '../models/Caregiver.js';
import User from '../models/User.js';
import Notification from '../models/Notification.js';

const nowLabel = () =>
  new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });

const displayName = (user, fallback = 'Family') => {
  if (!user) return fallback;
  const full = `${user.firstName || ''} ${user.lastName || ''}`.trim();
  return full || user.name || fallback;
};

const avatarFor = (name, image) => {
  if (image) return image;
  const label = encodeURIComponent(name || 'User');
  return `https://ui-avatars.com/api/?name=${label}&background=0D9488&color=fff`;
};

const findCaregiverProfile = async (user) => {
  if (!user) return null;
  const fullName = displayName(user, '');
  return Caregiver.findOne({
    $or: [
      { userId: user._id },
      { email: user.email },
      ...(fullName ? [{ name: fullName }] : []),
    ],
  });
};

const resolveCaregiver = async (caregiverId) => {
  if (caregiverId === undefined || caregiverId === null || caregiverId === '') return null;
  let cg = null;
  if (!isNaN(Number(caregiverId))) {
    cg = await Caregiver.findOne({ id: Number(caregiverId) });
  }
  if (!cg && String(caregiverId).match(/^[0-9a-fA-F]{24}$/)) {
    cg = await Caregiver.findById(caregiverId);
  }
  return cg;
};

const messageRole = (message) => {
  if (message.senderRole === 'family' || message.senderRole === 'caregiver') {
    return message.senderRole;
  }
  if (message.sender === 'caregiver' || message.sender === 'them') return 'caregiver';
  return 'family';
};

const mapThread = (thread, viewerRole) => {
  const isCaregiver = viewerRole === 'caregiver';
  const messages = (thread.messages || []).map((m) => {
    const role = messageRole(m);
    const mine = isCaregiver ? role === 'caregiver' : role === 'family';
    return {
      _id: m._id,
      sender: mine ? 'me' : 'them',
      text: m.text,
      time: m.time,
    };
  });

  return {
    _id: thread._id,
    caregiverId: thread.caregiverProfileId || thread.caregiverId || '',
    familyUserId: thread.familyUser || '',
    name: isCaregiver ? thread.familyName || 'Family' : thread.name,
    role: isCaregiver ? 'Family' : thread.role || 'Caregiver',
    avatar: isCaregiver
      ? thread.familyAvatar || avatarFor(thread.familyName)
      : thread.avatar || avatarFor(thread.name),
    lastMessage: thread.lastMessage || '',
    time: thread.time || '',
    unread: isCaregiver ? !!thread.caregiverUnread : !!thread.familyUnread || !!thread.unread,
    unreadCount: isCaregiver
      ? thread.caregiverUnreadCount || 0
      : thread.familyUnreadCount || thread.unreadCount || 0,
    online: true,
    messages,
  };
};

const participantQuery = async (user) => {
  if (user.role === 'caregiver') {
    const cg = await findCaregiverProfile(user);
    const orClauses = [{ caregiverUser: user._id }];
    if (cg) {
      if (cg.id !== undefined && cg.id !== null) {
        orClauses.push({ caregiverProfileId: String(cg.id) });
        orClauses.push({ caregiverId: cg.id });
        orClauses.push({ caregiverId: String(cg.id) });
        if (!isNaN(Number(cg.id))) orClauses.push({ caregiverId: Number(cg.id) });
      }
      if (cg._id) {
        orClauses.push({ caregiverProfileId: String(cg._id) });
        orClauses.push({ caregiverId: String(cg._id) });
      }
    }
    return { $or: orClauses };
  }

  return {
    $or: [{ familyUser: user._id }],
  };
};

const userOwnsThread = async (thread, user) => {
  if (!thread || !user) return false;
  if (user.role === 'caregiver') {
    if (thread.caregiverUser && String(thread.caregiverUser) === String(user._id)) return true;
    const cg = await findCaregiverProfile(user);
    if (!cg) return false;
    const ids = [cg.id, String(cg.id), String(cg._id)].filter((v) => v !== undefined && v !== null && v !== 'undefined');
    return ids.some(
      (id) => String(thread.caregiverProfileId) === String(id) || String(thread.caregiverId) === String(id)
    );
  }
  return thread.familyUser && String(thread.familyUser) === String(user._id);
};

const buildThreadFromPair = ({ family, caregiverUser, caregiver }) => {
  const familyLabel = displayName(family, 'Family');
  const caregiverName = caregiver?.name || displayName(caregiverUser, 'Caregiver');
  const profileId = caregiver?.id ?? caregiver?._id ?? '';
  return {
    familyUser: family?._id || null,
    caregiverUser: caregiver?.userId || caregiverUser?._id || null,
    caregiverProfileId: profileId !== '' && profileId !== undefined ? String(profileId) : '',
    caregiverId: caregiver?.id ?? profileId ?? '',
    familyName: familyLabel,
    familyAvatar: avatarFor(familyLabel, family?.avatar),
    name: caregiverName,
    role: caregiver?.role || caregiverUser?.title || 'Caregiver',
    avatar: avatarFor(caregiverName, caregiver?.profileImage || caregiverUser?.avatar),
    lastMessage: '',
    time: '',
    unread: false,
    unreadCount: 0,
    familyUnread: false,
    familyUnreadCount: 0,
    caregiverUnread: false,
    caregiverUnreadCount: 0,
    online: true,
    messages: [],
  };
};

const findExistingThread = async ({ familyId, caregiverUserId, profileIds }) => {
  const orClauses = [];
  if (caregiverUserId) orClauses.push({ caregiverUser: caregiverUserId });
  (profileIds || []).forEach((id) => {
    if (id === undefined || id === null || id === '') return;
    orClauses.push({ caregiverProfileId: String(id) });
    orClauses.push({ caregiverId: String(id) });
    if (!isNaN(Number(id))) orClauses.push({ caregiverId: Number(id) });
  });
  if (!familyId || orClauses.length === 0) return null;
  return MessageThread.findOne({ familyUser: familyId, $or: orClauses });
};

const ensureThread = async ({ family, caregiverUser, caregiver }) => {
  if (!family?._id) return null;
  const profileIds = [caregiver?.id, caregiver?._id].filter((id) => id !== undefined && id !== null);
  const caregiverUserId = caregiver?.userId || caregiverUser?._id || null;
  let thread = await findExistingThread({
    familyId: family._id,
    caregiverUserId,
    profileIds,
  });

  if (!thread) {
    thread = await MessageThread.create(buildThreadFromPair({ family, caregiverUser, caregiver }));
  } else {
    let dirty = false;
    if (!thread.caregiverUser && caregiverUserId) {
      thread.caregiverUser = caregiverUserId;
      dirty = true;
    }
    if (!thread.familyName) {
      thread.familyName = displayName(family, 'Family');
      dirty = true;
    }
    if (!thread.familyAvatar && family.avatar) {
      thread.familyAvatar = family.avatar;
      dirty = true;
    }
    if (dirty) await thread.save();
  }
  return thread;
};

const syncThreadsForUser = async (user) => {
  if (user.role === 'family') {
    const bookings = await Booking.find({
      $or: [{ user: user._id }, { userEmail: user.email }],
    }).lean();

    const seen = new Set();
    for (const booking of bookings) {
      const key = String(booking.caregiverId || booking.caregiverUserId || booking.caregiverName);
      if (seen.has(key)) continue;
      seen.add(key);
      const caregiver = await resolveCaregiver(booking.caregiverId);
      let caregiverUser = null;
      const caregiverUserId = booking.caregiverUserId || caregiver?.userId;
      if (caregiverUserId) caregiverUser = await User.findById(caregiverUserId).select('-password');
      await ensureThread({ family: user, caregiverUser, caregiver: caregiver || {
        name: booking.caregiverName,
        role: booking.caregiverRole,
        profileImage: booking.caregiverAvatar,
        id: booking.caregiverId,
        userId: caregiverUserId,
      } });
    }
    return;
  }

  if (user.role === 'caregiver') {
    const cg = await findCaregiverProfile(user);
    const orClauses = [{ caregiverUserId: user._id }];
    if (cg) {
      if (cg.id !== undefined && cg.id !== null) {
        orClauses.push({ caregiverId: cg.id });
        orClauses.push({ caregiverId: String(cg.id) });
        if (!isNaN(Number(cg.id))) orClauses.push({ caregiverId: Number(cg.id) });
      }
      if (cg.name) orClauses.push({ caregiverName: cg.name });
    }
    const fullName = displayName(user, '');
    if (fullName) orClauses.push({ caregiverName: fullName });

    const bookings = await Booking.find({ $or: orClauses }).lean();
    for (const booking of bookings) {
      if (!booking.user) continue;
      const family = await User.findById(booking.user).select('-password');
      if (!family) continue;
      await ensureThread({
        family,
        caregiverUser: user,
        caregiver: cg || {
          name: booking.caregiverName || displayName(user, 'Caregiver'),
          role: booking.caregiverRole || user.title,
          profileImage: booking.caregiverAvatar || user.avatar,
          id: booking.caregiverId,
          userId: user._id,
        },
      });
    }
  }
};

export const getThreads = async (req, res) => {
  try {
    await syncThreadsForUser(req.user);

    if (req.user.role !== 'caregiver' && req.query.caregiverId) {
      const caregiver = await resolveCaregiver(req.query.caregiverId);
      let caregiverUser = null;
      if (caregiver?.userId) caregiverUser = await User.findById(caregiver.userId).select('-password');
      await ensureThread({
        family: req.user,
        caregiverUser,
        caregiver: caregiver || { id: req.query.caregiverId, name: 'Caregiver', userId: null },
      });
    }

    if (req.user.role === 'caregiver' && req.query.familyUserId) {
      const family = await User.findById(req.query.familyUserId).select('-password');
      const cg = await findCaregiverProfile(req.user);
      if (family) {
        await ensureThread({ family, caregiverUser: req.user, caregiver: cg });
      }
    }

    const query = await participantQuery(req.user);
    const threads = await MessageThread.find(query).sort({ updatedAt: -1 });
    res.json(threads.map((thread) => mapThread(thread, req.user.role)));
  } catch (error) {
    console.error('Error fetching message threads:', error);
    res.status(500).json({ message: 'Server error retrieving messages' });
  }
};

export const sendMessage = async (req, res) => {
  try {
    const { threadId } = req.params;
    const { text } = req.body;

    if (!text || String(text).trim() === '') {
      return res.status(400).json({ message: 'Message text cannot be empty' });
    }

    const thread = await MessageThread.findById(threadId);
    if (!thread) {
      return res.status(404).json({ message: 'Chat thread not found' });
    }

    const allowed = await userOwnsThread(thread, req.user);
    if (!allowed) {
      return res.status(403).json({ message: 'You cannot send messages in this conversation' });
    }

    const senderRole = req.user.role === 'caregiver' ? 'caregiver' : 'family';
    const currentTime = nowLabel();
    const body = String(text).trim();

    thread.messages.push({
      sender: senderRole,
      senderRole,
      text: body,
      time: currentTime,
    });
    thread.lastMessage = body;
    thread.time = currentTime;

    if (senderRole === 'family') {
      thread.caregiverUnread = true;
      thread.caregiverUnreadCount = (thread.caregiverUnreadCount || 0) + 1;
      if (!thread.caregiverUser) {
        const cg = await resolveCaregiver(thread.caregiverId || thread.caregiverProfileId);
        if (cg?.userId) thread.caregiverUser = cg.userId;
      }
    } else {
      thread.familyUnread = true;
      thread.familyUnreadCount = (thread.familyUnreadCount || 0) + 1;
      thread.unread = true;
      thread.unreadCount = thread.familyUnreadCount;
      if (!thread.caregiverUser) thread.caregiverUser = req.user._id;
    }

    await thread.save();

    const recipientId = senderRole === 'family' ? thread.caregiverUser : thread.familyUser;
    if (recipientId) {
      const senderName = displayName(req.user, senderRole === 'family' ? 'A family' : 'Your caregiver');
      try {
        await Notification.create({
          user: recipientId,
          title: 'New Message',
          description: `${senderName}: ${body.slice(0, 120)}`,
          type: 'message',
          time: 'Just now',
        });
      } catch (notifErr) {
        console.error('Error creating message notification:', notifErr);
      }
    }

    res.status(201).json(mapThread(thread, req.user.role));
  } catch (error) {
    console.error('Error sending message:', error);
    res.status(500).json({ message: 'Server error sending message' });
  }
};

export const markThreadRead = async (req, res) => {
  try {
    const { threadId } = req.params;
    const thread = await MessageThread.findById(threadId);

    if (!thread) {
      return res.status(404).json({ message: 'Chat thread not found' });
    }

    const allowed = await userOwnsThread(thread, req.user);
    if (!allowed) {
      return res.status(403).json({ message: 'You cannot update this conversation' });
    }

    if (req.user.role === 'caregiver') {
      thread.caregiverUnread = false;
      thread.caregiverUnreadCount = 0;
    } else {
      thread.familyUnread = false;
      thread.familyUnreadCount = 0;
      thread.unread = false;
      thread.unreadCount = 0;
    }

    await thread.save();
    res.json(mapThread(thread, req.user.role));
  } catch (error) {
    console.error('Error marking thread as read:', error);
    res.status(500).json({ message: 'Server error marking thread read' });
  }
};
