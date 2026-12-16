const express = require('express');
const http = require('http');
const cors = require('cors');
const dotenv = require('dotenv');
const path = require('path');
const connectDB = require('./config/db');
const Message = require('./models/Message');
const Notification = require('./models/Notification');
const User = require('./models/User');

// 1. Load environment variables FIRST
dotenv.config();

// 2. Connect to MongoDB
connectDB();

// 3. Initialize Express & HTTP Server
const app = express();
const server = http.createServer(app);

// 4. CORS Configuration (Allows Localhost, Render, and Vercel Deployments)
const allowedOrigins = [
  'http://localhost:5173',
  'http://localhost:3000',
  'https://jmcreationcrm-1.onrender.com',
  'https://jmcreationcrm.onrender.com',
  'https://jmcreationcrm-26.vercel.app', // Your live Vercel Frontend
  process.env.FRONTEND_URL,
].filter(Boolean);

app.use(cors({
  origin: function (origin, callback) {
    // Allow requests with no origin (like mobile apps, Postman, or curl)
    if (!origin) return callback(null, true);

    if (allowedOrigins.indexOf(origin) !== -1 || process.env.NODE_ENV !== 'production') {
      callback(null, true);
    } else {
      console.log('Blocked by CORS:', origin);
      callback(new Error('Not allowed by CORS'));
    }
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));

app.use(express.json({ limit: '10mb' }));

// 5. Initialize Socket.io
const io = require('socket.io')(server, {
  cors: {
    origin: [
      'http://localhost:5173',
      'http://localhost:3000',
      'https://jmcreationcrm-1.onrender.com',
      'https://jmcreationcrm.onrender.com',
      'https://jmcreationcrm-26.vercel.app',
      process.env.FRONTEND_URL,
    ].filter(Boolean),
    methods: ['GET', 'POST'],
    credentials: true,
  },
});

// In-memory registry for video call rooms: roomCode -> Array of { socketId, user }
const videoRooms = new Map();

// Socket.io Connection Logic
io.on('connection', (socket) => {
  console.log(`⚡ Socket connected: ${socket.id}`);

  // Join user to their personal room (identified by their userId)
  socket.on('joinRoom', (userId) => {
    if (userId) {
      socket.join(String(userId));
      console.log(`👤 User joined room: ${userId}`);
    }
  });

  // Handle sending messages in real-time
  socket.on('sendMessage', async (data) => {
    try {
      const { sender, receiver, text } = data;
      if (!sender || !receiver || !text) return;

      // Save message to MongoDB
      const message = await Message.create({
        sender,
        receiver,
        text,
      });

      const messagePayload = {
        _id: message._id,
        sender,
        receiver,
        text,
        createdAt: message.createdAt,
      };

      // Emit to receiver's room so they receive it in real-time
      io.to(String(receiver)).emit('receiveMessage', messagePayload);
      // Also emit back to sender (for multi-tab sync / confirmation)
      io.to(String(sender)).emit('receiveMessage', messagePayload);

      // Auto-Trigger: Create Inbox Notification for the message receiver
      if (String(sender) !== String(receiver)) {
        try {
          const senderUser = await User.findById(sender).select('name');
          const senderName = senderUser?.name || 'Team Member';
          const preview = text.length > 120 ? `${text.slice(0, 117)}...` : text;
          const notif = await Notification.create({
            user: receiver,
            title: `New Message from ${senderName}`,
            message: preview,
            type: 'message',
            isRead: false,
          });
          io.to(String(receiver)).emit('newNotification', notif);
        } catch (notifErr) {
          console.error('Error creating message notification:', notifErr.message);
        }
      }
    } catch (error) {
      console.error('Error handling sendMessage socket event:', error.message);
    }
  });

  // --- WebRTC Video Calling Signaling (Self-Contained inside CRM) ---
  socket.on('joinVideoRoom', ({ roomCode, user }) => {
    if (!roomCode) return;
    const cleanRoom = String(roomCode).trim();
    socket.join(cleanRoom);

    if (!videoRooms.has(cleanRoom)) {
      videoRooms.set(cleanRoom, []);
    }
    const currentUsers = videoRooms.get(cleanRoom);

    // Filter out if this socket was already recorded
    const otherUsers = currentUsers.filter((u) => u.socketId !== socket.id);

    // Send existing users list to the new joiner
    socket.emit('allVideoUsers', otherUsers);

    // Add new user to the room registry
    currentUsers.push({ socketId: socket.id, user });

    // Inform others in the room that a new user joined
    socket.to(cleanRoom).emit('userJoinedVideo', {
      socketId: socket.id,
      user,
    });

    console.log(`📹 Socket ${socket.id} joined video room "${cleanRoom}". Room count: ${currentUsers.length}`);
  });

  // Relay WebRTC Offer / Answer / ICE Candidates
  socket.on('sendSignal', ({ userToSignal, callerId, signal, user }) => {
    io.to(userToSignal).emit('userSignalReceived', {
      signal,
      callerId: callerId || socket.id,
      user,
    });
  });

  socket.on('returnSignal', ({ to, callerId, signal }) => {
    io.to(to).emit('receivingReturnedSignal', {
      signal,
      id: callerId || socket.id,
    });
  });

  // Live In-Meeting Text Chat
  socket.on('sendVideoChat', ({ roomCode, message, user, time }) => {
    if (!roomCode) return;
    const cleanRoom = String(roomCode).trim();
    io.to(cleanRoom).emit('receiveVideoChat', {
      id: `${Date.now()}-${Math.random()}`,
      senderSocketId: socket.id,
      user,
      message,
      time: time || new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    });
  });

  // Explicit leave
  socket.on('leaveVideoRoom', ({ roomCode }) => {
    if (!roomCode) return;
    const cleanRoom = String(roomCode).trim();
    socket.leave(cleanRoom);

    if (videoRooms.has(cleanRoom)) {
      const remaining = videoRooms.get(cleanRoom).filter((u) => u.socketId !== socket.id);
      if (remaining.length === 0) {
        videoRooms.delete(cleanRoom);
      } else {
        videoRooms.set(cleanRoom, remaining);
      }
    }

    socket.to(cleanRoom).emit('userLeftVideo', { socketId: socket.id });
    console.log(`👋 Socket ${socket.id} left video room "${cleanRoom}"`);
  });

  socket.on('disconnect', () => {
    console.log(`🔌 Socket disconnected: ${socket.id}`);

    // Check all video rooms and remove this socket
    for (const [roomCode, users] of videoRooms.entries()) {
      const found = users.some((u) => u.socketId === socket.id);
      if (found) {
        const remaining = users.filter((u) => u.socketId !== socket.id);
        if (remaining.length === 0) {
          videoRooms.delete(roomCode);
        } else {
          videoRooms.set(roomCode, remaining);
        }
        io.to(roomCode).emit('userLeftVideo', { socketId: socket.id });
        console.log(`🔌 Removed socket ${socket.id} from video room "${roomCode}"`);
      }
    }
  });
});

// 6. Test Route
app.get('/', (req, res) => {
  res.json({ message: 'Backend is running' });
});

// Routes
const authRoutes = require('./routes/authRoutes');
const clientRoutes = require('./routes/clientRoutes');
const taskRoutes = require('./routes/taskRoutes');
const userRoutes = require('./routes/userRoutes');
const testPdfRoute = require('./routes/testPdfRoute');
const documentRoutes = require('./routes/documentRoutes');
const callRoutes = require('./routes/callRoutes');
const attendanceRoutes = require('./routes/attendanceRoutes');
const eventRoutes = require('./routes/eventRoutes');
const messageRoutes = require('./routes/messageRoutes');
const clientDashboardRoutes = require('./routes/clientDashboardRoutes');
const notificationRoutes = require('./routes/notificationRoutes');
const ticketRoutes = require('./routes/ticketRoutes');
const internRoutes = require('./routes/internRoutes');
const projectRoutes = require('./routes/projectRoutes');
const contractRoutes = require('./routes/contractRoutes');
const leaveRoutes = require('./routes/leaveRoutes');
const { initReminderEngine } = require('./utils/reminderEngine');

// Serve Assets (Logos)
app.use('/assets', express.static(path.join(__dirname, 'assets')));
app.use('/assets', express.static(path.join(__dirname, '../assets')));
app.use('/assets', express.static('assets'));

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/clients', clientRoutes);
app.use('/api/tasks', taskRoutes);
app.use('/api/users', userRoutes);
app.use('/api/test-pdf', testPdfRoute);
app.use('/api/documents', documentRoutes);
app.use('/api/calls', callRoutes);
app.use('/api/attendance', attendanceRoutes);
app.use('/api/events', eventRoutes);
app.use('/api/messages', messageRoutes);
app.use('/api/client-dashboard', clientDashboardRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/tickets', ticketRoutes);
app.use('/api/interns', internRoutes);
app.use('/api/projects', projectRoutes);
app.use('/api/contracts', contractRoutes);
app.use('/api/leaves', leaveRoutes);

// 7. Start the Server & Automation Engines
const PORT = process.env.PORT || 5000;

// Initialize Background Automation
initReminderEngine();

// CRITICAL FOR RENDER: Use '0.0.0.0' instead of 'localhost'
server.listen(PORT, '0.0.0.0', () => {
  console.log(`🚀 Server running on port ${PORT}`);
});