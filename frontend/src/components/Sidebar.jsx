// Force Vercel Update 2
import { useState, useEffect, useRef } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';

export const DEFAULT_MODULES = [
  { id: "dir", name: "Member Directory", category: "Identity & Growth", icon: "👥", path: "/members", permKey: "viewDirectory" },
  { id: "soul", name: "Soul Winning", category: "Identity & Growth", icon: "🔥", path: "/soul-winning", permKey: "viewSoulWinning" },
  { id: "ea", name: "Eagle's Arena", category: "Identity & Growth", icon: "🦅", path: "/eagles-arena", permKey: "viewEaglesArena" },
  { id: "att", name: "Attendance Logs", category: "Operations", icon: "📅", path: "/attendance", permKey: "viewAttendance" },
  { id: "fin", name: "Financial Ledger", category: "Operations", icon: "💰", path: "/finances", permKey: "viewFinance" },
  { id: "pray", name: "Prayer Furnace", category: "Operations", icon: "🔥", path: "/prayer", permKey: "viewPrayer" },
  { id: "ana", name: "Growth Analytics", category: "Intelligence", icon: "📈", path: "/analytics", permKey: "viewAnalytics" },
  { id: "bib", name: "View Bible", category: "Intelligence", icon: "📖", path: "/bible", permKey: "viewBible" },
  { id: "rol", name: "Roles & Settings", category: "System", icon: "⚙️", path: "/settings", permKey: "manageRoles" },
  { id: "chg", name: "Change Tracker", category: "System", icon: "📝", path: "/changes", permKey: "viewTracker" }
];

// 🛡️ Reads the expiry date out of the login token. A missing, broken or expired token = NOT logged in.
const isTokenValid = (token) => {
  if (!token) return false;
  // 🎭 DEMO DEPLOYMENT ONLY: the in-browser mock server hands out a fake "demo-token-..." (not a real
  // signed token). The flag is not set on the live site, so the fake token is never accepted there.
  if (import.meta.env.VITE_DEMO_MODE === 'true' && token.startsWith('demo-token-')) return true;
  try {
    const payload = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
    return !payload.exp || payload.exp * 1000 > Date.now();
  } catch (error) {
    return false;
  }
};

