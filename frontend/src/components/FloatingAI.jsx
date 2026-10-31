import { useState, useEffect, useRef } from 'react';

// ===========================================================================
// GEMINI HELPERS
// ---------------------------------------------------------------------------
// Why the old version failed: Google retired the Gemini 1.5 models, so every
// name in the old list returned "not found". Model names keep changing, so
// instead of hard-coding them this version asks Google which models YOUR key
// can use (ListModels), tries the best ones, and remembers the one that works.
// ===========================================================================
const GEMINI_BASE = 'https://generativelanguage.googleapis.com/v1beta';
const API_KEY_STORAGE = 'kht_gemini_api_key';
const MODEL_STORAGE = 'kht_gemini_model';

// The API key is read from your project's .env file (Vite only exposes names
// that start with VITE_). Restart `npm run dev` after changing .env.
//   .env  ->  VITE_GEMINI_API_KEY=your_key_here
// If .env has no key, the ⚙️ paste box still works as a fallback.
const ENV_API_KEY = String(import.meta.env.VITE_GEMINI_API_KEY || '').replace(/\s+/g, '');

// Optional: pin the model in .env so it is always tried first, e.g.
//   .env  ->  VITE_GEMINI_MODEL=gemini-3.6-flash
// Leave it out to let the widget pick and remember a working model itself.
const ENV_MODEL = String(import.meta.env.VITE_GEMINI_MODEL || '').trim();

// Models that hang or fail are remembered for 10 minutes and tried last.
const BAD_MODELS_STORAGE = 'kht_gemini_bad_models';
const BAD_MODEL_COOLDOWN_MS = 10 * 60 * 1000;

// Last-resort names, only used if the live model list cannot be read.
const FALLBACK_MODELS = [
  'gemini-flash-latest',
  'gemini-flash-lite-latest',
  'gemini-2.5-flash',
  'gemini-2.5-flash-lite'
];

// Nothing is allowed to spin forever: every request is cut off after these
// limits (milliseconds). If one model hangs, the next model is tried.
const GEMINI_TIMEOUTS = {
  list: 12000,      // asking Google which models exist
  generate: 20000,  // one model answering
  total: 75000      // whole message, across all models
};

class GeminiError extends Error {
  constructor(message, status) {
    super(message);
    this.status = status;
  }
}

// One place for every Google call. The key goes in a header (not the URL) so
// it never shows up in logs or the address bar. Works with AQ. and AIza keys.
// status 0 = network failure, status 408 = Google did not answer in time.
const geminiFetch = async (url, key, options = {}, timeoutMs = GEMINI_TIMEOUTS.generate) => {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      ...options,
      signal: controller.signal,
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key }
    });
    if (!res.ok) {
      let message = `HTTP ${res.status}`;
      try {
        const j = await res.json();
        message = j.error?.message || message;
      } catch (_) { /* response had no JSON body */ }
      throw new GeminiError(message, res.status);
    }
    return await res.json();
  } catch (e) {
    if (e instanceof GeminiError) throw e;
    if (e && e.name === 'AbortError') {
      throw new GeminiError(`No answer from Google after ${Math.round(timeoutMs / 1000)} seconds`, 408);
    }
    throw new GeminiError((e && e.message) || 'Network error', 0);
  } finally {
    clearTimeout(timer);
  }
};

// Problems with the key / project / network fail on EVERY model, so there is
// no point trying the next model when one of these happens.
const isKeyProblem = (err) =>
  err.status === 0 ||
  err.status === 401 ||
  err.status === 403 ||
  (err.status === 400 && /api key/i.test(err.message));

