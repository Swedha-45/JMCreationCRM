import { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useSocket } from '../../context/SocketContext';
import api from '../../api/axios';
import {
  Video,
  VideoOff,
  Mic,
  MicOff,
  PhoneOff,
  MonitorUp,
  MessageSquare,
  Copy,
  Check,
  Users,
  Clock,
  Calendar,
  Plus,
  Link as LinkIcon,
  Share2,
  ShieldCheck,
  Sparkles,
  Send,
  X,
  Loader2,
} from 'lucide-react';

const ICE_SERVERS = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
    { urls: 'stun:stun2.l.google.com:19302' },
  ],
};

// Reusable Video Stream Tile Component
const VideoTile = ({ stream, participant, isLocal = false, isMicMuted = false, isVideoOff = false }) => {
  const videoRef = useRef(null);

  useEffect(() => {
    if (videoRef.current && stream) {
      videoRef.current.srcObject = stream;
    }
  }, [stream]);

  const displayName = participant?.name || (isLocal ? 'You' : 'Attendee');
  const initial = displayName.charAt(0).toUpperCase();

  return (
    <div className="relative bg-surface border border-border/80 rounded-2xl overflow-hidden flex items-center justify-center shadow-lg w-full h-full min-h-[220px] max-h-[75vh]">
      {/* Video Element */}
      <video
        ref={videoRef}
        autoPlay
        playsInline
        muted={isLocal}
        className={`w-full h-full object-cover transition-opacity duration-300 ${
          isVideoOff ? 'opacity-0 absolute pointer-events-none' : 'opacity-100'
        } ${isLocal ? 'scale-x-[-1]' : ''}`}
      />

      {/* Avatar Placeholder when Video is Off */}
      {isVideoOff && (
        <div className="flex flex-col items-center justify-center p-6 text-center animate-in fade-in">
          <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-full bg-primary/20 border-2 border-primary/40 flex items-center justify-center text-primary text-2xl sm:text-3xl font-bold mb-3 shadow-inner">
            {initial}
          </div>
          <span className="text-sm font-semibold text-white tracking-wide">{displayName}</span>
          <span className="text-xs text-gray-500 mt-0.5">Camera is off</span>
        </div>
      )}

      {/* Bottom Name Pill */}
      <div className="absolute bottom-3 left-3 bg-black/60 backdrop-blur-md px-3 py-1 rounded-lg text-xs font-medium text-white flex items-center gap-2 border border-white/10 z-10">
        <span>{isLocal ? `${displayName} (You)` : displayName}</span>
        {isMicMuted && (
          <span className="text-red-400 flex items-center" title="Microphone muted">
            <MicOff size={13} />
          </span>
        )}
      </div>

      {/* Top Status Indicators */}
      {isLocal && (
        <div className="absolute top-3 right-3 bg-primary/80 backdrop-blur-sm px-2 py-0.5 rounded text-[10px] font-semibold text-white tracking-wider uppercase z-10">
          Local
        </div>
      )}
    </div>
  );
};

