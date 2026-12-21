import { MessageCircleHeart, Send, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

interface Message {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  isError?: boolean;
}

interface ChatbotWidgetProps {
  enabled: boolean;
}

export function ChatbotWidget({ enabled }: ChatbotWidgetProps) {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<Message[]>([
    {
      id: 'welcome',
      role: 'assistant',
      text: 'আসসালামু আলাইকুম! আমি [SAIMA] কুইজের সহকারী। কুইজের নিয়মাবলী, বোনাস পয়েন্ট, রেজাল্ট কাউন্টডাউন বা থ্রিডি উইনার কার্ড নিয়ে যেকোনো প্রশ্ন করতে পারেন।',
    },
  ]);
  const listRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (open && listRef.current) {
      listRef.current.scrollTop = listRef.current.scrollHeight;
    }
  }, [messages, open]);

  if (!enabled) return null;

  const handleSend = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || loading) return;

    const userMsg: Message = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: trimmed,
    };
    const nextHistory = [...messages, userMsg]
      .filter((m) => !m.isError && m.id !== 'welcome')
      .slice(-8)
      .map((m) => ({ role: m.role, text: m.text }));

    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setLoading(true);

    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: trimmed,
          history: nextHistory.slice(0, -1),
        }),
      });
      const data = (await res.json()) as { reply?: string; error?: string };
      const replyText = data.reply;
      if (!res.ok || !replyText) {
        setMessages((prev) => [
          ...prev,
          {
            id: `e-${Date.now()}`,
            role: 'assistant',
            text: data.error || 'দুঃখিত, এই মুহূর্তে উত্তর দেওয়া যাচ্ছে না।',
            isError: true,
          },
        ]);
      } else {
        setMessages((prev) => [
          ...prev,
          {
            id: `a-${Date.now()}`,
            role: 'assistant',
            text: replyText,
          },
        ]);
      }
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `e-${Date.now()}`,
          role: 'assistant',
          text: 'ইন্টারনেট বা সার্ভার সংযোগে সমস্যা হয়েছে। আবার চেষ্টা করুন।',
          isError: true,
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="no-print fixed right-3 bottom-[4.5rem] z-40 sm:right-6 sm:bottom-6">
      {open && (
        <div
          className="glass-panel animate-fade-in-up mb-3 flex w-[calc(100vw-1.5rem)] max-w-sm flex-col overflow-hidden rounded-3xl"
          style={{ height: 'min(440px, calc(100dvh - 10rem))' }}
          role="dialog"
          aria-label="কুইজ সহায়ক চ্যাট"
        >
          <div className="flex items-center justify-between border-b border-[#D4A59A]/40 bg-white/75 px-4 py-3">
            <div>
              <h3 className="text-sm font-semibold text-[#3F272B]">কুইজ সহায়ক</h3>
              <p className="text-xs text-[#8C646B]">নিয়মাবলী ও তথ্য জানতে জিজ্ঞেস করুন</p>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="inline-flex h-10 w-10 items-center justify-center rounded-full text-[#6F4E53] transition hover:bg-[#F4DCE0] cursor-pointer"
              aria-label="চ্যাট বন্ধ করুন"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div ref={listRef} className="flex-1 space-y-3 overflow-y-auto px-4 py-3">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed ${
                    msg.role === 'user'
                      ? 'bg-[#C8969B] text-white'
                      : msg.isError
                        ? 'border border-[#D98B92] bg-[#FFF0F1] text-[#8A3B43]'
                        : 'border border-[#D4A59A]/40 bg-white/90 text-[#3F272B]'
                  }`}
                >
                  {msg.text}
                </div>
              </div>
            ))}
            {loading && (
              <div className="flex justify-start">
                <div className="rounded-2xl border border-[#D4A59A]/40 bg-white/85 px-3.5 py-2 text-xs text-[#8C646B]">
                  উত্তর তৈরি হচ্ছে...
                </div>
              </div>
            )}
          </div>

          <form
            onSubmit={handleSend}
            className="flex items-center gap-2 border-t border-[#D4A59A]/40 bg-white/80 p-3"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              maxLength={500}
              placeholder="আপনার প্রশ্ন লিখুন..."
              className="min-h-[44px] flex-1 rounded-xl border border-[#D4A59A]/50 bg-[#FDF6F5] px-3.5 text-sm text-[#3F272B] placeholder:text-[#A8848A] focus:border-[#C8969B] focus:bg-white focus:outline-none"
            />
            <button
              type="submit"
              disabled={loading || !input.trim()}
              className="btn-primary inline-flex h-[44px] w-[44px] shrink-0 items-center justify-center rounded-xl cursor-pointer"
              aria-label="পাঠান"
            >
              <Send className="h-4 w-4" />
            </button>
          </form>
        </div>
      )}

      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className="btn-primary ml-auto flex h-14 w-14 items-center justify-center rounded-full shadow-xl cursor-pointer"
        aria-label={open ? 'চ্যাট বন্ধ করুন' : 'সাহায্যকারী চ্যাট খুলুন'}
      >
        {open ? <X className="h-5 w-5" /> : <MessageCircleHeart className="h-6 w-6" />}
      </button>
    </div>
  );
}