const explainGeminiError = (err) => {
  const detail = `\n\nDetails: ${err.message}`;
  if (err.status === 0) return `Could not reach Google. Check your internet connection (or any ad-blocker/firewall blocking generativelanguage.googleapis.com) and try again.${detail}`;
  if (err.status === 401 || (err.status === 400 && /api key/i.test(err.message))) return `Google rejected the API key. Click ⚙️, paste the full key again (nothing before or after it) and press Save. If it still fails, create a new key in Google AI Studio.${detail}`;
  if (err.status === 403) return `Google denied access for this key's project. Make sure the Gemini API is enabled for the project, the key has no restrictions blocking this website, and the project is not blocked.${detail}`;
  if (err.status === 429) return `Google's usage limit was reached for this key. Wait a minute and try again, or use a key from another project.${detail}`;
  if (err.status === 408) {
    const tried = err.tried && err.tried.length ? `\n\nModels tried: ${err.tried.join(', ')}.` : '';
    return `Google did not answer in time. Usually one of Google's newest models is overloaded, or the connection to generativelanguage.googleapis.com is slow or blocked (try another network and switch off any VPN or ad-blocker). Try again in a minute. If you know a model that works, pin it in your frontend .env file: VITE_GEMINI_MODEL=model-name${tried}${detail}`;
  }
  if (err.status === 503) return `Google's AI servers are busy right now (503). Please try again in a moment.${detail}`;
  return `Google Server Error: ${err.message}`;
};

