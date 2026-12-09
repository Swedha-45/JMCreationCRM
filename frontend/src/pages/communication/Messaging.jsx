import { useState, useRef, useEffect } from 'react';
import { Send, Search, MoreVertical, Phone, Video, Paperclip, CheckCheck, Loader2, MessageSquare, ArrowLeft } from 'lucide-react';
import api from '../../api/axios';
import { useAuth } from '../../context/AuthContext';
import { useSocket } from '../../context/SocketContext';

const Messaging = () => {
  const { user: currentUser } = useAuth();
  const { socket } = useSocket();
  const currentUserId = currentUser?._id || currentUser?.id;

  const [contacts, setContacts] = useState([]);
  const [activeContact, setActiveContact] = useState(null);
  const [messages, setMessages] = useState([]);
  const [loadingContacts, setLoadingContacts] = useState(true);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [inputText, setInputText] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [contactPreviews, setContactPreviews] = useState({});
  const [mobileShowChat, setMobileShowChat] = useState(false);

  const messagesEndRef = useRef(null);

  // Auto-scroll to the newest message
  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  // Format timestamp for display
  const formatTime = (isoString) => {
    if (!isoString) return '';
    const date = new Date(isoString);
    if (isNaN(date.getTime())) return '';
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };

  // 1. Fetch real users from GET /api/users
  useEffect(() => {
    const fetchUsers = async () => {
      setLoadingContacts(true);
      try {
        const res = await api.get('/users');
        const userList = res.data?.data || [];
        // Exclude current logged in user from chat contacts
        const otherUsers = userList.filter((u) => u._id !== currentUserId);
        setContacts(otherUsers);

        // Automatically select the first contact if none selected
        if (otherUsers.length > 0 && !activeContact) {
          setActiveContact(otherUsers[0]);
          fetchChatHistory(otherUsers[0]._id);
        }
      } catch (err) {
        console.error('Failed to fetch users for messaging:', err);
      } finally {
        setLoadingContacts(false);
      }
    };

    if (currentUserId) {
      fetchUsers();
    }
  }, [currentUserId]);

  // 2. Fetch chat history for selected contact from GET /api/messages/:receiverId
  const fetchChatHistory = async (receiverId) => {
    if (!receiverId) return;
    setLoadingMessages(true);
    try {
      const res = await api.get(`/messages/${receiverId}`);
      const history = res.data?.data || [];
      setMessages(history);

      // Update preview for this contact if history exists
      if (history.length > 0) {
        const last = history[history.length - 1];
        setContactPreviews((prev) => ({
          ...prev,
          [receiverId]: {
            lastMsg: last.text,
            time: formatTime(last.createdAt),
            unread: 0,
          },
        }));
      }
    } catch (err) {
      console.error('Failed to fetch messages:', err);
    } finally {
      setLoadingMessages(false);
    }
  };

  // Switch active contact
  const handleSelectContact = (contact) => {
    setActiveContact(contact);
    setMobileShowChat(true);
    // Clear unread badge for selected contact
    setContactPreviews((prev) => ({
      ...prev,
      [contact._id]: {
        ...(prev[contact._id] || {}),
        unread: 0,
      },
    }));
    fetchChatHistory(contact._id);
  };

  // 3. Listen for incoming messages from Socket.io
  useEffect(() => {
    if (!socket) return;

    const handleReceiveMessage = (incomingMsg) => {
      const senderId =
        typeof incomingMsg.sender === 'object'
          ? incomingMsg.sender?._id
          : incomingMsg.sender;
      const receiverId =
        typeof incomingMsg.receiver === 'object'
          ? incomingMsg.receiver?._id
          : incomingMsg.receiver;

      // If message belongs to current open conversation, append it
      if (
        activeContact &&
        (senderId === activeContact._id || receiverId === activeContact._id)
      ) {
        setMessages((prev) => {
          // Avoid duplicate insertion
          if (incomingMsg._id && prev.some((m) => m._id === incomingMsg._id)) {
            return prev;
          }
          return [...prev, incomingMsg];
        });
      }

      // Update last message preview in left contact list
      const partnerId = senderId === currentUserId ? receiverId : senderId;
      setContactPreviews((prev) => ({
        ...prev,
        [partnerId]: {
          lastMsg: incomingMsg.text,
          time: formatTime(incomingMsg.createdAt || new Date()),
          unread:
            (prev[partnerId]?.unread || 0) +
            (activeContact?._id === partnerId ? 0 : 1),
        },
      }));
    };

    socket.on('receiveMessage', handleReceiveMessage);

    return () => {
      socket.off('receiveMessage', handleReceiveMessage);
    };
  }, [socket, activeContact, currentUserId]);

  // 4. Send message handler
  const handleSendMessage = (e) => {
    e.preventDefault();
    if (!inputText.trim() || !activeContact || !currentUserId) return;

    const text = inputText.trim();
    const tempId = `temp-${Date.now()}`;
    const now = new Date().toISOString();

    const localMessage = {
      _id: tempId,
      sender: currentUserId,
      receiver: activeContact._id,
      text,
      createdAt: now,
    };

    // Optimistic local state append so sender sees message immediately
    setMessages((prev) => [...prev, localMessage]);

    // Update preview in contact list
    setContactPreviews((prev) => ({
      ...prev,
      [activeContact._id]: {
        lastMsg: text,
        time: formatTime(now),
        unread: 0,
      },
    }));

    // Emit to backend via Socket.io
    if (socket) {
      socket.emit('sendMessage', {
        sender: currentUserId,
        receiver: activeContact._id,
        text,
      });
    }

    setInputText('');
  };

  const filteredContacts = contacts.filter((c) =>
    c.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    c.role?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="h-[calc(100dvh-6.25rem)] lg:h-[calc(100vh-5rem)] flex bg-surface border border-border rounded-2xl overflow-hidden shadow-2xl">
      {/* LEFT PANE: Contact List (hidden on mobile when chat is active) */}
      <div
        className={`${
          mobileShowChat ? 'hidden md:flex' : 'flex'
        } w-full md:w-72 lg:w-80 border-r border-border flex-col bg-background/50 shrink-0`}
      >
        <div className="p-4 border-b border-border">
          <h2 className="text-lg font-bold text-white mb-3 flex items-center gap-2">
            <MessageSquare size={20} className="text-primary shrink-0" /> Messaging Hub
          </h2>
          <div className="relative">
            <Search className="absolute left-3 top-2.5 text-gray-500 shrink-0 pointer-events-none" size={16} />
            <input
              type="text"
              placeholder="Search contacts..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-3 py-2 bg-surface border border-border rounded-lg text-sm text-white placeholder-gray-500 focus:outline-none focus:border-primary transition-colors"
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto custom-scrollbar">
          {loadingContacts ? (
            <div className="p-8 text-center text-gray-400 text-xs flex flex-col items-center gap-2">
              <Loader2 className="w-5 h-5 animate-spin text-primary" />
              Loading contacts...
            </div>
          ) : filteredContacts.length === 0 ? (
            <div className="p-6 text-center text-gray-500 text-xs">
              No contacts found.
            </div>
          ) : (
            filteredContacts.map((contact) => {
              const isSelected = activeContact?._id === contact._id;
              const preview = contactPreviews[contact._id] || {};
              const initial = contact.name ? contact.name.charAt(0).toUpperCase() : '?';

              return (
                <div
                  key={contact._id}
                  onClick={() => handleSelectContact(contact)}
                  className={`p-4 border-b border-border/50 cursor-pointer transition-colors flex items-center gap-3 ${
                    isSelected ? 'bg-primary/10 border-l-2 border-l-primary' : 'hover:bg-white/5'
                  }`}
                >
                  <div className="relative shrink-0">
                    <div className="w-12 h-12 rounded-full bg-accent/20 flex items-center justify-center text-accent font-bold text-lg">
                      {initial}
                    </div>
                    <div className="absolute bottom-0 right-0 w-3 h-3 bg-emerald-500 border-2 border-surface rounded-full" title="Online" />
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex justify-between items-baseline mb-1">
                      <h3 className="text-sm font-semibold text-white truncate">{contact.name}</h3>
                      <span className="text-[10px] text-gray-500 shrink-0 ml-1">
                        {preview.time || ''}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-1">
                      <p className="text-xs text-gray-400 truncate">
                        {preview.lastMsg || (
                          <span className="text-gray-500 capitalize italic">{contact.role || 'Member'}</span>
                        )}
                      </p>
                      {preview.unread > 0 && !isSelected && (
                        <div className="w-5 h-5 rounded-full bg-primary flex items-center justify-center text-[10px] font-bold text-white shrink-0">
                          {preview.unread}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* RIGHT PANE: Chat Window (hidden on mobile until contact tapped) */}
      <div
        className={`${
          mobileShowChat ? 'flex' : 'hidden md:flex'
        } flex-1 flex-col bg-background min-w-0`}
      >
        {activeContact ? (
          <>
            {/* Chat Header */}
            <div className="p-3 sm:p-4 border-b border-border flex justify-between items-center bg-surface/50 backdrop-blur-sm shrink-0 gap-2">
              <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                <button
                  type="button"
                  onClick={() => setMobileShowChat(false)}
                  aria-label="Back to contacts"
                  className="md:hidden p-1.5 -ml-1 rounded-lg text-gray-300 hover:text-white hover:bg-white/10 shrink-0 cursor-pointer"
                >
                  <ArrowLeft size={18} />
                </button>
                <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-accent/20 flex items-center justify-center text-accent font-bold shrink-0">
                  {activeContact.name ? activeContact.name.charAt(0).toUpperCase() : '?'}
                </div>
                <div className="min-w-0">
                  <h2 className="text-sm font-bold text-white truncate">{activeContact.name}</h2>
                  <p className="text-xs text-primary capitalize truncate">{activeContact.role || 'Team Member'}</p>
                </div>
              </div>
              <div className="flex items-center gap-1 sm:gap-3 text-gray-400 shrink-0">
                <button type="button" title="Voice Call" className="p-2 hover:text-white hover:bg-white/5 rounded-lg transition-colors shrink-0">
                  <Phone size={18} className="shrink-0" />
                </button>
                <button type="button" title="Video Call" className="p-2 hover:text-white hover:bg-white/5 rounded-lg transition-colors shrink-0">
                  <Video size={18} className="shrink-0" />
                </button>
                <button type="button" title="More Options" className="p-2 hover:text-white hover:bg-white/5 rounded-lg transition-colors shrink-0">
                  <MoreVertical size={18} className="shrink-0" />
                </button>
              </div>
            </div>

            {/* Messages Area */}
            <div className="flex-1 overflow-y-auto p-3.5 sm:p-6 space-y-4 custom-scrollbar">
              {loadingMessages ? (
                <div className="flex flex-col items-center justify-center h-full text-gray-400 text-xs gap-2">
                  <Loader2 className="w-6 h-6 animate-spin text-primary" />
                  Loading conversation...
                </div>
              ) : messages.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-full text-gray-500 text-xs italic">
                  <MessageSquare className="w-10 h-10 mb-2 opacity-30 text-primary" />
                  No messages yet with {activeContact.name}. Send a message to start the conversation!
                </div>
              ) : (
                messages.map((msg) => {
                  const senderId =
                    typeof msg.sender === 'object' ? msg.sender?._id : msg.sender;
                  const isMe = senderId === currentUserId;

                  return (
                    <div
                      key={msg._id || `${msg.createdAt}-${Math.random()}`}
                      className={`flex ${isMe ? 'justify-end' : 'justify-start'}`}
                    >
                      <div
                        className={`max-w-[85%] sm:max-w-[70%] rounded-2xl px-3.5 sm:px-4 py-2.5 shadow-md ${
                          isMe
                            ? 'bg-primary text-white rounded-br-sm'
                            : 'bg-surface border border-border text-gray-200 rounded-bl-sm'
                        }`}
                      >
                        <p className="text-sm whitespace-pre-wrap break-words">{msg.text}</p>
                        <div
                          className={`flex items-center justify-end gap-1 mt-1 text-[10px] ${
                            isMe ? 'text-white/80' : 'text-gray-500'
                          }`}
                        >
                          <span>{formatTime(msg.createdAt)}</span>
                          {isMe && <CheckCheck size={12} className="shrink-0 inline" />}
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
              <div ref={messagesEndRef} />
            </div>

            {/* Input Area */}
            <div className="p-3 sm:p-4 bg-surface border-t border-border shrink-0">
              <form onSubmit={handleSendMessage} className="flex items-center gap-2 sm:gap-3">
                <button
                  type="button"
                  title="Attach file"
                  className="hidden sm:inline-flex text-gray-400 hover:text-white p-2 hover:bg-white/5 rounded-lg transition-colors shrink-0"
                >
                  <Paperclip size={20} className="shrink-0" />
                </button>
                <input
                  type="text"
                  value={inputText}
                  onChange={(e) => setInputText(e.target.value)}
                  placeholder={`Message ${activeContact.name}...`}
                  className="flex-1 min-w-0 bg-background border border-border rounded-xl px-3.5 sm:px-4 py-2.5 text-sm text-white placeholder-gray-500 focus:outline-none focus:border-primary transition-colors"
                />
                <button
                  type="submit"
                  disabled={!inputText.trim()}
                  className="bg-primary hover:bg-primary/90 text-white p-3 rounded-xl transition-colors disabled:opacity-50 flex items-center justify-center shrink-0"
                >
                  <Send size={18} className="shrink-0" />
                </button>
              </form>
            </div>
          </>
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center text-gray-500 text-sm">
            <MessageSquare className="w-12 h-12 mb-3 opacity-30 text-primary" />
            <p>Select a contact from the left pane to begin chatting</p>
          </div>
        )}
      </div>
    </div>
  );
};

export default Messaging;