function Sidebar() {
  const location = useLocation();
  const navigate = useNavigate();

  // 🛡️ THE FIX: no more hardcoded "Super Admin" default. The user only exists if a real, valid login exists.
  const [currentUser, setCurrentUser] = useState(() => {
    try {
      const session = localStorage.getItem('kht_active_session');
      return session && isTokenValid(localStorage.getItem('kht_token')) ? JSON.parse(session) : null;
    } catch (error) {
      return null;
    }
  });
  const [userPermissions, setUserPermissions] = useState({});
  const [showSupportModal, setShowSupportModal] = useState(false);

  const [isOpen, setIsOpen] = useState(false);

  // Always knows the current page (the 500ms timer below would otherwise see a stale value)
  const pathRef = useRef(location.pathname);
  pathRef.current = location.pathname;

  // 🛡️ Wipes the login and sends the visitor to the login page
  const forceLogout = () => {
    localStorage.removeItem('kht_token');
    localStorage.removeItem('kht_active_session');
    setCurrentUser(null);
    setUserPermissions({});
    if (pathRef.current !== '/login') navigate('/login', { replace: true });
  };

  const loadAuthData = () => {
    const session = localStorage.getItem('kht_active_session');
    const token = localStorage.getItem('kht_token');
    const perms = localStorage.getItem('kht_permissions_db_v5');

    // 🛡️ THE FIX: no valid token + session = kicked to login (direct links like /members or /settings no longer work)
    if (!session || !isTokenValid(token)) {
      forceLogout();
      return;
    }

    try {
      const parsedSession = JSON.parse(session);
      const parsedPerms = perms ? JSON.parse(perms) : {};
      const currentRolePerms = parsedPerms[parsedSession.role] || {};

      setCurrentUser(prev => (!prev || prev.role !== parsedSession.role) ? parsedSession : prev);
      setUserPermissions(prev => JSON.stringify(prev) !== JSON.stringify(currentRolePerms) ? currentRolePerms : prev);
    } catch (error) {
      forceLogout();
    }
  };

  useEffect(() => {
    loadAuthData();
    window.addEventListener('kht_auth_changed', loadAuthData);
    const interval = setInterval(() => { loadAuthData(); }, 500);
    return () => {
      window.removeEventListener('kht_auth_changed', loadAuthData);
      clearInterval(interval);
    };
  }, []);

  const logNavigation = (moduleName, path) => {
    try {
      setIsOpen(false);
      
      const navLogs = JSON.parse(localStorage.getItem('kht_navigation_logs')) || [];
      navLogs.push({
        id: Date.now(),
        name: moduleName,
        path: path,
        user: currentUser?.name || "System User",
        role: currentUser?.role || "Member",
      });
      if (navLogs.length > 150) navLogs.shift();
      localStorage.setItem('kht_navigation_logs', JSON.stringify(navLogs));
    } catch (error) {
      console.error("Navigation tracking error", error);
    }
  };

  const isActive = (path) => {
    let currentPath = location.pathname;
    if (currentPath === '/') currentPath = '/dashboard';
    if (currentPath === '/directory') currentPath = '/members';
    if (currentPath === '/roles') currentPath = '/settings';
    
    let linkPath = path;
    if (linkPath === '/') linkPath = '/dashboard';
    if (linkPath === '/directory') linkPath = '/members';
    if (linkPath === '/roles') linkPath = '/settings';

    return currentPath === linkPath ? 'bg-indigo-600 text-white shadow-sm' : 'text-slate-400 hover:bg-slate-800 hover:text-white transition-colors';
  };

  const handleLogout = (e) => {
    e.preventDefault();
    logNavigation('Logout', '/logout');
    
    // Destroy all security tokens
    localStorage.removeItem('kht_token');
    localStorage.removeItem('kht_active_session');

    // 🛡️ THE FIX: tell the rest of the app the login is gone (Login.jsx fires this same event on login)
    window.dispatchEvent(new Event('kht_auth_changed'));

    // Kick user to login page
    navigate('/login', { replace: true });
  };

  if (!currentUser) return null;

  const groupedModules = DEFAULT_MODULES.reduce((acc, mod) => {
    if (!acc[mod.category]) acc[mod.category] = [];
    acc[mod.category].push(mod);
    return acc;
  }, {});

  return (
    <>
      {/* --- MOBILE HAMBURGER BUTTON --- */}
      <button 
        onClick={() => setIsOpen(true)}
        className="md:hidden fixed bottom-6 left-4 z-[90] bg-indigo-600 text-white px-4 py-3 rounded-full shadow-2xl flex items-center justify-center font-bold uppercase tracking-widest text-[10px] border-2 border-indigo-400"
      >
        ☰ Menu
      </button>

      {/* --- MOBILE OVERLAY (Click to close) --- */}
      {isOpen && (
        <div 
          onClick={() => setIsOpen(false)} 
          className="md:hidden fixed inset-0 bg-slate-900/60 z-[95] backdrop-blur-sm transition-opacity"
        ></div>
      )}

      {/* --- SMART RESPONSIVE SIDEBAR --- */}
      {/* Reduced mobile width to 220px, locked desktop width to 200px */}
      <div className={`fixed inset-y-0 left-0 z-[100] w-[220px] md:w-[200px] bg-[#0B1120] text-slate-300 min-h-screen flex flex-col shadow-2xl border-r border-slate-800 flex-shrink-0 transform transition-transform duration-300 ease-in-out md:relative md:translate-x-0 ${isOpen ? 'translate-x-0' : '-translate-x-full'}`}>
        
        {/* Mobile Close Button */}
        <button onClick={() => setIsOpen(false)} className="md:hidden absolute top-4 right-4 text-slate-400 hover:text-white text-lg font-bold">✕</button>

        {/* LOGO AREA (Tighter on mobile, flush to top) */}
        <div className="px-3 py-3 md:px-2.5 md:py-2.5 md:pb-1 mt-1 md:mt-0">
          <h2 className="text-xl md:text-lg font-bold text-white tracking-wide leading-tight">Kingdom Hill</h2>
          <p className="text-indigo-400 text-[9px] md:text-[8px] uppercase tracking-[0.2em] font-bold">Management System</p>
        </div>

        {/* USER PROFILE (Tighter padding) */}
        <div className="mx-2.5 mt-1.5 mb-1.5 md:mx-2 md:mt-1 md:mb-1 bg-slate-800/60 border border-slate-700/50 p-1.5 rounded flex items-center shadow-inner">
           <div className={`h-6 w-6 md:h-5 md:w-5 rounded flex items-center justify-center font-bold text-[9px] md:text-[8px] mr-1.5 flex-shrink-0 ${currentUser.role === 'Super Admin (IT)' ? 'bg-indigo-500/20 text-indigo-400 border border-indigo-500/30' : 'bg-slate-700 text-slate-400 border border-slate-600'}`}>
             {currentUser.role === 'Super Admin (IT)' ? '🛡️' : '👤'}
           </div>
           <div className="overflow-hidden">
             <p className="text-[10px] font-bold text-slate-200 leading-none truncate">{currentUser.name}</p>
             <p className="text-[7px] text-slate-500 uppercase tracking-widest truncate mt-0.5">{currentUser.role}</p>
           </div>
        </div>
        
        {/* NAVIGATION LIST (Reduced spacing on mobile) */}
        <nav className="flex-1 px-2.5 py-1 md:px-1.5 md:py-0 space-y-0 overflow-y-auto custom-scrollbar">
          <Link 
            to="/dashboard" 
            onClick={() => logNavigation('Dashboard', '/dashboard')}
            className={`flex items-center px-2.5 py-1.5 md:px-2 md:py-1 rounded text-[11px] font-medium mb-1.5 md:mb-1 ${isActive('/dashboard')}`}
          >
            <span className="mr-2 opacity-80 text-sm md:text-xs">📊</span> Dashboard
          </Link>

          {Object.keys(groupedModules).map(category => {
            const categoryModules = groupedModules[category];
            const hasAccessToAny = categoryModules.some(mod => userPermissions[mod.permKey]);
            
            if (!hasAccessToAny && currentUser.role !== "Super Admin (IT)") return null;

            return (
              <div key={category} className="mb-1.5 md:mb-1">
                <div className="text-[9px] md:text-[8px] font-bold text-slate-500 uppercase tracking-[0.2em] mb-0.5 px-2.5 md:px-2 mt-2 md:mt-1">{category}</div>
                {categoryModules.map(mod => {
                  if (!userPermissions[mod.permKey] && currentUser.role !== "Super Admin (IT)") return null;
                  return (
                    <Link 
                      key={mod.id} 
                      to={mod.path} 
                      onClick={() => logNavigation(mod.name, mod.path)}
                      className={`flex items-center px-2.5 py-1.5 md:px-2 md:py-1 rounded text-[11px] font-medium mt-0.5 ${isActive(mod.path)}`}
                    >
                      <span className="mr-2 opacity-70 text-sm md:text-xs">{mod.icon}</span> {mod.name}
                    </Link>
                  );
                })}
              </div>
            );
          })}
        </nav>

        {/* FOOTER ACTIONS (Tighter padding) */}
        <div className="p-2.5 md:p-1.5 border-t border-slate-800 space-y-0.5">
          <button 
            onClick={() => { setIsOpen(false); setShowSupportModal(true); logNavigation('IT Support', 'Modal'); }} 
            className="w-full flex items-center px-2.5 py-1.5 md:px-2 md:py-1 text-slate-400 hover:text-white hover:bg-slate-800 rounded transition-colors text-[10px] font-bold uppercase tracking-wider"
          >
            <span className="mr-2 opacity-70 text-sm md:text-xs">🛠️</span> IT Support
          </button>
          <button 
            onClick={handleLogout}
            className="w-full flex items-center px-2.5 py-1.5 md:px-2 md:py-1 text-red-400/80 hover:text-red-300 hover:bg-slate-800 rounded transition-colors text-[10px] font-bold uppercase tracking-wider cursor-pointer"
          >
            <span className="mr-2 opacity-70 text-sm md:text-xs">🚪</span> Logout
          </button>
        </div>
      </div>

{/* --- IT SUPPORT MODAL --- */}
      {showSupportModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[100] flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-sm overflow-hidden border border-slate-200 animate-slide-in-right">
            
            {/* Modal Header */}
            <div className="bg-slate-900 p-5 border-b border-slate-800 flex justify-between items-center text-white">
              <div>
                <h3 className="font-bold uppercase tracking-wider text-sm">Contact Developer</h3>
                <p className="text-[9px] text-slate-400 uppercase tracking-widest mt-0.5">Listowel Owusu (Delords Workspace) </p>
              </div>
              <button onClick={() => setShowSupportModal(false)} className="text-slate-400 hover:text-white text-lg transition-colors">✕</button>
            </div>
            
            <div className="p-6">
              <p className="text-[10px] text-slate-600 mb-5 text-center leading-relaxed">
                Need assistance, a custom database, or enterprise software deployment? Connect with Listowel Owusu.
              </p>
              
              {/* Primary Contacts */}
              <div className="space-y-3 mb-5">
                <a href="https://wa.me/233246317831" target="_blank" rel="noreferrer" className="flex items-center p-3 rounded-xl border border-slate-200 hover:border-emerald-500 hover:bg-emerald-50 transition-all group shadow-sm">
                  <span className="text-xl mr-3 group-hover:scale-110 transition-transform">💬</span>
                  <div>
                    <div className="text-[10px] font-bold text-slate-800 uppercase tracking-wider">WhatsApp Direct</div>
                    <div className="text-[9px] font-mono text-emerald-600 mt-0.5">+233 24 631 7831</div>
                  </div>
                </a>
                
                <div className="grid grid-cols-2 gap-3">
                  <a href="tel:+233246317831" className="flex flex-col items-center justify-center p-3 rounded-xl border border-slate-200 hover:border-indigo-500 hover:bg-indigo-50 transition-all group shadow-sm text-center">
                    <span className="text-lg mb-1 group-hover:scale-110 transition-transform">📞</span>
                    <div className="text-[9px] font-bold text-slate-800 uppercase tracking-wider">Phone Call</div>
                  </a>
                  <a href="mailto:listowelowusu05@gmail.com" className="flex flex-col items-center justify-center p-3 rounded-xl border border-slate-200 hover:border-orange-500 hover:bg-orange-50 transition-all group shadow-sm text-center">
                    <span className="text-lg mb-1 group-hover:scale-110 transition-transform">✉️</span>
                    <div className="text-[9px] font-bold text-slate-800 uppercase tracking-wider">Email Support</div>
                  </a>
                </div>
              </div>

              {/* Minimalist Divider */}
              <div className="flex items-center justify-center space-x-2 mb-4">
                <div className="h-px bg-slate-100 w-full"></div>
                <span className="text-[7px] font-bold text-slate-400 uppercase tracking-widest whitespace-nowrap">Developer Profile</span>
                <div className="h-px bg-slate-100 w-full"></div>
              </div>

              {/* Developer Links (Pill Buttons) */}
              <div className="flex flex-wrap gap-2 justify-center">
                <a href="https://listowel.delofy.com/" target="_blank" rel="noreferrer" className="flex items-center px-3 py-2 bg-slate-50 border border-slate-200 hover:border-slate-300 hover:bg-slate-100 text-slate-700 rounded-lg text-[8px] font-bold uppercase tracking-wider transition-colors shadow-sm">
                  <span className="mr-1.5 text-xs">🌐</span> Portfolio
                </a>
                <a href="https://www.linkedin.com/in/listowel-owusu-47b905249/" target="_blank" rel="noreferrer" className="flex items-center px-3 py-2 bg-slate-50 border border-slate-200 hover:border-blue-300 hover:bg-blue-50 text-slate-700 rounded-lg text-[8px] font-bold uppercase tracking-wider transition-colors shadow-sm">
                  <span className="mr-1.5 text-blue-600 text-xs">in</span> LinkedIn
                </a>
                <a href="https://github.com/listowel05" target="_blank" rel="noreferrer" className="flex items-center px-3 py-2 bg-slate-50 border border-slate-200 hover:border-slate-400 hover:bg-slate-100 text-slate-700 rounded-lg text-[8px] font-bold uppercase tracking-wider transition-colors shadow-sm">
                  <span className="mr-1.5 text-xs">💻</span> GitHub
                </a>
              </div>

            </div>
          </div>
        </div>
      )}
    </>
  );
}

export default Sidebar;