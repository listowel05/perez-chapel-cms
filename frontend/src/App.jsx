// Force Vercel Update 3
import { useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import MemberDirectory from './pages/MemberDirectory';
import SoulWinning from './pages/SoulWinning';
import EaglesArena from './pages/EaglesArena';
import AttendanceLogs from './pages/AttendanceLogs';
import CheckInUI from './pages/CheckInUI';
import FinancialLedger from './pages/FinancialLedger';
import PrayerTracker from './pages/PrayerTracker';
import GrowthAnalytics from './pages/GrowthAnalytics';
import RolesAndSettings from './pages/RolesAndSettings';
import ChangeTracker from "./pages/ChangeTracker";
import BibleReader from "./components/BibleReader";
import DemoBanner from './components/DemoBanner';

// --- ACTIVE PUBLIC PAGES ---
import PublicRegistration from './pages/PublicRegistration';
import PublicProfile from './pages/PublicProfile';

// --- THE SECURITY BOUNCER ---
// 🛡️ Reads the data (role, expiry date) out of the login token. Returns null for a missing or broken token.
const getTokenPayload = (token) => {
  if (!token) return null;
  try {
    const data = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
    return data && typeof data === 'object' ? data : null;
  } catch (error) {
    return null;
  }
};

// 🎭 DEMO DEPLOYMENT ONLY: when VITE_DEMO_MODE=true the in-browser mock server hands out a fake
// "demo-token-..." instead of a real signed token. On the live site this flag is not set, so the
// fake token is never accepted there.
const isDemoToken = (token) =>
  import.meta.env.VITE_DEMO_MODE === 'true' && typeof token === 'string' && token.startsWith('demo-token-');

// A missing, broken or expired token = NOT logged in.
const isTokenValid = (token) => {
  if (isDemoToken(token)) return true;
  const payload = getTokenPayload(token);
  return !!payload && (!payload.exp || payload.exp * 1000 > Date.now());
};

// 🛡️ Same rule as the sidebar: Super Admin (IT) opens everything; every other role needs
// the matching permission switched on in Roles & Settings.
const hasRoutePermission = (token, permKey) => {
  let role = null;
  if (isDemoToken(token)) {
    // the demo token carries no role, so use the role the demo login saved in the session
    try { role = JSON.parse(localStorage.getItem('kht_active_session')).role; } catch (error) { role = null; }
  } else {
    const payload = getTokenPayload(token);
    role = payload ? payload.role : null;
  }
  if (role === "Super Admin (IT)") return true;
  try {
    const perms = JSON.parse(localStorage.getItem('kht_permissions_db_v5')) || {};
    return !!(perms[role] && perms[role][permKey]);
  } catch (error) {
    return false;
  }
};

const ProtectedRoute = ({ children, permKey }) => {
  const token = localStorage.getItem('kht_token');
  const session = localStorage.getItem('kht_active_session');

  // 🛡️ A login only counts when BOTH the session and an unexpired token exist.
  // (Before, any leftover token - even an expired or half-cleared one - was enough to walk in.)
  if (!session || !isTokenValid(token)) {
    localStorage.removeItem('kht_token');
    localStorage.removeItem('kht_active_session');
    return <Navigate to="/login" replace />;
  }

  // 🛡️ THE FIX: logged in is not enough - this role must also have access to THIS page.
  // Typing a URL like /settings no longer bypasses the permissions the sidebar already enforces.
  if (permKey && !hasRoutePermission(token, permKey)) {
    return <Navigate to="/dashboard" replace />;
  }
  return children;
};

function App() {

  // --- THE INVISIBLE GLOBAL TELEMETRY ENGINE (REFINED) ---
  useEffect(() => {
    const handleGlobalClick = (e) => {
      const sessionStr = localStorage.getItem('kht_active_session');
      let user = "System Boot / Anonymous";
      let role = "Unknown";
      
      if (sessionStr) {
        try {
          const session = JSON.parse(sessionStr);
          user = session.name || "System User";
          role = session.role || "Member";
        } catch (err) {
           console.error("Telemetry failed to parse session.");
        }
      }

      let target = e.target;
      const actionableElement = target.closest('button, a, input[type="submit"]');
      if (actionableElement) {
         target = actionableElement;
      }

      const tag = target.tagName.toLowerCase();
      if (!['button', 'a'].includes(tag)) return;

      let elementName = target.innerText || target.value || target.name || target.id || "System Action";
      elementName = elementName.toString().replace(/[\u{1F600}-\u{1F6FF}\u{1F300}-\u{1F5FF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}]/gu, '').trim().substring(0, 35);
      if (!elementName) elementName = "Interface Icon";

      if (elementName.toLowerCase().includes('change tracker') || elementName.toLowerCase().includes('flush logs') || elementName.toLowerCase().includes('delete')) {
         return; 
      }

      if (tag === 'a' && target.closest('nav')) return;

      const newClickLog = {
         id: Date.now(),
         user,
         role,
         elementName,
      };

      try {
         const clicks = JSON.parse(localStorage.getItem('kht_interaction_logs')) || [];
         clicks.push(newClickLog);
         if (clicks.length > 200) clicks.shift();
         localStorage.setItem('kht_interaction_logs', JSON.stringify(clicks));
      } catch (err) {
         console.error("Telemetry database locked or full.", err);
      }
    };

    document.addEventListener('click', handleGlobalClick);
    return () => {
      document.removeEventListener('click', handleGlobalClick);
    };
  }, []);

  return (
    <Router>
      <DemoBanner />
      <Routes>
        {/* --- PUBLIC ROUTES --- */}
        <Route path="/" element={<Navigate to="/login" replace />} />
        <Route path="/login" element={<Login />} />
        
        {/* Smart Public Registration (handles directory, eagles-arena, and soul-winning automatically) */}
        <Route path="/join/directory" element={<PublicRegistration />} />
        <Route path="/join/eagles-arena" element={<PublicRegistration />} />
        <Route path="/join/soul-winning" element={<PublicRegistration />} />
        
        {/* Magic Profile Link (View & Edit with Pending Approval queue) */}
        <Route path="/profile/:id" element={<PublicProfile />} />
        
        {/* Kiosks & Check-ins */}
        <Route path="/check-in" element={<CheckInUI />} /> 
        <Route path="/attendance/eagles-arena" element={<CheckInUI />} />
        <Route path="/prayer-furnace" element={<PrayerTracker />} />
        <Route path="/prayer-request" element={<PrayerTracker />} />
        <Route path="/give" element={<FinancialLedger />} />
        
        {/* --- PROTECTED ROUTES --- */}
        <Route path="/dashboard" element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />
        <Route path="/members" element={<ProtectedRoute permKey="viewDirectory"><MemberDirectory /></ProtectedRoute>} />
        <Route path="/soul-winning" element={<ProtectedRoute permKey="viewSoulWinning"><SoulWinning /></ProtectedRoute>} />
        <Route path="/eagles-arena" element={<ProtectedRoute permKey="viewEaglesArena"><EaglesArena /></ProtectedRoute>} />
        <Route path="/attendance" element={<ProtectedRoute permKey="viewAttendance"><AttendanceLogs /></ProtectedRoute>} />
        <Route path="/finances" element={<ProtectedRoute permKey="viewFinance"><FinancialLedger /></ProtectedRoute>} />
        <Route path="/prayer" element={<ProtectedRoute permKey="viewPrayer"><PrayerTracker /></ProtectedRoute>} />
        <Route path="/analytics" element={<ProtectedRoute permKey="viewAnalytics"><GrowthAnalytics /></ProtectedRoute>} />
        <Route path="/settings" element={<ProtectedRoute permKey="manageRoles"><RolesAndSettings /></ProtectedRoute>} />
        <Route path="/changes" element={<ProtectedRoute permKey="viewTracker"><ChangeTracker /></ProtectedRoute>} />
        <Route path="/bible" element={<ProtectedRoute permKey="viewBible"><BibleReader /></ProtectedRoute>} />
      </Routes>
    </Router>
  );
}

export default App;