const VideoMeetings = () => {
  const { roomCode: paramRoomCode } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { socket } = useSocket();

  // Navigation / Lobby States
  const [activeRoom, setActiveRoom] = useState(paramRoomCode || null);
  const [inputCode, setInputCode] = useState('');
  const [scheduledEvents, setScheduledEvents] = useState([]);
  const [loadingEvents, setLoadingEvents] = useState(true);
  const [generatedForLater, setGeneratedForLater] = useState(null);
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);

  // In-Call Media States
  const [localStream, setLocalStream] = useState(null);
  const [remotePeers, setRemotePeers] = useState({}); // { [socketId]: { stream, user, isMuted, isVideoOff } }
  const [isMicMuted, setIsMicMuted] = useState(false);
  const [isVideoOff, setIsVideoOff] = useState(false);
  const [isScreenSharing, setIsScreenSharing] = useState(false);
  const [connectingCall, setConnectingCall] = useState(false);
  const [mediaError, setMediaError] = useState('');

  // Live In-Meeting Chat States
  const [isChatOpen, setIsChatOpen] = useState(false);
  const [chatMessages, setChatMessages] = useState([]);
  const [chatInput, setChatInput] = useState('');
  const [unreadChatCount, setUnreadChatCount] = useState(0);

  // WebRTC Refs
  const localStreamRef = useRef(null);
  const peerConnectionsRef = useRef({}); // { [socketId]: RTCPeerConnection }
  const screenTrackRef = useRef(null);
  const cameraVideoTrackRef = useRef(null);
  const chatScrollRef = useRef(null);

  // Sync route param with activeRoom
  useEffect(() => {
    if (paramRoomCode) {
      setActiveRoom(paramRoomCode);
    }
  }, [paramRoomCode]);

  // Fetch upcoming scheduled events from Calendar
  useEffect(() => {
    const fetchEvents = async () => {
      try {
        const res = await api.get('/events');
        setScheduledEvents(res.data.data || []);
      } catch (err) {
        console.error('Failed to load scheduled events:', err);
      } finally {
        setLoadingEvents(false);
      }
    };
    fetchEvents();
  }, []);

  // Auto-scroll chat drawer
  useEffect(() => {
    if (chatScrollRef.current) {
      chatScrollRef.current.scrollTop = chatScrollRef.current.scrollHeight;
    }
  }, [chatMessages, isChatOpen]);

  // Reset unread count when chat opens
  useEffect(() => {
    if (isChatOpen) {
      setUnreadChatCount(0);
    }
  }, [isChatOpen]);

  // ==========================================
  // WEBRTC PEER CONNECTION CREATION
  // ==========================================
  const createPeerConnection = (targetSocketId, targetUser) => {
    if (peerConnectionsRef.current[targetSocketId]) {
      return peerConnectionsRef.current[targetSocketId];
    }

    const pc = new RTCPeerConnection(ICE_SERVERS);

    // 1. Add existing local tracks to this new connection
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((track) => {
        pc.addTrack(track, localStreamRef.current);
      });
    }

    // 2. Handle remote track event
    pc.ontrack = (event) => {
      const incomingStream = event.streams[0];
      setRemotePeers((prev) => ({
        ...prev,
        [targetSocketId]: {
          stream: incomingStream,
          user: targetUser,
        },
      }));
    };

    // 3. Handle ICE Candidate generation
    pc.onicecandidate = (event) => {
      if (event.candidate && socket) {
        socket.emit('sendSignal', {
          userToSignal: targetSocketId,
          callerId: socket.id,
          signal: { candidate: event.candidate },
          user: { name: user?.name, email: user?.email, role: user?.role },
        });
      }
    };

    // 4. Handle connection state changes
    pc.onconnectionstatechange = () => {
      if (pc.connectionState === 'disconnected' || pc.connectionState === 'failed' || pc.connectionState === 'closed') {
        removePeer(targetSocketId);
      }
    };

    peerConnectionsRef.current[targetSocketId] = pc;
    return pc;
  };

  const removePeer = (socketId) => {
    if (peerConnectionsRef.current[socketId]) {
      try {
        peerConnectionsRef.current[socketId].close();
      } catch (e) {
        console.error('Error closing peer connection:', e);
      }
      delete peerConnectionsRef.current[socketId];
    }
    setRemotePeers((prev) => {
      const next = { ...prev };
      delete next[socketId];
      return next;
    });
  };

  // ==========================================
  // JOIN MEETING & SOCKET SIGNALING LIFECYCLE
  // ==========================================
  useEffect(() => {
    if (!activeRoom || !socket) return;

    let isMounted = true;
    setConnectingCall(true);
    setMediaError('');

    // 1. Acquire Local Camera and Microphone
    const startCall = async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { width: { ideal: 1280 }, height: { ideal: 720 } },
          audio: true,
        });

        if (!isMounted) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }

        localStreamRef.current = stream;
        cameraVideoTrackRef.current = stream.getVideoTracks()[0];
        setLocalStream(stream);

        // 2. Join the room on the Socket.io server
        socket.emit('joinVideoRoom', {
          roomCode: activeRoom,
          user: { name: user?.name, email: user?.email, role: user?.role },
        });
      } catch (err) {
        console.error('Failed to get media devices:', err);
        setMediaError('Camera or microphone access was denied or not found. You can still join in view-only mode.');
        // Fallback: join without local media
        socket.emit('joinVideoRoom', {
          roomCode: activeRoom,
          user: { name: user?.name, email: user?.email, role: user?.role },
        });
      } finally {
        if (isMounted) setConnectingCall(false);
      }
    };

    startCall();

    // ==========================================
    // SOCKET LISTENERS
    // ==========================================

    // A. Received existing users list upon entering the room
    const handleAllVideoUsers = async (existingUsers) => {
      for (const peer of existingUsers) {
        try {
          const pc = createPeerConnection(peer.socketId, peer.user);
          const offer = await pc.createOffer();
          await pc.setLocalDescription(offer);

          socket.emit('sendSignal', {
            userToSignal: peer.socketId,
            callerId: socket.id,
            signal: offer,
            user: { name: user?.name, email: user?.email, role: user?.role },
          });
        } catch (err) {
          console.error('Error creating offer for existing user:', err);
        }
      }
    };

    // B. A new user joined the room
    const handleUserJoinedVideo = async ({ socketId, user: joinedUser }) => {
      try {
        const pc = createPeerConnection(socketId, joinedUser);
        const offer = await pc.createOffer();
        await pc.setLocalDescription(offer);

        socket.emit('sendSignal', {
          userToSignal: socketId,
          callerId: socket.id,
          signal: offer,
          user: { name: user?.name, email: user?.email, role: user?.role },
        });
      } catch (err) {
        console.error('Error sending offer to new user:', err);
      }
    };

    // C. Incoming WebRTC Signal (Offer or ICE Candidate)
    const handleUserSignalReceived = async ({ signal, callerId, user: senderUser }) => {
      try {
        if (signal.type === 'offer') {
          const pc = createPeerConnection(callerId, senderUser);
          await pc.setRemoteDescription(new RTCSessionDescription(signal));
          const answer = await pc.createAnswer();
          await pc.setLocalDescription(answer);

          socket.emit('returnSignal', {
            to: callerId,
            callerId: socket.id,
            signal: answer,
          });
        } else if (signal.candidate) {
          const pc = peerConnectionsRef.current[callerId];
          if (pc) {
            await pc.addIceCandidate(new RTCIceCandidate(signal.candidate));
          }
        }
      } catch (err) {
        console.error('Error handling received signal:', err);
      }
    };

    // D. Returned Answer from remote peer
    const handleReceivingReturnedSignal = async ({ signal, id }) => {
      try {
        const pc = peerConnectionsRef.current[id];
        if (pc && signal.type === 'answer') {
          await pc.setRemoteDescription(new RTCSessionDescription(signal));
        }
      } catch (err) {
        console.error('Error handling returned signal answer:', err);
      }
    };

    // E. A user left the room
    const handleUserLeftVideo = ({ socketId }) => {
      removePeer(socketId);
    };

    // F. In-meeting chat message
    const handleReceiveVideoChat = (chatItem) => {
      setChatMessages((prev) => [...prev, chatItem]);
      if (!isChatOpen && chatItem.senderSocketId !== socket.id) {
        setUnreadChatCount((prev) => prev + 1);
      }
    };

    socket.on('allVideoUsers', handleAllVideoUsers);
    socket.on('userJoinedVideo', handleUserJoinedVideo);
    socket.on('userSignalReceived', handleUserSignalReceived);
    socket.on('receivingReturnedSignal', handleReceivingReturnedSignal);
    socket.on('userLeftVideo', handleUserLeftVideo);
    socket.on('receiveVideoChat', handleReceiveVideoChat);

    return () => {
      isMounted = false;

      // Clean up socket listeners
      socket.off('allVideoUsers', handleAllVideoUsers);
      socket.off('userJoinedVideo', handleUserJoinedVideo);
      socket.off('userSignalReceived', handleUserSignalReceived);
      socket.off('receivingReturnedSignal', handleReceivingReturnedSignal);
      socket.off('userLeftVideo', handleUserLeftVideo);
      socket.off('receiveVideoChat', handleReceiveVideoChat);

      // Clean up local media tracks
      if (localStreamRef.current) {
        localStreamRef.current.getTracks().forEach((track) => track.stop());
        localStreamRef.current = null;
      }
      if (screenTrackRef.current) {
        screenTrackRef.current.stop();
        screenTrackRef.current = null;
      }

      // Close all peer connections
      Object.keys(peerConnectionsRef.current).forEach((id) => {
        try {
          peerConnectionsRef.current[id].close();
        } catch (e) {
          // ignore
        }
      });
      peerConnectionsRef.current = {};
      setRemotePeers({});
      setLocalStream(null);
    };
  }, [activeRoom, socket]);

  // ==========================================
  // MEDIA CONTROL HANDLERS
  // ==========================================
  const toggleMic = () => {
    if (localStreamRef.current) {
      const audioTrack = localStreamRef.current.getAudioTracks()[0];
      if (audioTrack) {
        audioTrack.enabled = !audioTrack.enabled;
        setIsMicMuted(!audioTrack.enabled);
      }
    }
  };

  const toggleCamera = () => {
    if (localStreamRef.current) {
      const videoTrack = localStreamRef.current.getVideoTracks()[0];
      if (videoTrack) {
        videoTrack.enabled = !videoTrack.enabled;
        setIsVideoOff(!videoTrack.enabled);
      }
    }
  };

  const toggleScreenShare = async () => {
    if (!isScreenSharing) {
      try {
        const screenStream = await navigator.mediaDevices.getDisplayMedia({
          video: true,
          audio: true,
        });
        const screenTrack = screenStream.getVideoTracks()[0];
        screenTrackRef.current = screenTrack;

        // Replace video track on all active peer connections
        Object.values(peerConnectionsRef.current).forEach((pc) => {
          const senders = pc.getSenders();
          const videoSender = senders.find((s) => s.track && s.track.kind === 'video');
          if (videoSender) {
            videoSender.replaceTrack(screenTrack);
          }
        });

        // Update local stream preview
        setLocalStream(screenStream);
        setIsScreenSharing(true);

        // When user stops screen share via native browser UI bar
        screenTrack.onended = () => {
          stopScreenShare();
        };
      } catch (err) {
        console.error('Error starting screen share:', err);
      }
    } else {
      stopScreenShare();
    }
  };

  const stopScreenShare = () => {
    if (screenTrackRef.current) {
      screenTrackRef.current.stop();
      screenTrackRef.current = null;
    }

    // Restore camera video track to all active peer connections
    const cameraTrack = cameraVideoTrackRef.current;
    if (cameraTrack) {
      Object.values(peerConnectionsRef.current).forEach((pc) => {
        const senders = pc.getSenders();
        const videoSender = senders.find((s) => s.track && s.track.kind === 'video');
        if (videoSender) {
          videoSender.replaceTrack(cameraTrack);
        }
      });
    }

    if (localStreamRef.current) {
      setLocalStream(localStreamRef.current);
    }
    setIsScreenSharing(false);
  };

  const handleLeaveCall = () => {
    if (socket && activeRoom) {
      socket.emit('leaveVideoRoom', { roomCode: activeRoom });
    }

    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((t) => t.stop());
      localStreamRef.current = null;
    }
    if (screenTrackRef.current) {
      screenTrackRef.current.stop();
      screenTrackRef.current = null;
    }

    Object.keys(peerConnectionsRef.current).forEach((id) => {
      try {
        peerConnectionsRef.current[id].close();
      } catch (e) {
        // ignore
      }
    });
    peerConnectionsRef.current = {};

    setRemotePeers({});
    setLocalStream(null);
    setActiveRoom(null);
    setChatMessages([]);
    navigate('/video');
  };

  // ==========================================
  // CHAT HANDLER
  // ==========================================
  const handleSendChat = (e) => {
    if (e) e.preventDefault();
    if (!chatInput.trim() || !socket || !activeRoom) return;

    socket.emit('sendVideoChat', {
      roomCode: activeRoom,
      message: chatInput.trim(),
      user: { name: user?.name || 'Member' },
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    });

    setChatInput('');
  };

  // ==========================================
  // LOBBY HELPERS
  // ==========================================
  const generateMeetingCode = () => {
    const part1 = Math.random().toString(36).substring(2, 6);
    const part2 = Math.random().toString(36).substring(2, 6);
    return `jm-${part1}-${part2}`;
  };

  const handleStartInstantMeeting = () => {
    const newCode = generateMeetingCode();
    setActiveRoom(newCode);
    navigate(`/video/${newCode}`);
  };

  const handleJoinByCode = (e) => {
    if (e) e.preventDefault();
    if (!inputCode.trim()) return;

    let cleanCode = inputCode.trim();
    if (cleanCode.includes('/')) {
      const parts = cleanCode.split('/').filter(Boolean);
      cleanCode = parts[parts.length - 1];
    }
    cleanCode = cleanCode.split('?')[0];

    if (cleanCode) {
      setActiveRoom(cleanCode);
      navigate(`/video/${cleanCode}`);
      setInputCode('');
    }
  };

  const copyToClipboard = (text, type = 'link') => {
    navigator.clipboard.writeText(text);
    if (type === 'link') {
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    } else {
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 2000);
    }
  };

  const currentMeetingUrl = `${window.location.origin}/video/${activeRoom}`;
  const remotePeersList = Object.entries(remotePeers);
  const totalParticipants = 1 + remotePeersList.length;

  // Determine grid columns dynamically based on participant count
  const getGridClass = () => {
    if (totalParticipants === 1) return 'grid-cols-1';
    if (totalParticipants === 2) return 'grid-cols-1 sm:grid-cols-2';
    if (totalParticipants <= 4) return 'grid-cols-1 sm:grid-cols-2';
    return 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3';
  };

  // ==========================================
  // RENDER: LIVE WEBRTC CALL SCREEN
  // ==========================================
  if (activeRoom) {
    return (
      <div className="h-[calc(100dvh-5.75rem)] lg:h-[calc(100dvh-4rem)] flex flex-col bg-[#0B0F19] -mx-1 sm:mx-0 lg:-m-4 rounded-2xl overflow-hidden border border-border select-none">
        {/* Top Control Bar */}
        <div className="bg-surface/90 border-b border-border px-3 sm:px-5 py-2.5 sm:py-3 flex flex-wrap items-center justify-between gap-2 sm:gap-4 shrink-0 shadow-md z-20 backdrop-blur-md">
          {/* Left: Meeting Info */}
          <div className="flex items-center gap-3">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse" />
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xs uppercase tracking-wider text-gray-400 font-semibold">Meeting Code:</span>
                <span className="text-sm font-mono font-bold text-white bg-background px-2.5 py-0.5 rounded-md border border-border">
                  {activeRoom}
                </span>
                <button
                  type="button"
                  onClick={() => copyToClipboard(activeRoom, 'code')}
                  className="px-2 py-1 rounded text-xs font-medium bg-background border border-border text-gray-300 hover:text-white flex items-center gap-1 transition-colors cursor-pointer"
                  title="Copy code"
                >
                  {copiedCode ? <Check size={12} className="text-emerald-400" /> : <Copy size={12} />}
                  {copiedCode ? 'Copied' : 'Copy'}
                </button>
              </div>
            </div>
          </div>

          {/* Right: Actions */}
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => copyToClipboard(currentMeetingUrl, 'link')}
              className="px-3.5 py-1.5 bg-surface hover:bg-surface/80 border border-border text-xs font-medium text-gray-200 rounded-xl flex items-center gap-2 shadow-sm transition-all cursor-pointer"
            >
              {copiedLink ? (
                <>
                  <Check size={14} className="text-emerald-400" />
                  <span className="text-emerald-400 font-semibold">Invite Link Copied!</span>
                </>
              ) : (
                <>
                  <Share2 size={14} className="text-primary" />
                  <span>Share Invite Link</span>
                </>
              )}
            </button>

            <div className="flex items-center gap-1.5 text-xs text-gray-400 bg-background px-3 py-1.5 rounded-xl border border-border">
              <Users size={14} className="text-primary" />
              <span>{totalParticipants} in room</span>
            </div>
          </div>
        </div>

        {/* Media Warning Alert (if any) */}
        {mediaError && (
          <div className="px-5 py-2 bg-amber-500/10 border-b border-amber-500/20 text-amber-300 text-xs flex items-center justify-between">
            <span>⚠️ {mediaError}</span>
            <button onClick={() => setMediaError('')} className="text-amber-300 hover:text-white ml-2">✕</button>
          </div>
        )}

        {/* Center: Video Grid & Live Chat Split */}
        <div className="flex-1 flex overflow-hidden relative">
          {/* Video Grid */}
          <div className="flex-1 p-4 overflow-y-auto flex items-center justify-center">
            {connectingCall ? (
              <div className="flex flex-col items-center justify-center gap-3 text-primary">
                <Loader2 size={36} className="animate-spin" />
                <p className="text-sm text-gray-300 font-medium">Connecting to WebRTC media room...</p>
                <p className="text-xs text-gray-500 font-mono">{activeRoom}</p>
              </div>
            ) : (
              <div className={`grid gap-4 w-full h-full max-w-6xl mx-auto items-center justify-center ${getGridClass()}`}>
                {/* 1. Local Participant Tile */}
                <VideoTile
                  stream={localStream}
                  participant={user}
                  isLocal={true}
                  isMicMuted={isMicMuted}
                  isVideoOff={isVideoOff}
                />

                {/* 2. Remote Participants Tiles */}
                {remotePeersList.map(([peerSocketId, peerData]) => (
                  <VideoTile
                    key={peerSocketId}
                    stream={peerData.stream}
                    participant={peerData.user}
                    isLocal={false}
                    isMicMuted={false}
                    isVideoOff={false}
                  />
                ))}
              </div>
            )}
          </div>

          {/* Right: In-Call Live Chat Drawer (Overlay on mobile, side panel on md+) */}
          {isChatOpen && (
            <div className="absolute inset-0 md:static md:w-80 lg:w-96 bg-surface border-l border-border flex flex-col shrink-0 z-20 animate-in slide-in-from-right duration-200">
              {/* Chat Header */}
              <div className="p-4 border-b border-border flex items-center justify-between">
                <h3 className="text-sm font-bold text-white flex items-center gap-2">
                  <MessageSquare size={16} className="text-primary" /> In-Call Chat
                </h3>
                <button
                  onClick={() => setIsChatOpen(false)}
                  className="text-gray-400 hover:text-white cursor-pointer"
                >
                  <X size={18} />
                </button>
              </div>

              {/* Chat Messages */}
              <div ref={chatScrollRef} className="flex-1 p-4 overflow-y-auto space-y-3 custom-scrollbar">
                {chatMessages.length === 0 ? (
                  <div className="h-full flex flex-col items-center justify-center text-center text-gray-500 text-xs p-4">
                    <MessageSquare size={24} className="mb-2 opacity-40" />
                    <p>No messages yet.</p>
                    <p className="text-[11px] mt-0.5 text-gray-600">Messages sent here can be seen by everyone in this call.</p>
                  </div>
                ) : (
                  chatMessages.map((msg) => {
                    const isMe = msg.senderSocketId === socket?.id;
                    return (
                      <div key={msg.id} className={`flex flex-col ${isMe ? 'items-end' : 'items-start'}`}>
                        <div className="flex items-center gap-1.5 mb-1 text-[11px] text-gray-400">
                          <span className="font-semibold text-gray-300">{isMe ? 'You' : msg.user?.name || 'Member'}</span>
                          <span>•</span>
                          <span>{msg.time}</span>
                        </div>
                        <div
                          className={`px-3 py-2 rounded-xl text-xs max-w-[85%] break-words ${
                            isMe ? 'bg-primary text-white rounded-br-none' : 'bg-background border border-border text-gray-200 rounded-bl-none'
                          }`}
                        >
                          {msg.message}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              {/* Chat Input */}
              <form onSubmit={handleSendChat} className="p-3 border-t border-border flex gap-2 bg-background/50">
                <input
                  type="text"
                  placeholder="Send a message to everyone..."
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  className="flex-1 px-3 py-2 bg-background border border-border rounded-xl text-xs text-white placeholder-gray-500 focus:outline-none focus:border-primary"
                />
                <button
                  type="submit"
                  disabled={!chatInput.trim()}
                  className="p-2 bg-primary hover:bg-primary/90 text-white rounded-xl disabled:opacity-40 transition-colors cursor-pointer"
                >
                  <Send size={15} />
                </button>
              </form>
            </div>
          )}
        </div>

        {/* Bottom Google Meet Controls Bar */}
        <div className="bg-surface/95 border-t border-border px-3 sm:px-6 py-3 sm:py-4 flex items-center justify-center gap-2.5 sm:gap-4 shrink-0 shadow-2xl backdrop-blur-md z-30">
          {/* 1. Mic Button */}
          <button
            type="button"
            onClick={toggleMic}
            className={`w-12 h-12 rounded-full flex items-center justify-center transition-all cursor-pointer shadow-md ${
              isMicMuted
                ? 'bg-red-500/20 border-2 border-red-500 text-red-400 hover:bg-red-500/30'
                : 'bg-background hover:bg-white/10 border border-border text-white'
            }`}
            title={isMicMuted ? 'Turn on microphone' : 'Turn off microphone'}
          >
            {isMicMuted ? <MicOff size={20} /> : <Mic size={20} />}
          </button>

          {/* 2. Camera Button */}
          <button
            type="button"
            onClick={toggleCamera}
            className={`w-12 h-12 rounded-full flex items-center justify-center transition-all cursor-pointer shadow-md ${
              isVideoOff
                ? 'bg-red-500/20 border-2 border-red-500 text-red-400 hover:bg-red-500/30'
                : 'bg-background hover:bg-white/10 border border-border text-white'
            }`}
            title={isVideoOff ? 'Turn on camera' : 'Turn off camera'}
          >
            {isVideoOff ? <VideoOff size={20} /> : <Video size={20} />}
          </button>

          {/* 3. Screen Share Button */}
          <button
            type="button"
            onClick={toggleScreenShare}
            className={`w-12 h-12 rounded-full flex items-center justify-center transition-all cursor-pointer shadow-md ${
              isScreenSharing
                ? 'bg-primary text-white border-2 border-primary shadow-primary/30'
                : 'bg-background hover:bg-white/10 border border-border text-white'
            }`}
            title={isScreenSharing ? 'Stop sharing screen' : 'Share your screen'}
          >
            <MonitorUp size={20} />
          </button>

          {/* 4. Chat Toggle Button */}
          <button
            type="button"
            onClick={() => setIsChatOpen(!isChatOpen)}
            className={`w-12 h-12 rounded-full relative flex items-center justify-center transition-all cursor-pointer shadow-md ${
              isChatOpen
                ? 'bg-primary/20 border-2 border-primary text-primary'
                : 'bg-background hover:bg-white/10 border border-border text-white'
            }`}
            title="In-call messages"
          >
            <MessageSquare size={20} />
            {unreadChatCount > 0 && !isChatOpen && (
              <span className="absolute -top-1 -right-1 w-5 h-5 bg-primary text-white text-[10px] font-bold rounded-full flex items-center justify-center shadow-lg">
                {unreadChatCount}
              </span>
            )}
          </button>

          {/* 5. End Call Button */}
          <button
            type="button"
            onClick={handleLeaveCall}
            className="px-6 h-12 rounded-full bg-red-600 hover:bg-red-700 text-white font-bold text-sm flex items-center gap-2 shadow-lg shadow-red-600/30 transition-all cursor-pointer ml-2"
            title="Leave call"
          >
            <PhoneOff size={20} />
            <span className="hidden sm:inline">Leave Call</span>
          </button>
        </div>
      </div>
    );
  }

  // ==========================================
  // RENDER: LOBBY & PRE-MEETING VIEW
  // ==========================================
  return (
    <div className="max-w-6xl mx-auto space-y-8 pb-12 animate-in fade-in duration-300">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight flex items-center gap-3">
            <Video className="text-primary" size={28} /> Video Meetings
          </h1>
          <p className="text-sm text-gray-400 mt-1">
            Secure, 100% private in-house video calling. No external logins, no third-party accounts.
          </p>
        </div>

        <div className="flex items-center gap-2 text-xs text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-3 py-1.5 rounded-xl font-medium">
          <ShieldCheck size={15} /> Native WebRTC • Self-Hosted on JM CRM
        </div>
      </div>

      {/* Main Action Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Card 1: New Meeting */}
        <div className="bg-surface border border-border p-7 rounded-2xl flex flex-col justify-between shadow-xl relative overflow-hidden group hover:border-primary/50 transition-all">
          <div className="absolute -right-8 -top-8 w-32 h-32 bg-primary/5 rounded-full blur-2xl group-hover:bg-primary/10 transition-all" />

          <div>
            <div className="w-14 h-14 bg-primary/10 border border-primary/20 rounded-2xl flex items-center justify-center text-primary mb-5 shadow-inner">
              <Video size={28} />
            </div>
            <h2 className="text-xl font-bold text-white mb-2">New Meeting</h2>
            <p className="text-xs text-gray-400 leading-relaxed mb-6">
              Start an instant video room right now with camera, microphone, screen sharing, and live text chat.
            </p>
          </div>

          <div className="space-y-2.5">
            <button
              onClick={handleStartInstantMeeting}
              className="w-full py-3 px-5 bg-primary hover:bg-primary/90 text-white font-medium text-sm rounded-xl flex items-center justify-center gap-2 shadow-lg shadow-primary/20 transition-all cursor-pointer"
            >
              <Plus size={18} /> Start Instant Meeting
            </button>

            <button
              onClick={() => setGeneratedForLater(generateMeetingCode())}
              className="w-full py-2.5 px-4 bg-background hover:bg-background/80 border border-border text-gray-300 hover:text-white font-medium text-xs rounded-xl flex items-center justify-center gap-2 transition-all cursor-pointer"
            >
              <Sparkles size={14} className="text-primary" /> Create a Meeting Link for Later
            </button>
          </div>

          {/* Meeting Link for Later Box */}
          {generatedForLater && (
            <div className="mt-4 p-3.5 bg-background/90 border border-primary/30 rounded-xl space-y-2 animate-in fade-in">
              <p className="text-[11px] text-gray-400">Share this link with your team or client:</p>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  readOnly
                  value={`${window.location.origin}/video/${generatedForLater}`}
                  className="w-full text-xs bg-surface border border-border rounded-lg px-2.5 py-2 text-white font-mono select-all focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => copyToClipboard(`${window.location.origin}/video/${generatedForLater}`, 'link')}
                  className="px-3 py-2 bg-primary/20 hover:bg-primary/30 text-primary border border-primary/30 text-xs font-semibold rounded-lg shrink-0 flex items-center gap-1 cursor-pointer transition-colors"
                >
                  {copiedLink ? <Check size={13} /> : <Copy size={13} />}
                  {copiedLink ? 'Copied' : 'Copy'}
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Card 2: Join a Meeting */}
        <div className="bg-surface border border-border p-7 rounded-2xl flex flex-col justify-between shadow-xl">
          <div>
            <div className="w-14 h-14 bg-indigo-500/10 border border-indigo-500/20 rounded-2xl flex items-center justify-center text-indigo-400 mb-5 shadow-inner">
              <LinkIcon size={28} />
            </div>
            <h2 className="text-xl font-bold text-white mb-2">Join with Code</h2>
            <p className="text-xs text-gray-400 leading-relaxed mb-6">
              Enter the meeting code (e.g., <span className="font-mono text-gray-300">jm-xxxx-xxxx</span>) or paste the full meeting link.
            </p>
          </div>

          <form onSubmit={handleJoinByCode} className="space-y-4">
            <div className="relative">
              <LinkIcon className="absolute left-3.5 top-3.5 text-gray-500" size={17} />
              <input
                type="text"
                placeholder="Paste code or URL (e.g., jm-xxxx-xxxx)"
                value={inputCode}
                onChange={(e) => setInputCode(e.target.value)}
                className="w-full pl-10 pr-4 py-3 bg-background border border-border rounded-xl text-sm text-white placeholder-gray-500 focus:outline-none focus:border-primary transition-colors font-mono"
              />
            </div>

            <button
              type="submit"
              disabled={!inputCode.trim()}
              className="w-full py-3 bg-surface hover:bg-surface/80 border border-border text-white font-medium text-sm rounded-xl flex items-center justify-center gap-2 transition-all disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
            >
              Join Meeting
            </button>
          </form>
        </div>
      </div>

      {/* Section 3: Scheduled Calendar Meetings */}
      <div className="space-y-4 pt-4">
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-bold text-white flex items-center gap-2">
            <Calendar size={20} className="text-primary" /> Scheduled Meetings from Calendar
          </h3>
          <span className="text-xs text-gray-500 font-medium">
            {scheduledEvents.length} scheduled event{scheduledEvents.length === 1 ? '' : 's'}
          </span>
        </div>

        {loadingEvents ? (
          <div className="h-32 bg-surface/50 border border-border rounded-2xl flex items-center justify-center text-primary">
            <Loader2 className="animate-spin" size={24} />
          </div>
        ) : scheduledEvents.length === 0 ? (
          <div className="bg-surface/40 border border-border rounded-2xl p-8 text-center">
            <p className="text-sm text-gray-400">No scheduled meetings found in the calendar.</p>
            <p className="text-xs text-gray-500 mt-1">
              You can start an instant meeting above or schedule one via the Workspace Calendar.
            </p>
          </div>
        ) : (
          <div className="bg-surface border border-border rounded-2xl overflow-hidden divide-y divide-border shadow-lg">
            {scheduledEvents.map((event) => {
              const eventRoomCode = `jm-event-${event._id.slice(-6)}`;

              return (
                <div
                  key={event._id}
                  className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-white/[0.02] transition-colors"
                >
                  <div className="space-y-1">
                    <h4 className="font-semibold text-white text-sm">{event.title}</h4>
                    <div className="flex flex-wrap items-center gap-3 text-xs text-gray-400">
                      <span className="flex items-center gap-1">
                        <Clock size={13} className="text-primary" />
                        {event.date ? new Date(event.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : 'Today'}{' '}
                        at {event.time || 'TBD'}
                      </span>
                      <span>•</span>
                      <span className="flex items-center gap-1">
                        <Users size={13} />
                        {event.attendees?.length || 0} attendee{(event.attendees?.length || 0) === 1 ? '' : 's'}
                      </span>
                      {event.guestDetails?.length > 0 && (
                        <>
                          <span>•</span>
                          <span>{event.guestDetails.length} guest(s)</span>
                        </>
                      )}
                    </div>
                    {event.description && (
                      <p className="text-xs text-gray-500 line-clamp-1">{event.description}</p>
                    )}
                  </div>

                  <div className="flex items-center gap-2 self-start sm:self-center shrink-0">
                    <button
                      type="button"
                      onClick={() => copyToClipboard(`${window.location.origin}/video/${eventRoomCode}`, 'link')}
                      className="px-3 py-2 bg-background hover:bg-background/80 border border-border text-gray-300 hover:text-white rounded-xl text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer"
                      title="Copy meeting link"
                    >
                      <Copy size={13} /> Link
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setActiveRoom(eventRoomCode);
                        navigate(`/video/${eventRoomCode}`);
                      }}
                      className="px-4 py-2 bg-primary/20 hover:bg-primary/30 text-primary border border-primary/30 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer shadow-sm"
                    >
                      <Video size={14} /> Join Call
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

export default VideoMeetings;
