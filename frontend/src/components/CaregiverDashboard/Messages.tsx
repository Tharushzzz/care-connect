import React, { useState, useRef, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Search,
  Phone,
  Video,
  MoreVertical,
  Paperclip,
  Image as ImageIcon,
  Send,
  ArrowLeft,
  Loader2,
  MessageSquare
} from 'lucide-react';

interface Message {
  id: string;
  sender: 'me' | 'them';
  text: string;
  time: string;
}

interface Conversation {
  id: string;
  familyUserId: string;
  name: string;
  category: string;
  online: boolean;
  avatar: string;
  lastMessage: string;
  lastTime: string;
  unreadCount?: number;
  messages: Message[];
}

const authHeaders = (json = false): HeadersInit => {
  const token = localStorage.getItem('careconnect_token');
  return {
    ...(json ? { 'Content-Type': 'application/json' } : {}),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
};

export const CaregiverMessages: React.FC = () => {
  const [searchParams] = useSearchParams();
  const familyQuery = searchParams.get('family') || '';
  const [searchQuery, setSearchQuery] = useState('');
  const [activeChatId, setActiveChatId] = useState('');
  const [inputText, setInputText] = useState('');
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [loading, setLoading] = useState(true);
  const [showChatOnMobile, setShowChatOnMobile] = useState(false);
  const chatBottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let cancelled = false;

    const fetchThreads = async (initial: boolean) => {
      try {
        if (initial) setLoading(true);
        const query = familyQuery ? `?familyUserId=${encodeURIComponent(familyQuery)}` : '';
        const res = await fetch(`/api/messages${query}`, { headers: authHeaders() });
        if (!res.ok || cancelled) return;
        const data = await res.json();
        const mapped: Conversation[] = (data || []).map((t: any) => ({
          id: t._id || t.id,
          familyUserId: String(t.familyUserId || ''),
          name: t.name || 'Family',
          category: t.role || 'Family',
          online: !!t.online,
          avatar: t.avatar,
          lastMessage: t.lastMessage || 'No messages yet',
          lastTime: t.time || '',
          unreadCount: t.unreadCount || 0,
          messages: (t.messages || []).map((m: any) => ({
            id: m._id || m.id || String(Math.random()),
            sender: m.sender === 'me' ? 'me' : 'them',
            text: m.text,
            time: m.time,
          })),
        }));
        setConversations(mapped);
        setActiveChatId((prev) => {
          if (prev && mapped.some((c) => c.id === prev)) return prev;
          const match = familyQuery
            ? mapped.find((c) => c.familyUserId === String(familyQuery))
            : undefined;
          return match?.id || mapped[0]?.id || '';
        });
        if (familyQuery && mapped.some((c) => c.familyUserId === String(familyQuery))) {
          setShowChatOnMobile(true);
        }
      } catch (err) {
        console.error('Failed to load caregiver messages:', err);
      } finally {
        if (initial && !cancelled) setLoading(false);
      }
    };

    fetchThreads(true);
    const timer = window.setInterval(() => fetchThreads(false), 4000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [familyQuery]);

  const activeConversation = conversations.find((c) => c.id === activeChatId) || null;

  useEffect(() => {
    chatBottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [activeConversation?.messages, activeChatId]);

  useEffect(() => {
    if (!activeConversation?.id || !activeConversation.unreadCount) return;
    setConversations((prev) =>
      prev.map((item) => (item.id === activeConversation.id ? { ...item, unreadCount: 0 } : item))
    );
    fetch(`/api/messages/${activeConversation.id}/read`, {
      method: 'PATCH',
      headers: authHeaders(),
    }).catch(console.error);
  }, [activeConversation?.id, activeConversation?.unreadCount]);

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputText.trim() || !activeConversation) return;

    const text = inputText.trim();
    const time = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const targetId = activeConversation.id;

    const newMessage: Message = {
      id: Date.now().toString(),
      sender: 'me',
      text,
      time,
    };

    setConversations((prev) =>
      prev.map((c) => {
        if (c.id === targetId) {
          return {
            ...c,
            lastMessage: text,
            lastTime: time,
            unreadCount: 0,
            messages: [...c.messages, newMessage],
          };
        }
        return c;
      })
    );
    setInputText('');

    try {
      await fetch(`/api/messages/${targetId}`, {
        method: 'POST',
        headers: authHeaders(true),
        body: JSON.stringify({ text }),
      });
    } catch (err) {
      console.error('Failed to send message:', err);
    }
  };

  const filteredConversations = conversations.filter((c) =>
    c.name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto h-[calc(100vh-4.25rem)] flex flex-col">
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-2xs flex-1 flex overflow-hidden">
        <div className={`${showChatOnMobile ? 'hidden' : 'flex'} sm:flex w-full sm:w-80 lg:w-96 border-r border-slate-200/80 flex-col shrink-0 bg-white`}>
          <div className="p-4 border-b border-slate-100">
            <h2 className="text-lg font-bold text-slate-900 mb-3">Family Messages</h2>
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                placeholder="Search conversations..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs sm:text-sm focus:outline-none focus:border-teal-500 focus:bg-white transition-all"
              />
            </div>
          </div>

          <div className="flex-1 overflow-y-auto divide-y divide-slate-100">
            {loading ? (
              <div className="p-8 flex flex-col items-center text-slate-400">
                <Loader2 className="w-5 h-5 animate-spin mb-2" />
                <p className="text-xs">Loading conversations...</p>
              </div>
            ) : filteredConversations.length === 0 ? (
              <div className="p-8 text-center text-slate-400">
                <MessageSquare className="w-8 h-8 mx-auto mb-2 text-slate-300" />
                <p className="text-sm font-medium text-slate-600">No family chats yet</p>
                <p className="text-xs mt-1">Conversations appear when a family books you or sends a message.</p>
              </div>
            ) : (
              filteredConversations.map((c) => {
                const isSelected = c.id === activeChatId;
                return (
                  <div
                    key={c.id}
                    onClick={() => {
                      setActiveChatId(c.id);
                      setShowChatOnMobile(true);
                    }}
                    className={`p-4 flex items-start gap-3 cursor-pointer transition-all ${
                      isSelected
                        ? 'bg-teal-50/60 border-l-4 border-l-[#0D9488]'
                        : 'hover:bg-slate-50 border-l-4 border-l-transparent'
                    }`}
                  >
                    <div className="relative shrink-0">
                      <img
                        src={c.avatar}
                        alt={c.name}
                        className="w-11 h-11 rounded-full object-cover ring-2 ring-slate-100"
                      />
                      {c.online && (
                        <span className="absolute bottom-0 right-0 w-3 h-3 bg-emerald-500 rounded-full ring-2 ring-white" />
                      )}
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-1 mb-1">
                        <h3 className="text-sm font-bold text-slate-900 truncate">{c.name}</h3>
                        <span className="text-[11px] text-slate-400 shrink-0 font-medium">
                          {c.lastTime}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <p
                          className={`text-xs truncate ${
                            c.unreadCount ? 'font-semibold text-slate-800' : 'text-slate-500'
                          }`}
                        >
                          {c.lastMessage}
                        </p>
                        {c.unreadCount && c.unreadCount > 0 ? (
                          <span className="bg-[#0D9488] text-white text-[10px] font-bold px-1.5 py-0.2 rounded-full min-w-4.5 text-center shrink-0">
                            {c.unreadCount}
                          </span>
                        ) : null}
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        <div className={`${showChatOnMobile ? 'flex' : 'hidden'} sm:flex flex-1 flex-col bg-[#F8FAFC]`}>
          {!activeConversation ? (
            <div className="flex-1 flex flex-col items-center justify-center text-slate-400 px-6 text-center">
              <MessageSquare className="w-10 h-10 mb-3 text-slate-300" />
              <p className="text-sm font-medium text-slate-600">Select a family to start chatting</p>
            </div>
          ) : (
            <>
              <div className="h-16 px-4 sm:px-6 bg-white border-b border-slate-200/80 flex items-center justify-between shrink-0">
                <div className="flex items-center gap-3 min-w-0">
                  <button
                    type="button"
                    className="sm:hidden p-2 -ml-2 rounded-xl text-slate-500 hover:bg-slate-100"
                    onClick={() => setShowChatOnMobile(false)}
                    aria-label="Back to conversations"
                  >
                    <ArrowLeft className="w-4 h-4" />
                  </button>
                  <div className="relative">
                    <img
                      src={activeConversation.avatar}
                      alt={activeConversation.name}
                      className="w-10 h-10 rounded-full object-cover"
                    />
                    {activeConversation.online && (
                      <span className="absolute bottom-0 right-0 w-2.5 h-2.5 bg-emerald-500 rounded-full ring-2 ring-white" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-sm font-bold text-slate-900 truncate">{activeConversation.name}</h3>
                    <span className="text-xs text-slate-400">
                      {activeConversation.category}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2 text-slate-500">
                  <button
                    onClick={() => alert(`Calling ${activeConversation.name}...`)}
                    className="p-2 rounded-xl hover:bg-slate-100 hover:text-slate-800 transition-colors"
                    title="Audio call"
                  >
                    <Phone className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => alert(`Starting video call with ${activeConversation.name}...`)}
                    className="p-2 rounded-xl hover:bg-slate-100 hover:text-slate-800 transition-colors"
                    title="Video call"
                  >
                    <Video className="w-4.5 h-4.5" />
                  </button>
                  <button className="p-2 rounded-xl hover:bg-slate-100 hover:text-slate-800 transition-colors">
                    <MoreVertical className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="flex-1 overflow-y-auto p-6 space-y-4">
                {activeConversation.messages.length === 0 && (
                  <div className="flex justify-center my-2">
                    <span className="text-[11px] font-semibold text-slate-400 bg-slate-200/70 px-3 py-1 rounded-full">
                      Say hello to {activeConversation.name}
                    </span>
                  </div>
                )}

                {activeConversation.messages.map((m) => {
                  const isUser = m.sender === 'me';
                  return (
                    <div
                      key={m.id}
                      className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}
                    >
                      <div className="flex items-end gap-2 max-w-md">
                        {!isUser && (
                          <img
                            src={activeConversation.avatar}
                            alt="sender"
                            className="w-7 h-7 rounded-full object-cover shrink-0 mb-1"
                          />
                        )}
                        <div
                          className={`p-3.5 rounded-2xl text-xs sm:text-sm leading-relaxed ${
                            isUser
                              ? 'bg-[#0D9488] text-white rounded-br-xs shadow-xs'
                              : 'bg-white text-slate-800 border border-slate-200/80 rounded-bl-xs shadow-2xs'
                          }`}
                        >
                          {m.text}
                        </div>
                      </div>
                      <span className="text-[10px] text-slate-400 mt-1 px-1">{m.time}</span>
                    </div>
                  );
                })}
                <div ref={chatBottomRef} />
              </div>

              <div className="p-4 bg-white border-t border-slate-200/80">
                <form onSubmit={handleSendMessage} className="flex items-center gap-3">
                  <button
                    type="button"
                    className="p-2 text-slate-400 hover:text-slate-600 rounded-xl hover:bg-slate-50 transition-colors"
                    title="Attach file"
                  >
                    <Paperclip className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    className="p-2 text-slate-400 hover:text-slate-600 rounded-xl hover:bg-slate-50 transition-colors"
                    title="Upload image"
                  >
                    <ImageIcon className="w-4 h-4" />
                  </button>
                  <input
                    type="text"
                    placeholder="Type a message..."
                    value={inputText}
                    onChange={(e) => setInputText(e.target.value)}
                    className="flex-1 px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs sm:text-sm focus:outline-none focus:border-teal-500 focus:bg-white transition-all"
                  />
                  <button
                    type="submit"
                    disabled={!inputText.trim()}
                    className={`p-2.5 rounded-xl transition-all ${
                      inputText.trim()
                        ? 'bg-[#0D9488] hover:bg-[#0b7970] text-white shadow-xs cursor-pointer'
                        : 'bg-slate-100 text-slate-300 cursor-not-allowed'
                    }`}
                  >
                    <Send className="w-4 h-4" />
                  </button>
                </form>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

export default CaregiverMessages;
