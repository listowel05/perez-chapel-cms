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
      
      // Filter: Only track deliberate button clicks and link navigations
      if (!['button', 'a'].includes(tag)) return;

      let elementName = target.innerText || target.value || target.name || target.id || "System Action";
      
      // Clean up the text
      elementName = elementName.toString().replace(/[\u{1F600}-\u{1F6FF}\u{1F300}-\u{1F5FF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}]/gu, '').trim().substring(0, 35);
      if (!elementName) elementName = "Interface Icon";

      // THE FIX: Do not log anything related to the Change Tracker itself!
      if (elementName.toLowerCase().includes('change tracker') || elementName.toLowerCase().includes('flush logs') || elementName.toLowerCase().includes('delete')) {
         return; 
      }

      // We don't need to log basic sidebar navigation clicks here, because the Sidebar already logs them specifically.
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
  // ------------------------------------------------

  return (
    <Router>
      <DemoBanner />
      <Routes>
        <Route path="/" element={<Navigate to="/login" replace />} />
        
        <Route path="/login" element={<Login />} />
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/members" element={<MemberDirectory />} />
        <Route path="/soul-winning" element={<SoulWinning />} />
        <Route path="/eagles-arena" element={<EaglesArena />} />
        <Route path="/attendance" element={<AttendanceLogs />} />
        <Route path="/check-in" element={<CheckInUI />} />
        <Route path="/finances" element={<FinancialLedger />} />
        <Route path="/prayer" element={<PrayerTracker />} />
        <Route path="/analytics" element={<GrowthAnalytics />} />
        <Route path="/settings" element={<RolesAndSettings />} />
        <Route path="/changes" element={<ChangeTracker />} />
        <Route path="/bible" element={<BibleReader />} />
      </Routes>
    </Router>
  );
}

export default App;