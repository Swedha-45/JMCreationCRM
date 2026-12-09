const Message = require('../models/Message');
const Notification = require('../models/Notification');

// @desc    Get conversation between logged-in user and receiver
// @route   GET /api/messages/:receiverId
// @access  Private
exports.getMessages = async (req, res) => {
  try {
    const currentUserId = req.user._id;
    const { receiverId } = req.params;

    const messages = await Message.find({
      $or: [
        { sender: currentUserId, receiver: receiverId },
        { sender: receiverId, receiver: currentUserId },
      ],
    })
      .sort({ createdAt: 1 })
      .populate('sender', 'name email role')
      .populate('receiver', 'name email role');

    res.status(200).json({
      success: true,
      count: messages.length,
      data: messages,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Send a message (HTTP fallback)
// @route   POST /api/messages
// @access  Private
exports.sendMessage = async (req, res) => {
  try {
    const { receiverId, text } = req.body;
    const senderId = req.user._id;

    if (!receiverId || !text) {
      return res.status(400).json({ success: false, message: 'Receiver and text are required' });
    }

    const message = await Message.create({
      sender: senderId,
      receiver: receiverId,
      text,
    });

    const populated = await Message.findById(message._id)
      .populate('sender', 'name email role')
      .populate('receiver', 'name email role');

    // Auto-Trigger: Create Inbox Notification for receiver
    if (String(senderId) !== String(receiverId)) {
      try {
        const senderName = populated?.sender?.name || req.user?.name || 'Team Member';
        const preview = text.length > 120 ? `${text.slice(0, 117)}...` : text;
        await Notification.create({
          user: receiverId,
          title: `New Message from ${senderName}`,
          message: preview,
          type: 'message',
          isRead: false,
        });
      } catch (notifErr) {
        console.error('Failed to create message notification:', notifErr.message);
      }
    }

    res.status(201).json({ success: true, data: populated });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};
