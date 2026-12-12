import { useEffect, useRef, useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Send,
  Image as ImageIcon,
  ArrowLeft,
  Check,
  CheckCheck,
  Search,
  Flag,
  Ban,
  Handshake,
  MapPin,
  Navigation,
} from 'lucide-react';
import { apiRequest, formatPaise, formatRelativeDate, mediaUrl } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { EmptyState } from '../components/EmptyState';

export function MessagesPage() {
  const { conversationId } = useParams();
  const navigate = useNavigate();
  const { user, socket, socketConnected } = useAuth();
  const queryClient = useQueryClient();

  const [reportModalOpen, setReportModalOpen] = useState(false);
  const [reportNote, setReportNote] = useState('');
  const [reportSubmitting, setReportSubmitting] = useState(false);

  const [payModalOrderNumber, setPayModalOrderNumber] = useState<string | null>(null);
  const [payOrderDetail, setPayOrderDetail] = useState<any>(null);
  const [payLoading, setPayLoading] = useState(false);
  const [payCopied, setPayCopied] = useState(false);
  const [markedPaid, setMarkedPaid] = useState(false);
  const [sendingLocation, setSendingLocation] = useState(false);

  const handleSendLocation = () => {
    if (!conversationId) return;
    if (!navigator.geolocation) {
      setActionError('Location is not supported on this device.');
      return;
    }
    setActionError('');
    setSendingLocation(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          const lat = pos.coords.latitude.toFixed(6);
          const lng = pos.coords.longitude.toFixed(6);
          const mapsUrl = `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`;
          const fd = new FormData();
          fd.append('body', `Shared Live Location (${lat}, ${lng})\n${mapsUrl}`);
          await apiRequest(`/conversations/${conversationId}/messages`, {
            method: 'POST',
            body: fd,
          });
          refetchThread();
          refetchConvs();
        } catch (err: any) {
          setActionError(err.message || 'Could not send location.');
        } finally {
          setSendingLocation(false);
        }
      },
      () => {
        setSendingLocation(false);
        setActionError('Please allow Location access to share your live location.');
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const { data: myOrders = [] } = useQuery({
    queryKey: ['chat-orders-status'],
    queryFn: () => apiRequest<any[]>('/orders?role=all'),
    staleTime: 15_000,
  });

  const paidOrderNumbers = new Set(
    myOrders
      .filter((o) => o.status === 'payment_confirmed' || o.status === 'completed')
      .map((o) => String(o.order_number || '').toUpperCase())
  );

  const loadChatOrderByNumber = async (orderNumber: string) => {
    setPayLoading(true);
    try {
      const list = await apiRequest<any[]>('/orders?role=all');
      const found = list.find((o) => String(o.order_number).toUpperCase() === orderNumber.toUpperCase());
      if (found?.id) {
        const detail = await apiRequest<any>(`/orders/${found.id}`);
        setPayOrderDetail(detail);
      } else {
        setPayOrderDetail(null);
      }
    } catch {
      setPayOrderDetail(null);
    } finally {
      setPayLoading(false);
    }
  };

  useEffect(() => {
    if (!payModalOrderNumber) return;
    loadChatOrderByNumber(payModalOrderNumber);
    const interval = setInterval(() => {
      loadChatOrderByNumber(payModalOrderNumber);
    }, 5000);
    return () => clearInterval(interval);
  }, [payModalOrderNumber]);

  const [searchQ, setSearchQ] = useState('');
  const [filter, setFilter] = useState<'all' | 'unread' | 'archived'>('all');
  const [draft, setDraft] = useState('');
  const [typingUser, setTypingUser] = useState<string | null>(null);
  const [counterOfferId, setCounterOfferId] = useState<string | null>(null);
  const [counterPrice, setCounterPrice] = useState('');
  const [actionError, setActionError] = useState('');
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const typingTimeout = useRef<number | null>(null);

  const { data: conversations = [], refetch: refetchConvs } = useQuery({
    queryKey: ['conversations', filter, searchQ],
    queryFn: () =>
      apiRequest<any[]>(`/conversations?filter=${filter}&q=${encodeURIComponent(searchQ)}`),
  });

  const { data: thread, refetch: refetchThread } = useQuery({
    queryKey: ['conversation-messages', conversationId],
    queryFn: () => apiRequest<any>(`/conversations/${conversationId}/messages`),
    enabled: Boolean(conversationId),
  });

  // Join Socket.IO conversation room and listen to real-time events
  useEffect(() => {
    if (!socket || !conversationId) return;
    socket.emit('conversation:join', conversationId);
    socket.emit('message:read', { conversationId });

    const onNewMessage = (msg: any) => {
      if (msg.conversation_id === conversationId) {
        queryClient.setQueryData(['conversation-messages', conversationId], (old: any) => {
          if (!old) return old;
          if (old.messages.some((m: any) => m.id === msg.id)) return old;
          return { ...old, messages: [...old.messages, msg] };
        });
        if (msg.sender_id !== user?.id) {
          socket.emit('message:read', { conversationId });
        }
      }
      refetchConvs();
    };

    const onTypingStart = (p: { conversationId: string; name: string }) => {
      if (p.conversationId === conversationId) setTypingUser(p.name);
    };
    const onTypingStop = (p: { conversationId: string }) => {
      if (p.conversationId === conversationId) setTypingUser(null);
    };
    const onOfferUpdate = () => {
      refetchThread();
      refetchConvs();
    };
    const onRead = (p: { conversationId: string }) => {
      if (p.conversationId === conversationId) refetchThread();
    };

    socket.on('message:new', onNewMessage);
    socket.on('typing:start', onTypingStart);
    socket.on('typing:stop', onTypingStop);
    socket.on('offer:new', onOfferUpdate);
    socket.on('offer:countered', onOfferUpdate);
    socket.on('offer:accepted', onOfferUpdate);
    socket.on('offer:rejected', onOfferUpdate);
    socket.on('message:read', onRead);

    return () => {
      socket.emit('conversation:leave', conversationId);
      socket.off('message:new', onNewMessage);
      socket.off('typing:start', onTypingStart);
      socket.off('typing:stop', onTypingStop);
      socket.off('offer:new', onOfferUpdate);
      socket.off('offer:countered', onOfferUpdate);
      socket.off('offer:accepted', onOfferUpdate);
      socket.off('offer:rejected', onOfferUpdate);
      socket.off('message:read', onRead);
    };
  }, [socket, conversationId, user?.id]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [thread?.messages?.length]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    const text = draft.trim();
    if (!text || !conversationId) return;
    setDraft('');
    setActionError('');

    const clientMsgId = crypto.randomUUID();
    if (socket && socketConnected) {
      socket.emit('typing:stop', { conversationId });
      socket.emit('message:send', { conversationId, body: text, clientMsgId }, (res: any) => {
        if (!res?.ok) setActionError(res?.error || 'Failed to send');
      });
    } else {
      // REST fallback when WebSocket is temporarily offline
      try {
        await apiRequest(`/conversations/${conversationId}/messages`, {
          method: 'POST',
          body: JSON.stringify({ body: text, client_msg_id: clientMsgId }),
        });
        refetchThread();
        refetchConvs();
      } catch (err: any) {
        setActionError(err.message);
      }
    }
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !conversationId) return;
    const fd = new FormData();
    fd.append('image', file);
    try {
      await apiRequest(`/conversations/${conversationId}/messages`, { method: 'POST', body: fd });
      refetchThread();
      refetchConvs();
    } catch (err: any) {
      setActionError(err.message);
    } finally {
      e.target.value = '';
    }
  };

  const handleTyping = (val: string) => {
    setDraft(val);
    if (!socket || !conversationId) return;
    socket.emit('typing:start', { conversationId });
    if (typingTimeout.current) window.clearTimeout(typingTimeout.current);
    typingTimeout.current = window.setTimeout(() => {
      socket.emit('typing:stop', { conversationId });
    }, 1500);
  };

  const handleOfferAction = async (offerId: string, action: 'accept' | 'reject' | 'withdraw') => {
    setActionError('');
    try {
      await apiRequest(`/offers/${offerId}/${action}`, { method: 'POST' });
      refetchThread();
      if (action === 'accept') navigate('/my-orders');
    } catch (err: any) {
      setActionError(err.message);
    }
  };

  const handleCounterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!counterOfferId) return;
    setActionError('');
    try {
      await apiRequest(`/offers/${counterOfferId}/counter`, {
        method: 'POST',
        body: JSON.stringify({ offered_price_rupees: Number(counterPrice) }),
      });
      setCounterOfferId(null);
      setCounterPrice('');
      refetchThread();
    } catch (err: any) {
      setActionError(err.message);
    }
  };

  const handleBlock = async () => {
    if (!conversationId || !window.confirm('Block this user in this conversation?')) return;
    await apiRequest(`/conversations/${conversationId}/block`, { method: 'POST', body: JSON.stringify({ blocked: true }) });
    refetchConvs();
  };

  const handleReport = () => {
    if (!conversationId) return;
    setReportNote('');
    setReportModalOpen(true);
  };

  const handleSubmitReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!conversationId) return;
    setReportSubmitting(true);
    try {
      const recentMsgs = (thread?.messages || [])
        .slice(-6)
        .map((m: any) => `${m.sender_id === user?.id ? 'Me' : activeConv?.other_user_name || 'Other'}: ${m.body || '[Image]'}`)
        .join('\n');

      const summary = [
        `Tharoo Help / Report`,
        `Chat with: ${activeConv?.other_user_name || 'User'}`,
        activeConv?.listing_title ? `Item: ${activeConv.listing_title}` : '',
        `Conversation ID: ${conversationId}`,
        reportNote.trim() ? `Note: ${reportNote.trim()}` : '',
        recentMsgs ? `\n--- Chat Snapshot (Locked) ---\n${recentMsgs}` : '',
      ]
        .filter(Boolean)
        .join('\n');

      await apiRequest(`/conversations/${conversationId}/report`, {
        method: 'POST',
        body: JSON.stringify({ reason: summary.slice(0, 500) }),
      }).catch(() => {});

      const waUrl = `https://wa.me/917034624263?text=${encodeURIComponent(summary)}`;
      window.open(waUrl, '_blank', 'noopener,noreferrer');
      setReportModalOpen(false);
      setReportNote('');
    } finally {
      setReportSubmitting(false);
    }
  };

  const activeConv = thread?.conversation;
  const activeOffers = (thread?.offers || []).filter((o: any) => o.status === 'pending' || o.status === 'countered');

  return (
    <div className={conversationId ? 'max-w-7xl mx-auto h-[100dvh] lg:h-[calc(100vh-2rem)] p-0 lg:px-4 lg:py-4' : 'max-w-7xl mx-auto px-4 py-6'}>
      <div
        className={`bg-white border-[#E3E8E5] overflow-hidden grid grid-cols-1 lg:grid-cols-12 ${
          conversationId
            ? 'h-full border-0 lg:border lg:rounded-2xl'
            : 'rounded-2xl border min-h-[75vh]'
        }`}
      >
        {/* Left Sidebar: Conversations */}
        <aside
          className={`${conversationId ? 'hidden lg:flex' : 'flex'} lg:col-span-4 border-r border-[#E3E8E5] flex-col`}
        >
          <div className="p-4 border-b border-[#EEF2F0] space-y-3">
            <div className="flex items-center justify-between">
              <h1 className="font-bold text-lg">Messages</h1>
            </div>
            <div className="relative">
              <Search className="w-4 h-4 text-[#7A8780] absolute left-3 top-2.5" />
              <input
                type="text"
                value={searchQ}
                onChange={(e) => setSearchQ(e.target.value)}
                placeholder="Search conversations..."
                className="w-full pl-9 pr-3 py-2 rounded-xl border border-[#DCE3DF] text-xs"
              />
            </div>
            <div className="flex gap-1.5 text-xs">
              {(['all', 'unread', 'archived'] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setFilter(tab)}
                  className={`px-3 py-1 rounded-lg capitalize font-medium ${
                    filter === tab ? 'bg-[#1B4332] text-white' : 'bg-[#F2F5F3] text-[#3C4942]'
                  }`}
                >
                  {tab}
                </button>
              ))}
            </div>
          </div>

          <div className="flex-1 overflow-y-auto divide-y divide-[#F0F3F1]">
            {conversations.length === 0 ? (
              <div className="p-8 text-center text-xs text-[#5A6660]">No conversations yet.</div>
            ) : (
              conversations.map((c: any) => (
                <Link
                  key={c.id}
                  to={`/messages/${c.id}`}
                  className={`flex items-start gap-3 p-3.5 hover:bg-[#F7F8F5] transition ${
                    c.id === conversationId ? 'bg-[#F2F7F4]' : ''
                  }`}
                >
                  <div className="relative shrink-0">
                    <div className="w-10 h-10 rounded-full bg-[#1B4332] text-white font-bold text-sm flex items-center justify-center">
                      {c.other_user_name?.charAt(0).toUpperCase()}
                    </div>
                    {c.other_user_online && (
                      <span className="absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full bg-emerald-500 ring-2 ring-white" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-sm truncate">{c.other_user_name}</span>
                      <span className="text-[10px] text-[#7A8780] shrink-0">
                        {formatRelativeDate(c.last_message_at || c.created_at)}
                      </span>
                    </div>
                    {c.listing_title && (
                      <p className="text-xs text-[#2D6A4F] font-medium truncate">{c.listing_title}</p>
                    )}
                    <p className="text-xs text-[#5A6660] truncate mt-0.5">{c.last_message_preview || 'Started conversation'}</p>
                  </div>
                  {c.unread_count > 0 && (
                    <span className="px-2 py-0.5 rounded-full bg-[#1B4332] text-white text-[10px] font-bold">
                      {c.unread_count}
                    </span>
                  )}
                </Link>
              ))
            )}
          </div>
        </aside>

        {/* Main Chat Window */}
        <section className={`${conversationId ? 'flex' : 'hidden lg:flex'} lg:col-span-8 flex-col h-full min-h-0 overflow-hidden`}>
          {!conversationId || !activeConv ? (
            <div className="flex-1 flex items-center justify-center p-8">
              <EmptyState
                title="Select a conversation"
                description="Choose a chat from the sidebar or click Contact Seller on any listing to start negotiating in real time."
              />
            </div>
          ) : (
            <>
              {/* Chat Header */}
              <div className="p-4 border-b border-[#EEF2F0] flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <button
                    type="button"
                    onClick={() => navigate('/messages')}
                    className="lg:hidden p-1.5 rounded-lg border border-[#DCE3DF]"
                  >
                    <ArrowLeft className="w-4 h-4" />
                  </button>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <h2 className="font-semibold text-sm truncate">{activeConv.other_user_name}</h2>
                    </div>
                    {activeConv.listing_title && (
                      <Link to={`/listing/${activeConv.listing_id}`} className="text-xs text-[#1B4332] hover:underline truncate block">
                        {activeConv.listing_title} •{' '}
                        {activeConv.listing_pricing_type === 'free' ? 'Free' : formatPaise(activeConv.listing_price_paise)}
                      </Link>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  <button type="button" onClick={handleReport} title="Report conversation" className="p-2 rounded-lg hover:bg-[#F7F8F5] text-[#5A6660]">
                    <Flag className="w-4 h-4" />
                  </button>
                  <button type="button" onClick={handleBlock} title="Block user" className="p-2 rounded-lg hover:bg-red-50 text-red-600">
                    <Ban className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Active Offer Banner inside chat */}
              {activeOffers.length > 0 && (
                <div className="bg-[#F2F7F4] border-b border-[#DCE5DF] p-3.5 space-y-2">
                  {activeOffers.map((offer: any) => {
                    const isMine = offer.proposer_id === user?.id;
                    return (
                      <div key={offer.id} className="bg-white rounded-xl border border-[#DCE5DF] p-3 flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-center gap-2.5">
                          <Handshake className="w-5 h-5 text-[#1B4332]" />
                          <div className="text-xs">
                            <p className="font-semibold text-[#1C2420]">
                              {offer.status === 'countered' ? 'Counteroffer' : 'Active Offer'}: {formatPaise(offer.offered_price_paise)}
                              <span className="font-normal text-[#5A6660]"> ({offer.quantity} {offer.measurement_unit})</span>
                            </p>
                            <p className="text-[#5A6660]">{isMine ? 'Waiting for response' : 'Awaiting your decision'}</p>
                          </div>
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {!isMine ? (
                            <>
                              <button
                                type="button"
                                onClick={() => handleOfferAction(offer.id, 'accept')}
                                className="px-3 py-1.5 rounded-lg bg-[#1B4332] text-white text-xs font-semibold"
                              >
                                Accept
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setCounterOfferId(offer.id);
                                  setCounterPrice(String(Math.round(offer.offered_price_paise / 100)));
                                }}
                                className="px-3 py-1.5 rounded-lg bg-[#E6F0EB] text-[#1B4332] text-xs font-semibold"
                              >
                                Counter
                              </button>
                              <button
                                type="button"
                                onClick={() => handleOfferAction(offer.id, 'reject')}
                                className="px-3 py-1.5 rounded-lg border border-red-200 text-red-600 text-xs font-semibold"
                              >
                                Reject
                              </button>
                            </>
                          ) : (
                            <button
                              type="button"
                              onClick={() => handleOfferAction(offer.id, 'withdraw')}
                              className="px-3 py-1.5 rounded-lg border border-[#DCE3DF] text-xs font-medium"
                            >
                              Withdraw
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                  {counterOfferId && (
                    <form onSubmit={handleCounterSubmit} className="flex gap-2 items-center pt-1">
                      <input
                        type="number"
                        required
                        min={1}
                        value={counterPrice}
                        onChange={(e) => setCounterPrice(e.target.value)}
                        placeholder="Counter price (₹)"
                        className="px-3 py-1.5 rounded-lg border border-[#DCE3DF] bg-white text-xs w-40"
                      />
                      <button type="submit" className="px-3 py-1.5 rounded-lg bg-[#1B4332] text-white text-xs font-semibold">
                        Send Counteroffer
                      </button>
                      <button type="button" onClick={() => setCounterOfferId(null)} className="text-xs text-[#5A6660]">
                        Cancel
                      </button>
                    </form>
                  )}
                </div>
              )}

              {/* Messages Feed */}
              <div className="flex-1 min-h-0 overflow-y-auto p-4 space-y-3 bg-[#FAFBFA]">
                {(thread?.messages || []).map((msg: any) => {
                  const mine = msg.sender_id === user?.id;
                  const isCard = msg.message_type === 'offer' || msg.message_type === 'order';
                  return (
                    <div key={msg.id} className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
                      <div
                        className={`max-w-[80%] sm:max-w-[70%] rounded-2xl px-3.5 py-2.5 text-sm ${
                          isCard
                            ? 'bg-[#E6F0EB] text-[#1B4332] border border-[#1B4332]/20'
                            : mine
                              ? 'bg-[#1B4332] text-white'
                              : 'bg-white border border-[#E3E8E5] text-[#1C2420]'
                        }`}
                      >
                        {msg.attachments?.length > 0 && (
                          <div className="mb-2 space-y-1.5">
                            {msg.attachments.map((att: any) => (
                              <img
                                key={att.id}
                                src={mediaUrl(att.url)}
                                alt="Shared attachment"
                                className="rounded-lg max-h-60 object-cover"
                              />
                            ))}
                          </div>
                        )}
                        {(() => {
                          const mapMatch = String(msg.body || '').match(/https:\/\/www\.google\.com\/maps\/dir\/\?api=1&destination=[^\s]+/i);
                          if (mapMatch) {
                            const mapsUrl = mapMatch[0];
                            return (
                              <div className="space-y-2">
                                <div className="flex items-center gap-2 font-semibold text-sm">
                                  <MapPin className="w-4 h-4 shrink-0" />
                                  <span>Live Location Shared</span>
                                </div>
                                <a
                                  href={mapsUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold transition ${
                                    mine && !isCard
                                      ? 'bg-white text-[#1B4332] hover:bg-emerald-50'
                                      : 'bg-[#1B4332] text-white hover:bg-[#163829]'
                                  }`}
                                >
                                  <Navigation className="w-3.5 h-3.5 shrink-0" />
                                  Open Google Maps Directions
                                </a>
                              </div>
                            );
                          }
                          return <p className="whitespace-pre-wrap break-words">{msg.body}</p>;
                        })()}
                        {isCard && /offer accepted|order\s+[A-Z0-9-]+\s+created/i.test(String(msg.body || '')) && (() => {
                          const match = String(msg.body || '').match(/(?:SDH|TH)[A-Z0-9-]+/i);
                          const orderNum = match ? match[0] : '';
                          const isPaidInChat = Boolean(
                            orderNum &&
                              (paidOrderNumbers.has(orderNum.toUpperCase()) ||
                                (thread?.messages || []).some((m: any) =>
                                  String(m.body || '').toLowerCase().includes(`payment received & confirmed for order ${orderNum.toLowerCase()}`)
                                ))
                          );
                          return (
                            <div className="mt-2.5 pt-2 border-t border-[#1B4332]/15 flex flex-wrap gap-2">
                              {isPaidInChat ? (
                                <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600 text-white text-xs font-semibold">
                                  Payment Completed ✓
                                </span>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setMarkedPaid(false);
                                    setPayOrderDetail(null);
                                    setPayModalOrderNumber(orderNum || 'ORDER');
                                  }}
                                  className="inline-flex items-center justify-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#1B4332] text-white text-xs font-semibold hover:bg-[#163829] transition"
                                >
                                  Show UPI QR &amp; Pay
                                </button>
                              )}
                            </div>
                          );
                        })()}
                        <div className={`mt-1 flex items-center justify-end gap-1 text-[10px] ${mine && !isCard ? 'text-emerald-100/80' : 'text-[#7A8780]'}`}>
                          <span>{new Date(msg.created_at).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}</span>
                          {mine && (
                            msg.status === 'read' ? (
                              <CheckCheck className="w-3.5 h-3.5 text-emerald-300" />
                            ) : msg.status === 'delivered' ? (
                              <CheckCheck className="w-3.5 h-3.5" />
                            ) : (
                              <Check className="w-3.5 h-3.5" />
                            )
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
                {typingUser && <p className="text-xs text-[#5A6660] italic">{typingUser} is typing...</p>}
                <div ref={messagesEndRef} />
              </div>

              {actionError && <div className="px-4 py-2 bg-red-50 text-xs text-red-700">{actionError}</div>}

              {/* Composer (Mobile-safe, elder-friendly with SVG icons) */}
              <form onSubmit={handleSend} className="p-2.5 sm:p-3 border-t border-[#EEF2F0] bg-white flex items-center gap-1.5 sm:gap-2">
                <label
                  title="Send Photo"
                  className="p-2.5 rounded-xl border border-[#DCE3DF] text-[#3C4942] hover:bg-[#F7F8F5] cursor-pointer shrink-0 flex items-center justify-center"
                >
                  <ImageIcon className="w-4 h-4" />
                  <input type="file" accept="image/*" onChange={handleImageUpload} className="hidden" />
                </label>
                <button
                  type="button"
                  title="Send Live Location"
                  disabled={sendingLocation}
                  onClick={handleSendLocation}
                  className="p-2.5 rounded-xl border border-[#DCE3DF] text-[#1B4332] hover:bg-[#F2F7F4] disabled:opacity-50 shrink-0 flex items-center justify-center"
                >
                  <MapPin className={`w-4 h-4 ${sendingLocation ? 'animate-pulse' : ''}`} />
                </button>
                <input
                  type="text"
                  value={draft}
                  onChange={(e) => handleTyping(e.target.value)}
                  placeholder="Write a message..."
                  className="min-w-0 flex-1 px-3 py-2.5 rounded-xl border border-[#DCE3DF] text-sm focus:outline-none focus:border-[#1B4332]"
                />
                <button
                  type="submit"
                  className="px-3.5 sm:px-4 py-2.5 rounded-xl bg-[#1B4332] text-white text-sm font-semibold hover:bg-[#163829] inline-flex items-center gap-1.5 shrink-0"
                >
                  <Send className="w-4 h-4" />
                  <span className="hidden sm:inline">Send</span>
                </button>
              </form>
            </>
          )}
        </section>
      </div>

      {/* Inline Chat UPI QR Payment Modal */}
      {payModalOrderNumber && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-[2px] p-0 sm:p-4">
          <div className="w-full sm:max-w-md bg-white rounded-t-3xl sm:rounded-3xl p-6 space-y-4 shadow-2xl border border-[#E3E8E5]">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="text-base font-bold text-[#1C2420]">UPI QR Payment</h2>
                <p className="text-xs font-mono text-[#5A6660]">{payModalOrderNumber}</p>
              </div>
              <button
                type="button"
                onClick={() => setPayModalOrderNumber(null)}
                className="text-xs text-[#5A6660] hover:text-[#1C2420]"
              >
                Close
              </button>
            </div>

            {payLoading && !payOrderDetail ? (
              <p className="text-xs text-[#5A6660] py-6 text-center">Loading payment QR...</p>
            ) : !payOrderDetail ? (
              <p className="text-xs text-red-600 py-4 text-center">Could not load order details. Please check My Purchases.</p>
            ) : payOrderDetail.status === 'payment_confirmed' || payOrderDetail.status === 'completed' ? (
              <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-center space-y-1.5">
                <p className="text-sm font-bold text-emerald-900">Payment Done — Confirmed ✓</p>
                <p className="text-xs text-emerald-800">
                  Payment received! Seller payout will be credited to your bank/UPI account within 3 hours (max 24 hours).
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="bg-[#F2F7F4] rounded-2xl p-4 flex flex-col items-center gap-3 text-center">
                  <p className="text-lg font-extrabold text-[#1B4332]">
                    {formatPaise(payOrderDetail.total_payable_paise)}
                  </p>
                  {payOrderDetail.payment_config?.upi_id ? (
                    <>
                      <img
                        src={
                          payOrderDetail.payment_config.payment_qr_url
                            ? mediaUrl(payOrderDetail.payment_config.payment_qr_url)
                            : `https://api.qrserver.com/v1/create-qr-code/?size=220x220&data=${encodeURIComponent(
                                `upi://pay?pa=${payOrderDetail.payment_config.upi_id}&pn=${
                                  payOrderDetail.payment_config.upi_display_name || 'THAROO'
                                }&am=${(payOrderDetail.total_payable_paise / 100).toFixed(2)}&cu=INR&tn=${payOrderDetail.order_number}`
                              )}`
                        }
                        alt="UPI QR Code"
                        className="w-44 h-44 object-contain bg-white p-2 rounded-xl border border-[#DCE3DF]"
                      />
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-bold text-[#1B4332]">
                          {payOrderDetail.payment_config.upi_id}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            navigator.clipboard.writeText(payOrderDetail.payment_config.upi_id);
                            setPayCopied(true);
                            setTimeout(() => setPayCopied(false), 2000);
                          }}
                          className="px-2.5 py-1 rounded-lg bg-white border border-[#DCE3DF] text-[11px] font-semibold"
                        >
                          {payCopied ? 'Copied' : 'Copy'}
                        </button>
                      </div>
                    </>
                  ) : (
                    <p className="text-xs text-amber-800">UPI ID is being configured by Tharoo Support.</p>
                  )}
                </div>

                {markedPaid && (
                  <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900 space-y-1.5">
                    <p className="font-semibold">Payment marked! Checking automatically...</p>
                    <p>
                      Please check status again after <strong>3 minutes</strong>. If still not confirmed, message{' '}
                      <strong>Tharoo Support</strong> on WhatsApp:
                    </p>
                    <a
                      href={`https://wa.me/917034624263?text=${encodeURIComponent(
                        `Hi Tharoo Support, I completed UPI payment for Order ${payOrderDetail.order_number} (${formatPaise(
                          payOrderDetail.total_payable_paise
                        )}). Please check.`
                      )}`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-block font-semibold underline text-[#1B4332]"
                    >
                      Contact Tharoo Support (+91 7034624263) →
                    </a>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => loadChatOrderByNumber(payModalOrderNumber)}
                    className="py-2.5 rounded-xl border border-[#DCE3DF] bg-white text-xs font-semibold text-[#1B4332] hover:bg-[#F2F7F4]"
                  >
                    Check Status
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      setMarkedPaid(true);
                      if (payOrderDetail?.id) {
                        apiRequest(`/orders/${payOrderDetail.id}/mark-paid-notice`, { method: 'POST' }).catch(() => {});
                      }
                      if (conversationId && payOrderDetail?.order_number) {
                        const fd = new FormData();
                        fd.append(
                          'body',
                          `Payment marked for ${payOrderDetail.order_number} (${formatPaise(
                            payOrderDetail.total_payable_paise
                          )}). Checking automatically — please check status after 3 minutes. Support: +91 7034624263`
                        );
                        await apiRequest(`/conversations/${conversationId}/messages`, {
                          method: 'POST',
                          body: fd,
                        }).catch(() => {});
                        refetchThread();
                      }
                    }}
                    className="py-2.5 rounded-xl bg-[#1B4332] text-white text-xs font-semibold hover:bg-[#163829]"
                  >
                    I Paid
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Report / Help Modal (Locked Chat Snapshot -> WhatsApp 7034624263) */}
      {reportModalOpen && activeConv && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-[2px] p-0 sm:p-4">
          <form
            onSubmit={handleSubmitReport}
            className="w-full sm:max-w-md bg-white rounded-t-3xl sm:rounded-3xl p-6 space-y-4 shadow-2xl border border-[#E3E8E5]"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="text-base font-bold text-[#1C2420]">Report / Help Support</h2>
                <p className="text-xs text-[#5A6660] mt-0.5">
                  This report will be sent directly to Tharoo Support on WhatsApp (+91 7034624263).
                </p>
              </div>
              <button
                type="button"
                onClick={() => setReportModalOpen(false)}
                className="text-xs text-[#5A6660] hover:text-[#1C2420]"
              >
                Close
              </button>
            </div>

            {/* Locked Chat Snapshot (cannot be removed) */}
            <div className="rounded-xl bg-[#F2F7F4] border border-[#DCE5DF] p-3 space-y-1.5">
              <div className="flex items-center justify-between text-[11px] font-semibold text-[#1B4332]">
                <span>Attached Chat Snapshot (Locked)</span>
                <span className="px-2 py-0.5 rounded-full bg-white border border-[#DCE5DF] text-[10px]">Required</span>
              </div>
              <p className="text-xs text-[#3C4942]">
                <strong>{activeConv.other_user_name}</strong>
                {activeConv.listing_title ? ` · ${activeConv.listing_title}` : ''}
              </p>
              <div className="max-h-28 overflow-y-auto space-y-1 text-[11px] text-[#5A6660] bg-white rounded-lg p-2 border border-[#E3E8E5]">
                {(thread?.messages || []).slice(-5).map((m: any) => (
                  <p key={m.id} className="truncate">
                    <strong>{m.sender_id === user?.id ? 'Me' : activeConv.other_user_name}:</strong> {m.body || '[Image]'}
                  </p>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#1C2420] mb-1">Add a Note (optional)</label>
              <textarea
                rows={3}
                value={reportNote}
                onChange={(e) => setReportNote(e.target.value)}
                placeholder="Describe your issue (e.g. payment issue, seller not responding)..."
                className="w-full px-3 py-2 rounded-xl border border-[#DCE3DF] text-sm"
              />
            </div>

            <button
              type="submit"
              disabled={reportSubmitting}
              className="w-full py-2.5 rounded-xl bg-[#1B4332] text-white text-sm font-semibold hover:bg-[#163829] disabled:opacity-50"
            >
              {reportSubmitting ? 'Sending...' : 'Send Report on WhatsApp'}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
