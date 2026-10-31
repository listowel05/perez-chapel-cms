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
const ProtectedRoute = ({ children }) => {
  const token = localStorage.getItem('kht_token');
  if (!token) {
    return <Navigate to="/login" replace />;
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
        <Route path="/members" element={<ProtectedRoute><MemberDirectory /></ProtectedRoute>} />
        <Route path="/soul-winning" element={<ProtectedRoute><SoulWinning /></ProtectedRoute>} />
        <Route path="/eagles-arena" element={<ProtectedRoute><EaglesArena /></ProtectedRoute>} />
        <Route path="/attendance" element={<ProtectedRoute><AttendanceLogs /></ProtectedRoute>} />
        <Route path="/finances" element={<ProtectedRoute><FinancialLedger /></ProtectedRoute>} />
        <Route path="/prayer" element={<ProtectedRoute><PrayerTracker /></ProtectedRoute>} />
        <Route path="/analytics" element={<ProtectedRoute><GrowthAnalytics /></ProtectedRoute>} />
        <Route path="/settings" element={<ProtectedRoute><RolesAndSettings /></ProtectedRoute>} />
        <Route path="/changes" element={<ProtectedRoute><ChangeTracker /></ProtectedRoute>} />
        <Route path="/bible" element={<ProtectedRoute><BibleReader /></ProtectedRoute>} />
      </Routes>
    </Router>
  );
}

export default App;