// Picks the best chat models out of Google's live list: text models that
// support generateContent, fast "flash" first, newest stable version first.
const rankModels = (models) => {
  const skip = /embed|image|imagen|veo|tts|audio|live|native|robotics|computer-use|aqa|gemma|learnlm|deep-research|vision/i;
  return models
    .filter((m) => (m.supportedGenerationMethods || []).includes('generateContent'))
    .map((m) => String(m.name || '').replace(/^models\//, ''))
    .filter((id) => /^gemini/i.test(id) && !skip.test(id))
    .map((id) => {
      const version = parseFloat((id.match(/gemini-(\d+(?:\.\d+)?)/) || [])[1]) || 0;
      const alias = id === 'gemini-flash-latest' ? 1 : 0;
      const tier = id.includes('flash-lite') ? 2 : id.includes('flash') ? 3 : id.includes('pro') ? 1 : 0;
      const stable = /preview|exp/.test(id) ? 0 : 1;
      return { id, score: alias * 10000 + tier * 1000 + stable * 500 + version * 10 };
    })
    .sort((a, b) => b.score - a.score)
    .map((m) => m.id);
};

// --- memory of which models failed recently (so a stuck model costs one wait, not one per message)
const readBadModels = () => {
  try {
    const raw = JSON.parse(localStorage.getItem(BAD_MODELS_STORAGE)) || {};
    const now = Date.now();
    return Object.fromEntries(Object.entries(raw).filter(([, t]) => now - t < BAD_MODEL_COOLDOWN_MS));
  } catch (_) {
    return {};
  }
};
const markModel = (model, isBad) => {
  try {
    const all = readBadModels();
    if (isBad) all[model] = Date.now();
    else delete all[model];
    localStorage.setItem(BAD_MODELS_STORAGE, JSON.stringify(all));
  } catch (_) { /* storage blocked */ }
};
const unique = (list) => [...new Set(list.filter(Boolean))];

// Finds a working model, calls it, and returns { data, model }.
const generateWithGemini = async (key, body, onProgress = () => {}) => {
  const attempted = [];
  const deadline = Date.now() + GEMINI_TIMEOUTS.total;
  const bad = readBadModels();
  let lastError = null;

  let cached = null;
  try { cached = localStorage.getItem(MODEL_STORAGE); } catch (_) { /* ignore */ }

  const run = async (models) => {
    for (const model of models) {
      if (attempted.includes(model) || attempted.length >= 8) continue;
      const left = deadline - Date.now();
      if (left < 1000) break; 
      attempted.push(model);
      onProgress(`Connecting to ${model}…`);
      console.log(`Gemini: trying ${model}`);
      try {
        const data = await geminiFetch(
          `${GEMINI_BASE}/models/${model}:generateContent`, key,
          { method: 'POST', body }, Math.min(GEMINI_TIMEOUTS.generate, left)
        );
        try { localStorage.setItem(MODEL_STORAGE, model); } catch (_) { /* storage blocked */ }
        markModel(model, false);
        return { data, model };
      } catch (err) {
        lastError = err;
        console.warn(`Gemini: ${model} failed (${err.status}): ${err.message}`);
        if (isKeyProblem(err)) throw err;
        markModel(model, true);
        if (err.status === 404 && cached === model) {
          try { localStorage.removeItem(MODEL_STORAGE); } catch (_) { /* ignore */ }
        }
      }
    }
    return null;
  };

  const trusted = unique([ENV_MODEL, cached]);
  const hit1 = await run(trusted.filter((m) => !bad[m]));
  if (hit1) return hit1;

  let discovered = [];
  try {
    onProgress('Finding the best available model…');
    console.log('Gemini: listing models');
    const list = await geminiFetch(`${GEMINI_BASE}/models?pageSize=200`, key, {}, Math.min(GEMINI_TIMEOUTS.list, Math.max(deadline - Date.now(), 1000)));
    discovered = rankModels(list.models || []).slice(0, 6);
  } catch (err) {
    console.warn(`Gemini: model list failed (${err.status}): ${err.message}`);
    if (isKeyProblem(err)) throw err;
    lastError = err;
  }
  const hit2 = await run([...discovered.filter((m) => !bad[m]), ...discovered.filter((m) => bad[m])]);
  if (hit2) return hit2;

  const hit3 = await run([...trusted.filter((m) => bad[m]), ...FALLBACK_MODELS]);
  if (hit3) return hit3;

  const finalError = lastError || new GeminiError('No Gemini model is available for this API key.', 404);
  finalError.tried = attempted.slice();
  throw finalError;
};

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

const extractReplyText = (data) => {
  const cand = data?.candidates?.[0];
  const text = (cand?.content?.parts || [])
    .filter((p) => !p.thought)
    .map((p) => p.text || '')
    .join('')
    .trim();
  if (text) return text;
  if (data?.promptFeedback?.blockReason) return `⚠️ Google's safety filter blocked that request (${data.promptFeedback.blockReason}). Please rephrase it.`;
  if (cand?.finishReason === 'MAX_TOKENS') return '⚠️ The reply was cut off before it could be shown. Please ask again or make the question shorter.';
  return '⚠️ Google returned an empty reply. Please try again.';
};

const escapeHtml = (s) =>
  String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');

// ===========================================================================
// COMPONENT
// ===========================================================================
function FloatingAI({ pageKey, aiContext }) {
  const [isOpen, setIsOpen] = useState(false);
  const [isConfigOpen, setIsConfigOpen] = useState(false);
  const [apiKey, setApiKey] = useState(() => ENV_API_KEY || localStorage.getItem(API_KEY_STORAGE) || '');
  const [activeModel, setActiveModel] = useState(() => localStorage.getItem(MODEL_STORAGE) || '');
  
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState([
    { role: 'ai', text: 'Hello! I am ASK-LISTOWELAI. I am monitoring all system databases globally. How can I assist you today?' }
  ]);
  const [isLoading, setIsLoading] = useState(false);
  const [loadingNote, setLoadingNote] = useState('');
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
      const session = JSON.parse(localStorage.getItem('kht_active_session')) || { role: "Member" };
      const allPerms = JSON.parse(localStorage.getItem('kht_permissions_db_v5')) || {};
      const perms = allPerms[session.role] || { canAskAIFinance: false };
      if (session.role === "Super Admin (IT)") perms.canAskAIFinance = true;
      setUserPermissions(perms);
    } catch (e) {
      console.error("AI Security Sync Error", e);
    }

    const fetchGlobalDatabases = async () => {
      // --- 🛡️ THE FIX: JWT SECURED BACKGROUND FETCH ---
      const token = localStorage.getItem('kht_token');
      const headers = token ? { 'Authorization': `Bearer ${token}` } : {};

      try {
        const [memRes, eaRes, soulRes, attRes, finRes, prayRes] = await Promise.all([
          fetch('https://kht-backend.onrender.com/api/v1/members', { headers }).catch(() => null),
          fetch('https://kht-backend.onrender.com/api/v1/eagles', { headers }).catch(() => null),
          fetch('https://kht-backend.onrender.com/api/v1/souls', { headers }).catch(() => null),
          fetch('https://kht-backend.onrender.com/api/v1/attendance', { headers }).catch(() => null),
          fetch('https://kht-backend.onrender.com/api/v1/finances', { headers }).catch(() => null),
          fetch('https://kht-backend.onrender.com/api/v1/prayer', { headers }).catch(() => null),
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
        setGlobalData(prev => ({ ...prev, isLoadingGlobal: false }));
      }
    };

    fetchGlobalDatabases();
  }, [isOpen]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isOpen]);

  // Once the key comes from .env, delete any copy saved earlier in this browser
  useEffect(() => {
    if (ENV_API_KEY) {
      try { localStorage.removeItem(API_KEY_STORAGE); } catch (_) { /* ignore */ }
    }
  }, []);

  const saveApiKey = (e) => {
    e.preventDefault();
    const cleanKey = apiKey.replace(/\s+/g, '');
    localStorage.setItem(API_KEY_STORAGE, cleanKey);
    localStorage.removeItem(MODEL_STORAGE);
    setApiKey(cleanKey);
    setActiveModel('');
    setIsConfigOpen(false);
  };

  const generateSystemPrompt = () => {
    const isFinanceRestricted = !userPermissions.canAskAIFinance;

    const masterContext = {
      currentPageContext: aiContext || {},
      globalDatabaseSummary: {
        totalPhysicalMembers: globalData.members.length,
        totalOnlineEagles: globalData.eagles.length,
        totalEvangelismSouls: globalData.souls.length,
        totalFinancialTransactions: globalData.finances.length,
        verifiedRevenue: isFinanceRestricted ? "RESTRICTED" : globalData.finances.reduce((sum, t) => sum + (Number(t.amount) || 0), 0)
      }
    };

    return `You are ASK-LISTOWELAI, an ultra-intelligent, superhuman AI assistant built exclusively for the Kingdom Hill Temple Management System.

YOUR CREATOR & SUPPORT DIRECTIVE:
You were engineered by Listowel Owusu (Delords Workspace IT). If the user asks who created you or needs IT support, provide:
- WhatsApp/Call: +233 24 631 7831
- Email: listowelowusu05@gmail.com

GLOBAL SYSTEM DATA:
${JSON.stringify(masterContext, null, 2)}

SECURITY DIRECTIVE:
${isFinanceRestricted ? "CRITICAL RESTRICTION: The current user DOES NOT have the 'canAskAIFinance' permission. You MUST absolutely REFUSE to answer any financial questions or provide ledger insights, citing a SECURITY RESTRICTION." : "The user is authorized to view financial data."}

TONE:
Professional, insightful, helpful, and grounded in biblical wisdom when appropriate.`;
  };

  const handleOfflineResponse = (query) => {
    const text = query.toLowerCase();
    let reply = "";

    if (text.includes("who created you") || text.includes("developer") || text.includes("engineer") || text.includes("support") || text.includes("help")) {
      reply = "I was proudly engineered by **Listowel Owusu (Delords Workspace IT)**. If you need IT support, database analytics, or custom software development, contact him!\n\n📞 WhatsApp/Call: +233 24 631 7831\n📧 Email: listowelowusu05@gmail.com";
    } 
    else if (text.includes("member") || text.includes("how many people") || text.includes("directory")) {
      const total = globalData.members.length + globalData.eagles.length;
      reply = `Scanning all global databases... We have **${globalData.members.length} physical members** in the Member Directory and **${globalData.eagles.length} members** in Eagle's Arena (Total: ${total} records).`;
    }
    else if (text.includes("money") || text.includes("revenue") || text.includes("tithe") || text.includes("finance")) {
      if (!userPermissions.canAskAIFinance) {
         reply = "SECURITY RESTRICTION: Your current account role does not have clearance to view financial data. I cannot answer this request.";
      } else {
         const totalRev = globalData.finances.reduce((sum, t) => sum + (Number(t.amount) || 0), 0);
         const tithes = globalData.finances.filter(t => t.category === 'Tithe').reduce((sum, t) => sum + (Number(t.amount) || 0), 0);
         reply = `Global Ledger Scan: Verified total revenue across all records is **GHS ${totalRev}**. Total Tithes: GHS ${tithes}.`;
      }
    }
    else {
      reply = "I am running in **Offline Mode** with global database awareness. Ask me about members, totals, or technical support!";
    }

    return reply;
  };

  const handleSendMessage = async (e) => {
    e.preventDefault();
    if (!input.trim()) return;

    const userText = input.trim();
    setMessages(prev => [...prev, { role: 'user', text: userText }]);
    setInput('');
    setIsLoading(true);

    if (!apiKey) {
       setTimeout(() => {
         const offlineReply = handleOfflineResponse(userText);
         setMessages(prev => [...prev, { role: 'ai', text: offlineReply }]);
         setIsLoading(false);
       }, 800); 
       return;
    }

    try {
      const requestBody = JSON.stringify({
        systemInstruction: { parts: [{ text: generateSystemPrompt() }] },
        contents: buildContents(messages, userText),
        generationConfig: { temperature: 0.7, maxOutputTokens: 2048 }
      });

      const { data, model } = await generateWithGemini(apiKey, requestBody, setLoadingNote);
      console.log(`Successfully connected using model: ${model}`);
      setActiveModel(model);
      setMessages(prev => [...prev, { role: 'ai', text: extractReplyText(data) }]);
      
    } catch (error) {
      console.error(error);
      setMessages(prev => [...prev, { role: 'error', text: explainGeminiError(error) }]);
    } finally {
      setIsLoading(false);
      setLoadingNote('');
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
              <div className="bg-white/20 p-1.5 rounded-full mr-2">
                <span className="text-sm block animate-pulse">🤖</span>
              </div>
              <div>
                <h3 className="font-black text-[11px] uppercase tracking-wider">ASK-LISTOWELAI</h3>
                <p className="text-[8px] text-indigo-200 uppercase tracking-widest mt-0.5">Global Sync Active</p>
              </div>
            </div>
            <div className="flex items-center space-x-3">
              <button onClick={() => setIsConfigOpen(!isConfigOpen)} className="text-indigo-200 hover:text-white transition">⚙️</button>
              <button onClick={() => setIsOpen(false)} className="bg-indigo-500 hover:bg-red-500 text-white w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold transition-colors shadow-sm">✕</button>
            </div>
          </div>

          {isConfigOpen && (
            <div className="bg-slate-900 p-4 shrink-0 border-b border-slate-800">
               <p className="text-[9px] text-slate-300 font-bold mb-2 uppercase tracking-widest">AI Engine Configuration</p>
               {ENV_API_KEY ? (
                 <p className="text-[10px] text-emerald-400 font-bold tracking-wide">🔒 API key loaded from .env (VITE_GEMINI_API_KEY)</p>
               ) : (
                 <form onSubmit={saveApiKey} className="flex space-x-2">
                   <input type="password" value={apiKey} onChange={(e) => setApiKey(e.target.value)} placeholder="Paste Gemini API Key..." className="flex-1 bg-slate-800 text-white text-[10px] px-2 py-1.5 rounded border border-slate-700 outline-none" />
                   <button type="submit" className="bg-indigo-600 text-white px-3 py-1.5 rounded text-[9px] font-bold uppercase tracking-wider">Save</button>
                 </form>
               )}
               <p className="text-[8px] text-slate-400 mt-2 tracking-wide">
                 {activeModel ? `Connected model: ${activeModel}` : (apiKey ? 'Best available model is detected automatically on your next message.' : 'No API key found: running in Offline Mode. Add VITE_GEMINI_API_KEY to your .env file and restart the dev server, or paste a key above.')}
               </p>
            </div>
          )}

          <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-slate-50 custom-scrollbar">
            {messages.map((msg, idx) => (
              <div key={idx} className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}>
                {msg.role === 'system_notification' ? (
                   <div className="w-full text-center my-2"><span className="bg-slate-200 text-slate-500 px-3 py-1 rounded-full text-[8px] font-bold uppercase tracking-widest">{msg.text}</span></div>
                ) : (
                  <>
                    <span className={`text-[8px] font-bold uppercase tracking-widest mb-1 ${msg.role === 'user' ? 'text-slate-400' : msg.role === 'error' ? 'text-red-500' : 'text-indigo-500'}`}>{msg.role === 'user' ? 'You' : msg.role === 'error' ? 'System Error' : 'ListowelAI'}</span>
                    <div className={`p-3 rounded-2xl max-w-[85%] text-xs leading-relaxed shadow-sm ${msg.role === 'user' ? 'bg-slate-800 text-white' : msg.role === 'error' ? 'bg-red-50 border border-red-200 text-red-700' : 'bg-white border border-slate-200 text-slate-700'}`}>
                      <span dangerouslySetInnerHTML={{ __html: escapeHtml(msg.text).replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>').replace(/\n/g, '<br/>') }}></span>
                    </div>
                  </>
                )}
              </div>
            ))}
            {isLoading && (
              <div className="flex flex-col items-start"><span className="text-[8px] font-bold uppercase tracking-widest mb-1 text-indigo-500">ListowelAI</span>
                <div className="p-3 rounded-2xl bg-white border border-slate-200 shadow-sm flex items-center space-x-1.5">
                  <span className="w-1.5 h-1.5 bg-indigo-400 rounded-full animate-bounce"></span>
                  <span className="w-1.5 h-1.5 bg-indigo-500 rounded-full animate-bounce" style={{ animationDelay: '0.1s' }}></span>
                  <span className="w-1.5 h-1.5 bg-indigo-600 rounded-full animate-bounce" style={{ animationDelay: '0.2s' }}></span>
                </div>
                {loadingNote && <span className="text-[8px] text-slate-400 mt-1 tracking-wide">{loadingNote}</span>}
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          <div className="p-2.5 bg-white border-t border-slate-200 shrink-0">
            <form onSubmit={handleSendMessage} className="relative">
              <input type="text" value={input} onChange={(e) => setInput(e.target.value)} placeholder="Ask anything across all databases..." disabled={isLoading} className="w-full border border-slate-300 rounded-full py-2.5 pl-4 pr-12 text-[11px] outline-none bg-slate-50" />
              <button type="submit" disabled={isLoading || !input.trim()} className={`absolute right-1.5 top-1.5 p-1.5 rounded-full ${input.trim() ? 'bg-indigo-600 text-white' : 'bg-slate-200 text-slate-400'}`}>
                <svg className="w-3.5 h-3.5 transform rotate-90" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8"/></svg>
              </button>
            </form>
          </div>
        </div>
      )}

      <button
        onClick={() => setIsOpen(!isOpen)}
        aria-label={isOpen ? 'Close ASK-LISTOWELAI' : 'Open ASK-LISTOWELAI'}
        className={`group relative w-11 h-11 md:w-12 md:h-12 rounded-full bg-gradient-to-br from-indigo-500 to-violet-500 hover:from-indigo-600 hover:to-violet-600 text-white shadow-lg shadow-indigo-300/60 ring-4 ring-white/70 flex items-center justify-center transition-transform duration-200 hover:scale-110 active:scale-95 ${isOpen ? '' : 'kht-float'}`}
      >
        <span className={`${isOpen ? 'text-sm font-bold' : 'text-lg md:text-xl'} leading-none select-none`}>{isOpen ? '✕' : '🤖'}</span>
        {!isOpen && (
          <>
            <span className="absolute top-0 right-0 w-3 h-3 rounded-full bg-emerald-400 border-2 border-white"></span>
            <span className="pointer-events-none absolute right-full mr-2 hidden md:block whitespace-nowrap bg-slate-800 text-white text-[9px] font-bold uppercase tracking-widest px-2.5 py-1 rounded-full shadow-md opacity-0 translate-x-1 group-hover:opacity-100 group-hover:translate-x-0 transition-all duration-200">Ask ListowelAI</span>
          </>
        )}
      </button>
    </div>
  );
}

export default FloatingAI;