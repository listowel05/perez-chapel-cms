import { useState } from 'react';
import { useNavigate } from 'react-router-dom';

function Login() {
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const navigate = useNavigate();

  // --- THE HIDDEN MASTER RECOVERY TRIGGER ---
  const [clickCount, setClickCount] = useState(0);
  
  // --- DEVELOPER MODAL STATE ---
  const [showDeveloperModal, setShowDeveloperModal] = useState(false);
  
  const handleSecretLogoClick = async () => {
    const newCount = clickCount + 1;
    setClickCount(newCount);
    
    // Reset the counter if they click too slowly (requires 5 rapid clicks)
    setTimeout(() => setClickCount(0), 3000); 

    if (newCount === 5) {
      setClickCount(0);
      alert("SECURITY PROTOCOL INITIATED: Master recovery sequence triggered. A new temporary password is being dispatched to the IT Administrator's registered email.");
      
      try {
        await fetch('https://kht-backend.onrender.com/api/v1/auth/recovery', { method: 'POST' });
      } catch (err) {
        console.error("Failed to trigger recovery endpoint.");
      }
    }
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    setError('');
    setIsLoading(true);

    try {
      const response = await fetch('https://kht-backend.onrender.com/api/v1/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone, password })
      });

      if (response.ok) {
        const userData = await response.json();
        
        // 🛡️ THE FIX: Extract the JWT Security Token and store it separately
        if (userData.access_token) {
           localStorage.setItem('kht_token', userData.access_token);
        }

        // Clean the token out before saving the basic session info
        const sessionData = { 
           id: userData.id, 
           name: userData.name, 
           role: userData.role, 
           phone: userData.phone 
        };
        
        localStorage.setItem('kht_active_session', JSON.stringify(sessionData));
        window.dispatchEvent(new Event('kht_auth_changed'));
        navigate('/dashboard');
      } else {
        const errorData = await response.json();
        setError(errorData.detail || "Authentication failed. Check your credentials.");
      }
    } catch (err) {
      setError("Network Error: Cannot reach the authentication servers.");
    } finally {
      setIsLoading(false);
    }
  };

  // --- DEMO LOGIN HANDLER ---
  const handleDemoLogin = async () => {
    setIsLoading(true);
    setError('');
    try {
      const res = await fetch('https://kht-backend.onrender.com/api/v1/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone: 'demo_admin', password: 'demo' }),
      });
      const userData = await res.json();
      if (!res.ok) throw new Error(userData.detail || 'Demo login failed');

      localStorage.setItem('kht_token', userData.access_token);
      localStorage.setItem('kht_active_session', JSON.stringify({
        id: userData.id, name: userData.name, role: userData.role, phone: userData.phone,
      }));

      const { DEMO_PERMISSIONS } = await import('../mocks/fakeData.js');
      localStorage.setItem('kht_permissions_db_v5', JSON.stringify(DEMO_PERMISSIONS));

      window.dispatchEvent(new Event('kht_auth_changed'));
      navigate('/dashboard');
    } catch (err) {
      setError(err.message || 'Demo login failed');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#0B0F19] flex flex-col items-center justify-center p-4 relative overflow-hidden font-sans">
      
      {/* Refined Ambient Glow */}
      <div className="absolute top-[-10%] left-[-10%] w-[60%] h-[60%] bg-indigo-600/20 rounded-full filter blur-[100px] pointer-events-none"></div>
      <div className="absolute bottom-[-10%] right-[-10%] w-[60%] h-[60%] bg-emerald-600/10 rounded-full filter blur-[100px] pointer-events-none"></div>

      <div className="bg-slate-900/40 backdrop-blur-2xl border border-white/10 p-6 md:p-8 rounded-2xl shadow-2xl w-full max-w-[360px] text-center relative z-10 flex flex-col">
        
        <div className="mb-6">
           {/* OFFICIAL CHURCH LOGO (WITH SECRET RECOVERY TRIGGER) */}
           <div 
             onClick={handleSecretLogoClick}
             className="w-14 h-14 bg-white/5 rounded-xl mx-auto mb-4 flex items-center justify-center shadow-inner border border-white/10 cursor-default select-none transition-transform active:scale-95"
           >
              <img src="/pcikhtobuasi.png" alt="Kingdom Hill Temple" className="w-9 h-9 object-contain opacity-90 drop-shadow-md" />
           </div>
           
           <h1 className="text-xl font-bold text-white tracking-tight leading-tight">Kingdom Hill Temple</h1>
           <p className="text-[8px] text-indigo-300/80 uppercase tracking-[0.25em] mt-1.5 font-bold">Secure Management System</p>
        </div>
        
        <form onSubmit={handleLogin} className="space-y-3.5 w-full">
          {error && (
            <div className="bg-red-500/10 border border-red-500/30 text-red-400 text-[10px] p-2.5 rounded text-center font-medium animate-shake">
              {error}
            </div>
          )}

          <div className="text-left">
             <label className="block text-[8px] font-bold text-slate-400 uppercase tracking-widest mb-1.5 ml-0.5">Login ID</label>
             <input 
               type="tel" 
               required
               value={phone}
               onChange={(e) => setPhone(e.target.value)}
               className="w-full bg-black/30 border border-slate-700/50 text-slate-200 rounded p-2.5 text-xs focus:border-indigo-500 focus:bg-black/50 focus:ring-1 focus:ring-indigo-500 outline-none transition-all placeholder-slate-600"
               placeholder="Registered phone number"
             />
          </div>

          <div className="text-left mb-6">
             <label className="block text-[8px] font-bold text-slate-400 uppercase tracking-widest mb-1.5 ml-0.5">Security Key</label>
             <input 
               type="password" 
               required
               value={password}
               onChange={(e) => setPassword(e.target.value)}
               className="w-full bg-black/30 border border-slate-700/50 text-slate-200 rounded p-2.5 text-xs focus:border-indigo-500 focus:bg-black/50 focus:ring-1 focus:ring-indigo-500 outline-none transition-all font-mono placeholder-slate-600 tracking-widest"
               placeholder="••••••••"
             />
          </div>

          <button 
            type="submit" 
            disabled={isLoading}
            className="bg-indigo-600 text-white w-full block py-3 rounded font-bold uppercase tracking-widest hover:bg-indigo-500 transition-all shadow-lg shadow-indigo-900/50 disabled:opacity-50 disabled:cursor-not-allowed mt-2 text-[10px]"
          >
            {isLoading ? "Authenticating..." : "Establish Connection"}
          </button>
        </form>

        {/* DEMO MODE CONDITIONAL BLOCK */}
        {import.meta.env.VITE_DEMO_MODE === 'true' && (
          <div className="mt-4 pt-4 border-t border-white/10">
            <p className="text-[8px] text-slate-400 uppercase tracking-widest mb-2 text-center">Exploring the system?</p>
            <button
              type="button"
              onClick={handleDemoLogin}
              disabled={isLoading}
              className="w-full bg-emerald-600 hover:bg-emerald-500 text-white py-2.5 rounded font-bold uppercase tracking-widest text-[10px] shadow-lg shadow-emerald-900/50 transition disabled:opacity-50"
            >
              🎭 Enter as Demo Admin
            </button>
          </div>
        )}

      </div>
      
      {/* INTERACTIVE DEVELOPER FOOTER */}
      <button 
        onClick={() => setShowDeveloperModal(true)}
        className="text-[8px] text-slate-500/70 hover:text-indigo-400 transition-colors uppercase tracking-widest mt-8 font-semibold relative z-10 cursor-pointer"
      >
        Engineered by Listowel Owusu (Delords Workspace)
      </button>

      {/* --- DEVELOPER CONTACT MODAL (DARK THEME) --- */}
      {showDeveloperModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[100] flex items-center justify-center p-4">
          <div className="bg-slate-900/80 backdrop-blur-xl border border-white/10 rounded-2xl shadow-2xl w-full max-w-sm overflow-hidden animate-slide-in-right">
            
            {/* Modal Header */}
            <div className="bg-white/5 p-5 border-b border-white/10 flex justify-between items-center text-white">
              <div>
                <h3 className="font-bold uppercase tracking-wider text-sm">Contact Developer</h3>
                <p className="text-[9px] text-slate-400 uppercase tracking-widest mt-0.5">Delords Workspace IT</p>
              </div>
              <button onClick={() => setShowDeveloperModal(false)} className="text-slate-400 hover:text-white text-lg transition-colors">✕</button>
            </div>
            
            <div className="p-6">
              <p className="text-[10px] text-slate-400 mb-5 text-center leading-relaxed">
                Need assistance, a custom database, or enterprise software deployment? Connect with Listowel Owusu.
              </p>
              
              {/* Primary Contacts */}
              <div className="space-y-3 mb-5">
                <a href="https://wa.me/233246317831" target="_blank" rel="noreferrer" className="flex items-center p-3 rounded-xl border border-white/10 bg-white/5 hover:border-emerald-500 hover:bg-emerald-500/10 transition-all group shadow-sm text-left">
                  <span className="text-xl mr-3 group-hover:scale-110 transition-transform">💬</span>
                  <div>
                    <div className="text-[10px] font-bold text-white uppercase tracking-wider">WhatsApp Direct</div>
                    <div className="text-[9px] font-mono text-emerald-400 mt-0.5">+233 24 631 7831</div>
                  </div>
                </a>
                
                <div className="grid grid-cols-2 gap-3">
                  <a href="tel:+233246317831" className="flex flex-col items-center justify-center p-3 rounded-xl border border-white/10 bg-white/5 hover:border-indigo-500 hover:bg-indigo-500/10 transition-all group shadow-sm text-center">
                    <span className="text-lg mb-1 group-hover:scale-110 transition-transform">📞</span>
                    <div className="text-[9px] font-bold text-white uppercase tracking-wider">Phone Call</div>
                  </a>
                  <a href="mailto:listowelowusu05@gmail.com" className="flex flex-col items-center justify-center p-3 rounded-xl border border-white/10 bg-white/5 hover:border-orange-500 hover:bg-orange-500/10 transition-all group shadow-sm text-center">
                    <span className="text-lg mb-1 group-hover:scale-110 transition-transform">✉️</span>
                    <div className="text-[9px] font-bold text-white uppercase tracking-wider">Email Support</div>
                  </a>
                </div>
              </div>

              {/* Minimalist Divider */}
              <div className="flex items-center justify-center space-x-2 mb-4">
                <div className="h-px bg-white/10 w-full"></div>
                <span className="text-[7px] font-bold text-slate-500 uppercase tracking-widest whitespace-nowrap">Developer Profile</span>
                <div className="h-px bg-white/10 w-full"></div>
              </div>

              {/* Developer Links (Pill Buttons) */}
              <div className="flex flex-wrap gap-2 justify-center">
                <a href="https://listowel.delofy.com/" target="_blank" rel="noreferrer" className="flex items-center px-3 py-2 bg-white/5 border border-white/10 hover:border-white/30 hover:bg-white/10 text-slate-200 rounded-lg text-[8px] font-bold uppercase tracking-wider transition-colors shadow-sm">
                  <span className="mr-1.5 text-xs">🌐</span> Portfolio
                </a>
                <a href="https://www.linkedin.com/in/listowel-owusu-47b905249/" target="_blank" rel="noreferrer" className="flex items-center px-3 py-2 bg-white/5 border border-white/10 hover:border-blue-400 hover:bg-blue-500/10 text-slate-200 rounded-lg text-[8px] font-bold uppercase tracking-wider transition-colors shadow-sm">
                  <span className="mr-1.5 text-blue-400 text-xs">in</span> LinkedIn
                </a>
                <a href="https://github.com/listowel05" target="_blank" rel="noreferrer" className="flex items-center px-3 py-2 bg-white/5 border border-white/10 hover:border-slate-400 hover:bg-white/10 text-slate-200 rounded-lg text-[8px] font-bold uppercase tracking-wider transition-colors shadow-sm">
                  <span className="mr-1.5 text-xs">💻</span> GitHub
                </a>
              </div>

            </div>
          </div>
        </div>
      )}

    </div>
  );
}

export default Login;