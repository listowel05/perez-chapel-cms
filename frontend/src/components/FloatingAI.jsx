import { useState, useEffect, useRef } from 'react';

const API_BASE = 'https://kht-backend.onrender.com';

const buildContents = (history, userText) => {
  const turns = [];
  [...history.filter((m) => m.role === 'user' || m.role === 'ai').slice(-6), { role: 'user', text: userText }].forEach((m) => {
    const role = m.role === 'ai' ? 'model' : 'user';
    const last = turns[turns.length - 1];
    if (!turns.length && role === 'model') return;
    if (last && last.role === role) last.parts[0].text += '\n\n' + m.text;
    else turns.push({ role, parts: [{ text: m.text }] });
  });
  return turns;
};

const escapeHtml = (s) =>
  String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

function FloatingAI({ pageKey, aiContext }) {
  const [isOpen, setIsOpen] = useState(false);
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState([
    { role: 'ai', text: 'Hello! I am ASK-LISTOWELAI. I am monitoring all system databases globally. How can I assist you today?' }
  ]);
  const [isLoading, setIsLoading] = useState(false);
  const messagesEndRef = useRef(null);

  const [userPermissions, setUserPermissions] = useState({ canAskAIFinance: false });

  const [globalData, setGlobalData] = useState({
    members: [],
    eagles: [],
    souls: [],
    attendance: [],
    finances: [],
    prayer: [],
    isLoadingGlobal: true
  });

  useEffect(() => {
    try {
      const session = JSON.parse(localStorage.getItem('kht_active_session')) || { role: 'Member' };
      const allPerms = JSON.parse(localStorage.getItem('kht_permissions_db_v5')) || {};
      const perms = allPerms[session.role] || { canAskAIFinance: false };
      if (session.role === 'Super Admin (IT)') perms.canAskAIFinance = true;
      setUserPermissions(perms);
    } catch (e) {
      console.error('AI Security Sync Error', e);
    }

    const fetchGlobalDatabases = async () => {
      const token = localStorage.getItem('kht_token');
      const headers = token ? { Authorization: `Bearer ${token}` } : {};

      try {
        const [memRes, eaRes, soulRes, attRes, finRes, prayRes] = await Promise.all([
          fetch(`${API_BASE}/api/v1/members`, { headers }).catch(() => null),
          fetch(`${API_BASE}/api/v1/eagles`, { headers }).catch(() => null),
          fetch(`${API_BASE}/api/v1/souls`, { headers }).catch(() => null),
          fetch(`${API_BASE}/api/v1/attendance`, { headers }).catch(() => null),
          fetch(`${API_BASE}/api/v1/finances`, { headers }).catch(() => null),
          fetch(`${API_BASE}/api/v1/prayer`, { headers }).catch(() => null),
        ]);

        const members = memRes && memRes.ok ? await memRes.json() : [];
        const eagles = eaRes && eaRes.ok ? await eaRes.json() : [];
        const souls = soulRes && soulRes.ok ? await soulRes.json() : [];
        const attendance = attRes && attRes.ok ? await attRes.json() : [];
        const finances = finRes && finRes.ok ? await finRes.json() : [];
        const prayer = prayRes && prayRes.ok ? await prayRes.json() : [];

        setGlobalData({
          members,
          eagles,
          souls,
          attendance,
          finances,
          prayer,
          isLoadingGlobal: false
        });
      } catch (err) {
        setGlobalData((prev) => ({ ...prev, isLoadingGlobal: false }));
      }
    };

    fetchGlobalDatabases();
  }, [isOpen]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isOpen]);

  const generateSystemPrompt = () => {
    const isFinanceRestricted = !userPermissions.canAskAIFinance;

    const masterContext = {
      currentPageContext: aiContext || {},
      globalDatabaseSummary: {
        totalPhysicalMembers: globalData.members.length,
        totalOnlineEagles: globalData.eagles.length,
        totalEvangelismSouls: globalData.souls.length,
        totalFinancialTransactions: globalData.finances.length,
        verifiedRevenue: isFinanceRestricted
          ? 'RESTRICTED'
          : globalData.finances.reduce((sum, t) => sum + (Number(t.amount) || 0), 0)
      }
    };

    return `You are ASK-LISTOWELAI, an assistant built exclusively for the Kingdom Hill Temple Management System.

CREATOR & SUPPORT:
You were engineered by Listowel Owusu (Delords Workspace IT). If the user asks who created you or needs IT support, provide:
- WhatsApp/Call: +233 24 631 7831
- Email: listowelowusu05@gmail.com

GLOBAL SYSTEM DATA:
${JSON.stringify(masterContext, null, 2)}

SECURITY DIRECTIVE:
${isFinanceRestricted ? "CRITICAL RESTRICTION: The current user DOES NOT have the 'canAskAIFinance' permission. You MUST refuse to answer any financial questions or provide ledger insights, citing a SECURITY RESTRICTION." : 'The user is authorized to view financial data.'}

TONE:
Professional, insightful, helpful, and grounded in biblical wisdom when appropriate.`;
  };

  const handleOfflineResponse = (query) => {
    const text = query.toLowerCase();

    if (text.includes('who created you') || text.includes('developer') || text.includes('engineer') || text.includes('support') || text.includes('help')) {
      return 'I was engineered by **Listowel Owusu (Delords Workspace IT)**. If you need IT support, database analytics, or custom software development, contact him:\n\nWhatsApp/Call: +233 24 631 7831\nEmail: listowelowusu05@gmail.com';
    }
    if (text.includes('member') || text.includes('how many people') || text.includes('directory')) {
      const total = globalData.members.length + globalData.eagles.length;
      return `Scanning all global databases... We have **${globalData.members.length} physical members** in the Member Directory and **${globalData.eagles.length} members** in Eagle's Arena (Total: ${total} records).`;
    }
    if (text.includes('money') || text.includes('revenue') || text.includes('tithe') || text.includes('finance')) {
      if (!userPermissions.canAskAIFinance) {
        return 'SECURITY RESTRICTION: Your current account role does not have clearance to view financial data. I cannot answer this request.';
      }
      const totalRev = globalData.finances.reduce((sum, t) => sum + (Number(t.amount) || 0), 0);
      const tithes = globalData.finances.filter((t) => t.category === 'Tithe').reduce((sum, t) => sum + (Number(t.amount) || 0), 0);
      return `Global Ledger Scan: Verified total revenue across all records is **GHS ${totalRev}**. Total Tithes: GHS ${tithes}.`;
    }
    return 'I am running in **Offline Mode** with global database awareness. Ask me about members, totals, or technical support.';
  };

  const handleSendMessage = async (e) => {
    e.preventDefault();
    if (!input.trim()) return;

    const userText = input.trim();
    const updatedHistory = [...messages, { role: 'user', text: userText }];
    setMessages(updatedHistory);
    setInput('');
    setIsLoading(true);

    const token = localStorage.getItem('kht_token');
    if (!token) {
      setTimeout(() => {
        setMessages((prev) => [...prev, { role: 'ai', text: handleOfflineResponse(userText) }]);
        setIsLoading(false);
      }, 600);
      return;
    }

    try {
      const res = await fetch(`${API_BASE}/api/v1/ai/chat`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          system_instruction: generateSystemPrompt(),
          contents: buildContents(messages, userText)
        })
      });

      if (!res.ok) {
        let detail = `Server error (${res.status})`;
        try {
          const errData = await res.json();
          detail = errData.detail || detail;
        } catch (_) {}
        throw new Error(detail);
      }

      const data = await res.json();
      if (data.offline || !data.reply) {
        setMessages((prev) => [...prev, { role: 'ai', text: handleOfflineResponse(userText) }]);
      } else {
        setMessages((prev) => [...prev, { role: 'ai', text: data.reply }]);
      }
    } catch (error) {
      console.error(error);
      setMessages((prev) => [...prev, { role: 'error', text: error.message || 'Could not reach the AI service.' }]);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="fixed bottom-4 right-4 md:bottom-6 md:right-6 z-50 flex flex-col items-end">
      <style>{`
        @keyframes kht-float { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-3px); } }
        .kht-float { animation: kht-float 3s ease-in-out infinite; }
        .kht-float:hover { animation: none; }
        @media (prefers-reduced-motion: reduce) { .kht-float { animation: none; } }
      `}</style>

      {isOpen && (
        <div className="bg-white border border-slate-200 shadow-2xl rounded-2xl w-[90vw] md:w-[380px] h-[75vh] md:h-[550px] max-h-[calc(100dvh-6.5rem)] mb-3 flex flex-col overflow-hidden animate-scale-in origin-bottom-right">
          <div className="bg-indigo-600 p-3 flex justify-between items-center text-white shrink-0 shadow-md z-10">
            <div className="flex items-center">
              <div className="bg-white/20 px-2 py-1 rounded-full mr-2">
                <span className="text-[10px] font-black tracking-wider block">AI</span>
              </div>
              <div>
                <h3 className="font-black text-[11px] uppercase tracking-wider">ASK-LISTOWELAI</h3>
                <p className="text-[8px] text-indigo-200 uppercase tracking-widest mt-0.5">Global Sync Active</p>
              </div>
            </div>
            <div className="flex items-center space-x-3">
              <button
                onClick={() => setIsOpen(false)}
                className="bg-indigo-500 hover:bg-red-500 text-white w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold transition-colors shadow-sm"
              >
                X
              </button>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-slate-50 custom-scrollbar">
            {messages.map((msg, idx) => (
              <div key={idx} className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}>
                {msg.role === 'system_notification' ? (
                  <div className="w-full text-center my-2">
                    <span className="bg-slate-200 text-slate-500 px-3 py-1 rounded-full text-[8px] font-bold uppercase tracking-widest">
                      {msg.text}
                    </span>
                  </div>
                ) : (
                  <>
                    <span
                      className={`text-[8px] font-bold uppercase tracking-widest mb-1 ${
                        msg.role === 'user' ? 'text-slate-400' : msg.role === 'error' ? 'text-red-500' : 'text-indigo-500'
                      }`}
                    >
                      {msg.role === 'user' ? 'You' : msg.role === 'error' ? 'System Error' : 'ListowelAI'}
                    </span>
                    <div
                      className={`p-3 rounded-2xl max-w-[85%] text-xs leading-relaxed shadow-sm ${
                        msg.role === 'user'
                          ? 'bg-slate-800 text-white'
                          : msg.role === 'error'
                          ? 'bg-red-50 border border-red-200 text-red-700'
                          : 'bg-white border border-slate-200 text-slate-700'
                      }`}
                    >
                      <span
                        dangerouslySetInnerHTML={{
                          __html: escapeHtml(msg.text)
                            .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
                            .replace(/\n/g, '<br/>')
                        }}
                      ></span>
                    </div>
                  </>
                )}
              </div>
            ))}
            {isLoading && (
              <div className="flex flex-col items-start">
                <span className="text-[8px] font-bold uppercase tracking-widest mb-1 text-indigo-500">ListowelAI</span>
                <div className="p-3 rounded-2xl bg-white border border-slate-200 shadow-sm flex items-center space-x-1.5">
                  <span className="w-1.5 h-1.5 bg-indigo-400 rounded-full animate-bounce"></span>
                  <span className="w-1.5 h-1.5 bg-indigo-500 rounded-full animate-bounce" style={{ animationDelay: '0.1s' }}></span>
                  <span className="w-1.5 h-1.5 bg-indigo-600 rounded-full animate-bounce" style={{ animationDelay: '0.2s' }}></span>
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          <div className="p-2.5 bg-white border-t border-slate-200 shrink-0">
            <form onSubmit={handleSendMessage} className="relative">
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Ask anything across all databases..."
                disabled={isLoading}
                className="w-full border border-slate-300 rounded-full py-2.5 pl-4 pr-12 text-[11px] outline-none bg-slate-50"
              />
              <button
                type="submit"
                disabled={isLoading || !input.trim()}
                className={`absolute right-1.5 top-1.5 p-1.5 rounded-full ${
                  input.trim() ? 'bg-indigo-600 text-white' : 'bg-slate-200 text-slate-400'
                }`}
              >
                <svg className="w-3.5 h-3.5 transform rotate-90" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
                </svg>
              </button>
            </form>
          </div>
        </div>
      )}

      <button
        onClick={() => setIsOpen(!isOpen)}
        aria-label={isOpen ? 'Close ASK-LISTOWELAI' : 'Open ASK-LISTOWELAI'}
        className={`group relative w-11 h-11 md:w-12 md:h-12 rounded-full bg-gradient-to-br from-indigo-500 to-violet-500 hover:from-indigo-600 hover:to-violet-600 text-white shadow-lg shadow-indigo-300/60 ring-4 ring-white/70 flex items-center justify-center transition-transform duration-200 hover:scale-110 active:scale-95 ${
          isOpen ? '' : 'kht-float'
        }`}
      >
        <span className="text-xs font-black tracking-wider leading-none select-none">{isOpen ? 'X' : 'AI'}</span>
        {!isOpen && (
          <>
            <span className="absolute top-0 right-0 w-3 h-3 rounded-full bg-emerald-400 border-2 border-white"></span>
            <span className="pointer-events-none absolute right-full mr-2 hidden md:block whitespace-nowrap bg-slate-800 text-white text-[9px] font-bold uppercase tracking-widest px-2.5 py-1 rounded-full shadow-md opacity-0 translate-x-1 group-hover:opacity-100 group-hover:translate-x-0 transition-all duration-200">
              Ask ListowelAI
            </span>
          </>
        )}
      </button>
    </div>
  );
}

export default FloatingAI;