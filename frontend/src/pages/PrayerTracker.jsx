import { useState, useEffect, useRef } from 'react';
import Sidebar from '../components/Sidebar';
import FloatingAI from '../components/FloatingAI';

const prayerQuotes = [
  '"Prayer does not fit us for the greater work; prayer is the greater work." – Oswald Chambers',
  'Scripture: "Pray without ceasing." - 1 Thessalonians 5:17',
  '"The true breath of the spiritual life is prayer." – E.M. Bounds',
  'Scripture: "The effectual fervent prayer of a righteous man availeth much." - James 5:16',
  '"To get nations back on their feet, we must first get down on our knees." – Billy Graham',
  'Fact: Consistent prayer physically rewires the brain to reduce anxiety and increase focus.',
  'Scripture: "Call unto me, and I will answer thee, and show thee great and mighty things." - Jeremiah 33:3',
  '"When you feel like praying less, that is when you need to pray most." – Unknown',
  'Scripture: "But when you pray, go into your room, close the door and pray to your Father, who is unseen." - Matthew 6:6',
  'Scripture: "Devote yourselves to prayer, being watchful and thankful." - Colossians 4:2',
  '"Is prayer your steering wheel or your spare tire?" – Corrie ten Boom',
  'Scripture: "Rejoice always, pray continually, give thanks in all circumstances." - 1 Thessalonians 5:16-18'
];

function PrayerTracker() {
  const [phoneInput, setPhoneInput] = useState('');
  const [verifiedMember, setVerifiedMember] = useState(null);
  const [allMembers, setAllMembers] = useState([]);
  const [verificationError, setVerificationError] = useState('');
  
  const [isPraying, setIsPraying] = useState(false);
  const [timeElapsed, setTimeElapsed] = useState(0); 
  const [startTime, setStartTime] = useState(null);
  const [quoteIndex, setQuoteIndex] = useState(0);
  
  const [showShareModal, setShowShareModal] = useState(false);
  const [showQRModal, setShowQRModal] = useState(false);
  
  const [showPrayerRequestsModal, setShowPrayerRequestsModal] = useState(false);
  const [showRequestShare, setShowRequestShare] = useState(false);
  
  const [linkCopied, setLinkCopied] = useState('');

  const [filterStartDate, setFilterStartDate] = useState('');
  const [filterEndDate, setFilterEndDate] = useState('');
  const [ledgerSearch, setLedgerSearch] = useState('');

  // 🛡️ Synchronous State Initialization totally bypasses the split-second render trap!
  const [isPublicView, setIsPublicView] = useState(() => !localStorage.getItem('kht_token'));
  
  const [userPermissions, setUserPermissions] = useState(() => {
    const sessionStr = localStorage.getItem('kht_active_session');
    const session = sessionStr ? JSON.parse(sessionStr) : { role: "Member" };
    const allPerms = JSON.parse(localStorage.getItem('kht_permissions_db_v5')) || {};
    const perms = allPerms[session.role] || { canDelete: false, canShareQR: false, canViewPrayerRequests: false };
    return { ...perms, isSuperAdmin: session.role === 'Super Admin (IT)' };
  });
  
  const prayerLinkUrl = `${window.location.origin}/prayer-furnace`;
  const qrImageUrl = `https://api.qrserver.com/v1/create-qr-code/?size=500x500&data=${encodeURIComponent(prayerLinkUrl)}`;
  
  const prayerRequestLinkUrl = `${window.location.origin}/prayer-request`;
  const requestQrImageUrl = `https://api.qrserver.com/v1/create-qr-code/?size=500x500&data=${encodeURIComponent(prayerRequestLinkUrl)}`;

  const timerRef = useRef(null);
  const quoteTimerRef = useRef(null);

  const [prayerLogs, setPrayerLogs] = useState([]);
  const [publicLeaderboard, setPublicLeaderboard] = useState([]); // 🛡️ NEW: Secure Public State
  const [isLoading, setIsLoading] = useState(true);

  const fetchData = async () => {
    const token = localStorage.getItem('kht_token');
    
    // 🛡️ THE FIX: Public users NEVER hit the main prayer database. They only ping the secure Top 10 endpoint!
    if (!token) {
        try {
           const res = await fetch('https://kht-backend.onrender.com/api/v1/prayer/leaderboard');
           if (res.ok) {
              const data = await res.json();
              setPublicLeaderboard(data);
           }
        } catch (e) {
           console.error("Failed to fetch public leaderboard");
        } finally {
           setIsLoading(false);
        }
        return; 
    }
    
    const headers = { 'Authorization': `Bearer ${token}` };

    try {
      const prayerRes = await fetch('https://kht-backend.onrender.com/api/v1/prayer', { headers });
      if (prayerRes.ok) {
        const data = await prayerRes.json();
        const formattedLogs = data.map(l => ({
           id: l.id,
           staff: l.staff,
           role: l.role,
           date: l.date,
           startTime: l.start_time,
           endTime: l.end_time,
           duration: l.duration,
           intensity: l.intensity,
           focus: l.role 
        }));
        setPrayerLogs(formattedLogs);
      }

      const [memRes, soulRes, eaRes] = await Promise.all([
        fetch('https://kht-backend.onrender.com/api/v1/members', { headers }),
        fetch('https://kht-backend.onrender.com/api/v1/souls', { headers }),
        fetch('https://kht-backend.onrender.com/api/v1/eagles', { headers })
      ]);

      let combined = [];
      if (memRes.ok) combined = [...combined, ...(await memRes.json()).map(m => ({ ...m, firstName: m.first_name, lastName: m.last_name }))];
      if (soulRes.ok) combined = [...combined, ...(await soulRes.json()).map(s => ({ ...s, firstName: s.first_name, lastName: s.last_name }))];
      if (eaRes.ok) combined = [...combined, ...(await eaRes.json()).map(e => ({ ...e, firstName: e.first_name, lastName: e.last_name }))];
      
      setAllMembers(combined);

    } catch (error) {
      console.error("FastAPI Sync Failed", error);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  useEffect(() => {
    if (isPraying) {
      timerRef.current = setInterval(() => {
        setTimeElapsed(prev => prev + 1);
      }, 1000);
      
      quoteTimerRef.current = setInterval(() => {
        setQuoteIndex(prev => (prev + 1) % prayerQuotes.length);
      }, 15000);
    } else {
      clearInterval(timerRef.current);
      clearInterval(quoteTimerRef.current);
    }
    
    return () => {
      clearInterval(timerRef.current);
      clearInterval(quoteTimerRef.current);
    };
  }, [isPraying]);

  const normalizePhone = (phone) => {
    if (!phone) return "";
    let cleaned = String(phone).replace(/\D/g, ''); 
    if (cleaned.startsWith('233')) return cleaned.substring(3);
    if (cleaned.startsWith('0')) return cleaned.substring(1);
    return cleaned;
  };

  const handleVerify = async (e) => {
    e.preventDefault();
    setVerificationError('');
    
    const searchPhone = normalizePhone(phoneInput);
    if (searchPhone.length < 5) {
      setVerificationError('Please enter a valid phone number.');
      return;
    }

    setIsLoading(true);
    try {
        const res = await fetch(`https://kht-backend.onrender.com/api/v1/public/verify-phone/${searchPhone}`);
        if (res.ok) {
            const data = await res.json();
            if (data.found) {
                setVerifiedMember(data);
            } else {
                setVerificationError("Number not found in directory. Please register first.");
            }
        } else {
            setVerificationError("Server error verifying identity.");
        }
    } catch (err) {
        setVerificationError("Verification failed. Server offline.");
    } finally {
        setIsLoading(false);
    }
  };

  const handleStartPrayer = () => {
    setStartTime(new Date());
    setIsPraying(true);
  };

  const handleEndPrayer = async () => {
    const endTime = new Date();
    const durationMins = Math.floor(timeElapsed / 60);
    const durationSecs = timeElapsed % 60;
    
    let intensity = "🕯️ Igniting";
    if (durationMins >= 15) intensity = "⚡ Burning";
    if (durationMins >= 30) intensity = "🔥 Blazing";
    if (durationMins >= 60) intensity = "🌋 Furnace Level";

    const payload = {
      staff: `${verifiedMember.firstName} ${verifiedMember.lastName}`,
      role: verifiedMember.role || "Member",
      date: startTime.toISOString().split('T')[0],
      start_time: startTime.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }),
      end_time: endTime.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }),
      duration: durationMins > 60 ? `${Math.floor(durationMins/60)}h ${durationMins%60}m` : `${durationMins}m ${durationSecs}s`,
      intensity: intensity
    };

    const token = localStorage.getItem('kht_token');
    
    const headers = { 'Content-Type': 'application/json' };
    if (token) headers['Authorization'] = `Bearer ${token}`;

    try {
      const response = await fetch('https://kht-backend.onrender.com/api/v1/prayer', {
         method: 'POST', 
         headers: headers, 
         body: JSON.stringify(payload)
      });
      if (response.ok) {
         fetchData(); // Will refresh public leaderboard or private logs accordingly!
      } else {
         alert("Failed to save prayer session to database.");
      }
    } catch (error) {
      alert("Server Offline.");
    }

    setIsPraying(false);
    setTimeElapsed(0);
    setStartTime(null);
    setVerifiedMember(null);
    setPhoneInput('');
  };

  const handleDelete = async (idToDelete) => {
    if (!userPermissions.canDelete) return alert("Access Denied.");
    
    if (window.confirm("CRITICAL WARNING: Are you sure you want to permanently delete this log? This action will completely erase the record from the secure database.")) {
      const token = localStorage.getItem('kht_token');
      try {
        const response = await fetch(`https://kht-backend.onrender.com/api/v1/prayer/${idToDelete}`, {
          method: 'DELETE',
          headers: token ? { 'Authorization': `Bearer ${token}` } : {}
        });
        
        if (response.ok) {
          setPrayerLogs(prayerLogs.filter(log => log.id !== idToDelete));
        } else {
          const errorData = await response.json();
          alert(`Failed to delete: ${errorData.detail}`);
        }
      } catch (error) {
        alert("Server Offline: Could not reach the FastAPI database.");
      }
    }
  };

  const handleCopy = (text, type) => {
    navigator.clipboard.writeText(text);
    setLinkCopied(type);
    setTimeout(() => setLinkCopied(''), 2000);
  };

  const downloadQRCode = async (url, filename) => {
    try {
      const response = await fetch(url);
      const blob = await response.blob();
      const objUrl = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = objUrl;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } catch (err) { console.error("Error downloading QR Code", err); }
  };

  const formatTime = (totalSeconds) => {
    const hours = Math.floor(totalSeconds / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;
    return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
  };

  const getTheme = () => {
    const mins = Math.floor(timeElapsed / 60);
    if (mins >= 60) return { bg: 'bg-black', text: 'text-red-500', border: 'border-red-600', shadow: 'shadow-red-600/50', label: '🌋 Furnace Level' };
    if (mins >= 30) return { bg: 'bg-gradient-to-br from-orange-600 to-red-600', text: 'text-white', border: 'border-orange-500', shadow: 'shadow-orange-500/50', label: '🔥 Blazing Fire' };
    if (mins >= 15) return { bg: 'bg-gradient-to-br from-amber-500 to-orange-500', text: 'text-white', border: 'border-amber-400', shadow: 'shadow-amber-500/50', label: '⚡ Burning' };
    return { bg: 'bg-gradient-to-br from-slate-800 to-indigo-900', text: 'text-white', border: 'border-indigo-500', shadow: 'shadow-indigo-500/50', label: '🕯️ Igniting Altar' };
  };

  const currentTheme = getTheme();

  const shiftLogs = prayerLogs.filter(log => log.intensity !== "Eagle Request");
  const prayerRequestLogs = prayerLogs.filter(log => log.intensity === "Eagle Request");

  const parseDurationToSeconds = (durStr) => {
    if (!durStr) return 0;
    let totalSecs = 0;
    const hMatch = durStr.match(/(\d+)h/);
    const mMatch = durStr.match(/(\d+)m/);
    const sMatch = durStr.match(/(\d+)s/);
    if (hMatch) totalSecs += parseInt(hMatch[1]) * 3600;
    if (mMatch) totalSecs += parseInt(mMatch[1]) * 60;
    if (sMatch) totalSecs += parseInt(sMatch[1]);
    return totalSecs;
  };

  const formatSecondsToReadable = (totalSecs) => {
    const h = Math.floor(totalSecs / 3600);
    const m = Math.floor((totalSecs % 3600) / 60);
    const s = totalSecs % 60;
    if (h > 0) return `${h}h ${m}m`;
    if (m > 0) return `${m}m ${s}s`;
    return `${s}s`;
  };

  // 🛡️ ADMIN ONLY: Calculates internal leaderboard from the massive downloaded database
  const adminWarriorStats = {};
  shiftLogs.forEach(log => {
     if (!adminWarriorStats[log.staff]) adminWarriorStats[log.staff] = { name: log.staff, totalSeconds: 0 };
     adminWarriorStats[log.staff].totalSeconds += parseDurationToSeconds(log.duration);
  });
  const adminLeaderboard = Object.values(adminWarriorStats).sort((a,b) => b.totalSeconds - a.totalSeconds).slice(0, 10);

  // 🛡️ SECURE SWITCH: Chooses between the backend's safe Top 10 or the Admin's internal calculation
  const displayLeaderboard = isPublicView ? publicLeaderboard : adminLeaderboard;

  const searchPhoneStr = normalizePhone(ledgerSearch);
  const isSearchingPhone = searchPhoneStr.length > 2;
  let resolvedSearchName = ledgerSearch; 
  
  const directoryMatches = allMembers.filter(m => {
    const dbPhone = normalizePhone(m.phone);
    const dbWhatsapp = normalizePhone(m.whatsapp);
    const nameMatch = (m.firstName + " " + m.lastName).toLowerCase().includes(ledgerSearch.toLowerCase());
    const phoneMatch = isSearchingPhone && (dbPhone.includes(searchPhoneStr) || dbWhatsapp.includes(searchPhoneStr));
    return nameMatch || phoneMatch;
  });

  if (isSearchingPhone && directoryMatches.length > 0) {
     resolvedSearchName = `${directoryMatches[0].firstName} ${directoryMatches[0].lastName}`;
  }

  const matchedNamesLower = directoryMatches.map(m => `${m.firstName} ${m.lastName}`.toLowerCase());

  const filteredLogs = shiftLogs.filter(log => {
     if (filterStartDate && new Date(log.date) < new Date(filterStartDate)) return false;
     if (filterEndDate && new Date(log.date) > new Date(filterEndDate)) return false;
     
     if (ledgerSearch) {
       const directNameMatch = log.staff.toLowerCase().includes(ledgerSearch.toLowerCase());
       const directoryMatch = matchedNamesLower.some(name => log.staff.toLowerCase() === name);
       if (!directNameMatch && !directoryMatch) return false;
     }
     
     return true;
  });

  const totalFilteredSeconds = filteredLogs.reduce((acc, log) => acc + parseDurationToSeconds(log.duration), 0);

  const aiContext = {
    pageTitle: "Global Prayer Furnace",
    stats: {
      totalLogs: shiftLogs.length,
      pendingRequests: prayerRequestLogs.length,
      totalFilteredTime: formatSecondsToReadable(totalFilteredSeconds),
      isPrayingNow: isPraying
    },
    filters: { filterStartDate, filterEndDate, ledgerSearch },
    leaderboard: adminLeaderboard.map(l => ({ name: l.name, timeLogged: formatSecondsToReadable(l.totalSeconds) })),
    recentLogs: [...filteredLogs].slice(0, 100).map(l => ({ name: l.staff, role: l.role, date: l.date, duration: l.duration, intensity: l.intensity }))
  };

  return (
    <div className="flex min-h-screen bg-slate-50 relative font-sans text-slate-800">
      
      {!isPublicView && <Sidebar />}

      <div className={`flex-1 min-w-0 md:min-w-[auto] p-3 pb-24 md:p-6 h-screen overflow-y-auto ${isPublicView ? 'max-w-5xl mx-auto' : ''}`}>
        
        <div className="flex flex-col gap-3 md:gap-0 md:flex-row md:justify-between md:items-end mb-4 border-b border-slate-200 pb-3">
          <div className="flex items-center space-x-3">
            {isPublicView && (
               <img src="/pcikhtobuasi.png" alt="Church Logo" className="h-10 w-10 object-contain hidden md:block" />
            )}
            <div>
              <h1 className="text-xl font-bold text-slate-800 leading-tight">PCI Kingdom Hill Temple Obuasi</h1>
              <p className="text-[10px] text-indigo-600 uppercase tracking-widest mt-0.5 font-bold">
                 {isLoading ? "🔌 CONNECTING TO PRAYER DATABASE..." : "GLOBAL PRAYER SESSION RECORD - Engineered by Listowel"}
              </p>
            </div>
          </div>
          
          <div className="flex flex-wrap items-center gap-2 w-full md:w-auto">
            
            {!isPublicView && (userPermissions.canViewPrayerRequests || userPermissions.isSuperAdmin) && (
               <button onClick={() => setShowPrayerRequestsModal(true)} className="flex-1 md:flex-initial justify-center px-3 py-1.5 bg-purple-100 text-purple-700 border border-purple-200 rounded hover:bg-purple-200 transition-colors text-[9px] md:text-[10px] font-bold uppercase tracking-wider shadow-sm flex items-center">
                 <span className="mr-1 relative">
                   🙏
                   {prayerRequestLogs.length > 0 && (
                      <span className="absolute -top-1 -right-1 flex h-2 w-2">
                        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>
                        <span className="relative inline-flex rounded-full h-2 w-2 bg-red-500"></span>
                      </span>
                   )}
                 </span>
                 View Requests ({prayerRequestLogs.length})
               </button>
            )}

            <button onClick={() => window.open('/bible', '_blank')} className="flex-1 md:flex-initial justify-center px-3 py-1.5 bg-blue-100 text-blue-700 border border-blue-200 rounded hover:bg-blue-200 transition-colors text-[9px] md:text-[10px] font-bold uppercase tracking-wider shadow-sm flex items-center">
              <span className="mr-1">📖</span> Open Bible
            </button>
            
            {(userPermissions.canShareQR || isPublicView) && (
              <>
                <button onClick={() => setShowShareModal(true)} className="flex-1 md:flex-initial justify-center px-3 py-1.5 bg-white border border-slate-300 text-slate-700 rounded hover:bg-slate-50 transition-colors text-[9px] md:text-[10px] font-bold uppercase tracking-wider shadow-sm flex items-center">
                  <span className="mr-1">🔗</span> Link
                </button>
                <button onClick={() => setShowQRModal(true)} className="flex-1 md:flex-initial justify-center px-3 py-1.5 bg-indigo-600 text-white rounded hover:bg-indigo-700 transition-colors text-[9px] md:text-[10px] font-bold uppercase tracking-wider shadow-sm flex items-center">
                  <span className="mr-1">📱</span> QR
                </button>
              </>
            )}
          </div>
        </div>

        <div className={`w-full rounded-xl p-5 md:p-8 mb-6 border-2 transition-all duration-1000 ease-in-out shadow-lg ${currentTheme.bg} ${currentTheme.border} ${currentTheme.shadow} relative overflow-hidden`}>
          
          {isPraying && (
            <div className="absolute inset-0 flex justify-center items-center opacity-20 pointer-events-none">
               <div className="w-64 h-64 bg-white rounded-full mix-blend-overlay filter blur-3xl animate-pulse"></div>
            </div>
          )}

          <div className="relative z-10 flex flex-col items-center text-center">
            
            {!isPraying ? (
              <div className="w-full max-w-sm bg-white/10 backdrop-blur-md p-5 rounded-lg border border-white/20">
                <h2 className="text-lg font-bold text-white mb-1">Enter the Furnace</h2>
                
                {!verifiedMember ? (
                  <form onSubmit={handleVerify}>
                    <p className="text-[11px] text-white/70 mb-4">Verify your identity to log your session.</p>
                    <input 
                      required 
                      type="tel" 
                      placeholder="Type Phone Number..." 
                      value={phoneInput}
                      onChange={(e) => setPhoneInput(e.target.value)}
                      className="w-full text-center bg-white/90 text-slate-800 rounded p-2 text-sm font-bold outline-none focus:ring-2 focus:ring-indigo-400 mb-2 placeholder-slate-400" 
                    />
                    {verificationError && <p className="text-[10px] text-red-300 font-bold mb-2">{verificationError}</p>}
                    <button type="submit" disabled={isLoading} className="w-full bg-indigo-500 hover:bg-indigo-400 text-white py-2.5 rounded font-bold uppercase tracking-widest transition-all shadow-sm text-xs mt-2 disabled:bg-slate-400">
                      {isLoading ? "Syncing Network..." : "Verify Identity"}
                    </button>
                  </form>
                ) : (
                  <div className="animate-fade-in text-center space-y-3">
                     <div className="mx-auto h-12 w-12 rounded-full bg-emerald-400 flex items-center justify-center text-xl border-2 border-white shadow-sm text-white">✓</div>
                     <div>
                       <p className="text-[9px] text-emerald-300 font-bold uppercase tracking-widest">Verified</p>
                       <h3 className="text-lg font-bold text-white leading-tight">{verifiedMember.firstName} {verifiedMember.lastName}</h3>
                       <p className="text-[10px] text-indigo-200 mt-0.5">{verifiedMember.role || "Member"}</p>
                     </div>
                     <button onClick={handleStartPrayer} className="w-full bg-orange-500 hover:bg-orange-400 text-white py-3 rounded-lg font-black uppercase tracking-widest transition-all shadow-sm transform hover:scale-105 mt-1 text-xs">
                        START PRAYER TIMER
                     </button>
                     <button onClick={() => {setVerifiedMember(null); setPhoneInput(''); setVerificationError('');}} className="text-[9px] text-white/50 hover:text-white uppercase tracking-wider block mx-auto mt-2">
                        Not you? Cancel.
                     </button>
                  </div>
                )}
              </div>
            ) : (
              <div className="space-y-4 max-w-xl mx-auto w-full">
                <span className="inline-block bg-white/20 backdrop-blur-sm border border-white/30 text-white px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-widest shadow-sm">
                  {currentTheme.label}
                </span>
                
                <div className={`text-6xl md:text-8xl font-black tabular-nums tracking-tighter ${currentTheme.text} drop-shadow-lg`}>
                  {formatTime(timeElapsed)}
                </div>

                <div className="h-16 max-w-lg mx-auto flex items-center justify-center mb-2">
                  <p className="text-[10px] md:text-sm text-white/90 italic font-medium animate-fade-in text-center px-2 md:px-4 leading-relaxed">
                    {prayerQuotes[quoteIndex]}
                  </p>
                </div>

                <button 
                  onClick={handleEndPrayer}
                  className="mt-4 bg-white/10 hover:bg-white/20 border border-white/50 text-white px-6 py-2 rounded-full font-bold uppercase tracking-widest transition-all backdrop-blur-sm text-[10px]"
                >
                  End Session & Log
                </button>
                
                <div className="mt-6 pt-4 border-t border-white/10 flex flex-col items-center opacity-75">
                   <p className="text-[9px] text-red-300 font-bold uppercase tracking-widest mb-1">⚠️ System Accountability Protocol</p>
                   <p className="text-[9px] text-white/60 italic max-w-sm mb-1">"Do not be deceived: God cannot be mocked. A man reaps what he sows." - Galatians 6:7</p>
                   <p className="text-[8px] text-white/50 max-w-md hidden md:block">Do not leave this timer running falsely to artificially boost your rank. The Lord's eyes are everywhere, keeping watch on the wicked and the good (Proverbs 15:3).</p>
                </div>
              </div>
            )}
            
          </div>
        </div>

        {/* 🛡️ VISIBLE TO PUBLIC: Secure Top 10 Leaderboard fetched directly from the new safe endpoint! */}
        <div className="mb-6">
           <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider mb-3">Top Prayer Warriors (All-Time)</h3>
           <div className="flex overflow-x-auto md:grid md:grid-cols-5 gap-3 pb-2 md:pb-0 snap-x">
              {isLoading ? (
                <div className="w-full col-span-5 p-6 bg-slate-50 border border-slate-200 rounded text-center text-slate-500 text-xs font-bold uppercase tracking-widest">
                   <span className="animate-pulse">Loading Live Rankings...</span>
                </div>
              ) : displayLeaderboard.map((warrior, idx) => {
                 let medal = "";
                 let badgeColor = "bg-white border-slate-200 text-slate-800";
                 let title = "Prayer Warrior";
                 
                 if (idx === 0) { medal = "🥇"; badgeColor = "bg-gradient-to-br from-yellow-100 to-yellow-300 border-yellow-400 text-yellow-900"; title = "Elite Warrior"; }
                 if (idx === 1) { medal = "🥈"; badgeColor = "bg-slate-100 border-slate-300 text-slate-800"; title = "Vanguard"; }
                 if (idx === 2) { medal = "🥉"; badgeColor = "bg-orange-50 border-orange-200 text-orange-900"; title = "Intercessor"; }

                 return (
                    <div key={warrior.name} className={`p-3 rounded-lg border shadow-sm flex flex-col items-center text-center min-w-[120px] md:min-w-0 snap-center ${badgeColor}`}>
                       <div className="text-2xl mb-1">{medal}</div>
                       <div className="text-[10px] font-black uppercase tracking-wider leading-tight mb-1">{warrior.name}</div>
                       <div className="text-[8px] opacity-70 uppercase tracking-widest mb-2 font-bold">{title}</div>
                       <div className="bg-white/50 w-full py-1 rounded text-[11px] font-mono font-bold border border-white/50">
                          {formatSecondsToReadable(warrior.totalSeconds)}
                       </div>
                    </div>
                 );
              })}
              {!isLoading && displayLeaderboard.length === 0 && (
                 <div className="w-full col-span-5 p-6 bg-slate-50 border border-slate-200 rounded text-center text-slate-500 text-xs">
                    No prayer records logged yet to calculate ranks.
                 </div>
              )}
           </div>
        </div>

        {/* 🛡️ HIDDEN FROM PUBLIC: Only Admins can see the Sensitive Ledger! */}
        {!isPublicView && (
          <div>
            <div className="mb-3 flex flex-col md:flex-row md:justify-between items-start md:items-end gap-3 md:gap-0">
              <div>
                <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider">Spiritual Ledger</h3>
                <p className="text-[9px] text-slate-500 mt-0.5">Historical records of corporate and personal prayer investments.</p>
              </div>
              
              <div className="flex flex-wrap items-center gap-2 w-full md:w-auto">
                 <div className="flex items-center bg-white border border-slate-300 rounded p-1 shadow-sm flex-1 md:flex-initial">
                    <span className="text-[8px] font-bold text-slate-400 uppercase tracking-widest px-1 md:px-2 hidden md:inline">From:</span>
                    <input type="date" value={filterStartDate} onChange={(e) => setFilterStartDate(e.target.value)} className="bg-transparent text-[9px] outline-none text-slate-700 cursor-pointer w-full md:w-auto" />
                 </div>
                 <div className="flex items-center bg-white border border-slate-300 rounded p-1 shadow-sm flex-1 md:flex-initial">
                    <span className="text-[8px] font-bold text-slate-400 uppercase tracking-widest px-1 md:px-2 hidden md:inline">To:</span>
                    <input type="date" value={filterEndDate} onChange={(e) => setFilterEndDate(e.target.value)} className="bg-transparent text-[9px] outline-none text-slate-700 cursor-pointer w-full md:w-auto" />
                 </div>
                 <div className="flex items-center bg-white border border-slate-300 rounded p-1 shadow-sm w-full md:w-auto">
                    <span className="text-[10px] font-bold text-slate-400 px-2">🔍</span>
                    <input type="text" placeholder="Search name or phone..." value={ledgerSearch} onChange={(e) => setLedgerSearch(e.target.value)} className="bg-transparent text-[10px] md:text-[9px] outline-none text-slate-700 w-full md:w-36 py-0.5 md:py-0" />
                 </div>
                 {(filterStartDate || filterEndDate || ledgerSearch) && (
                    <button onClick={() => {setFilterStartDate(''); setFilterEndDate(''); setLedgerSearch('');}} className="px-3 md:px-2 py-1.5 md:py-1 bg-red-50 text-red-600 font-bold text-[9px] uppercase tracking-wider rounded hover:bg-red-100 transition shadow-sm border border-red-200 w-full md:w-auto">Clear</button>
                 )}
              </div>
            </div>
            
            {ledgerSearch && filteredLogs.length > 0 && (
               <div className="mb-4 p-3 bg-indigo-50 border border-indigo-200 rounded-lg flex items-center justify-between shadow-sm animate-fade-in">
                  <div>
                     <p className="text-[9px] font-bold text-indigo-400 uppercase tracking-widest">Search Summary</p>
                     <h4 className="text-xs font-bold text-indigo-800 mt-0.5">Showing logs for: <span className="text-indigo-600">"{resolvedSearchName}"</span></h4>
                  </div>
                  <div className="text-right">
                     <p className="text-[9px] font-bold text-indigo-400 uppercase tracking-widest">Total Time Prayed (Filtered)</p>
                     <h4 className="text-lg font-black text-indigo-700">{formatSecondsToReadable(totalFilteredSeconds)}</h4>
                  </div>
               </div>
            )}

            <div className="bg-white rounded shadow-sm border border-slate-200 overflow-x-auto md:overflow-hidden">
              <table className="w-full text-left border-collapse min-w-[640px] md:min-w-0">
                <thead>
                  <tr className="bg-slate-900 text-white text-[9px] uppercase tracking-widest">
                    <th className="p-2.5 font-bold border-r border-slate-700">Member / Staff</th>
                    <th className="p-2.5 font-bold border-r border-slate-700">Date</th>
                    <th className="p-2.5 font-bold border-r border-slate-700">Time Span</th>
                    <th className="p-2.5 font-bold text-center border-r border-slate-700">Duration</th>
                    <th className="p-2.5 font-bold text-center border-r border-slate-700">Spiritual Intensity</th>
                    <th className="p-2.5 font-bold text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="text-[11px] divide-y divide-slate-100">
                  {isLoading ? (
                    <tr><td colSpan="6" className="p-12 text-center text-slate-500 text-xs font-bold uppercase tracking-widest"><span className="animate-pulse">Loading Live Database Logs...</span></td></tr>
                  ) : filteredLogs.map((log) => (
                    <tr key={log.id} className="hover:bg-slate-50 transition-colors group">
                      <td className="p-2.5 border-r border-slate-100">
                        <div className="font-bold text-slate-800">{log.staff}</div>
                        <div className="text-[9px] text-slate-500 uppercase tracking-wider mt-0.5">{log.role}</div>
                      </td>
                      <td className="p-2.5 font-medium text-slate-600 border-r border-slate-100">{log.date}</td>
                      <td className="p-2.5 font-medium text-slate-600 border-r border-slate-100">{log.startTime} - {log.endTime}</td>
                      <td className="p-2.5 text-center border-r border-slate-100 bg-slate-50/50">
                        <span className="font-bold text-indigo-700 text-sm">{log.duration}</span>
                      </td>
                      <td className="p-2.5 text-center border-r border-slate-100">
                        <span className={`px-2 py-0.5 rounded border text-[8px] font-bold uppercase tracking-widest shadow-sm ${
                          log.intensity.includes('Furnace') ? 'bg-black text-red-500 border-red-500' :
                          log.intensity.includes('Blazing') ? 'bg-orange-100 text-orange-700 border-orange-200' :
                          log.intensity.includes('Burning') ? 'bg-amber-100 text-amber-700 border-amber-200' :
                          'bg-slate-100 text-slate-700 border-slate-200'
                        }`}>
                          {log.intensity}
                        </span>
                      </td>
                      <td className="p-2.5 text-right">
                        {userPermissions.canDelete && (
                          <button onClick={() => handleDelete(log.id)} className="text-red-400 hover:text-red-600 font-bold text-[9px] uppercase tracking-wider transition-colors opacity-0 group-hover:opacity-100">
                            Delete
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                  {!isLoading && filteredLogs.length === 0 && (
                    <tr><td colSpan="6" className="p-6 text-center text-slate-500 text-xs">No records found for these filters.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

      </div>

      {!isPublicView && <FloatingAI pageKey="prayer-furnace" aiContext={aiContext} />}
      
      {showPrayerRequestsModal && (
        <div className="fixed inset-0 bg-slate-900/80 backdrop-blur-sm z-[90] flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-2xl h-[85vh] overflow-hidden border border-slate-200 flex flex-col animate-scale-in">
            
            <div className="bg-purple-700 p-4 flex justify-between items-center text-white shrink-0">
              <div>
                <h3 className="font-bold text-sm tracking-wider flex items-center">
                  <span className="mr-2">🙏</span> Global Prayer Requests Inbox
                </h3>
                <p className="text-purple-200 text-[10px] mt-0.5 uppercase tracking-widest">Corporate & Personal Petitions</p>
              </div>
              <div className="flex items-center space-x-3">
                {userPermissions.canShareQR && (
                  <button onClick={() => setShowRequestShare(!showRequestShare)} className="bg-purple-600 hover:bg-purple-500 border border-purple-500 px-3 py-1 rounded text-[10px] font-bold uppercase tracking-wider transition shadow-sm flex items-center">
                    <span className="mr-1">🔗</span> Share Form
                  </button>
                )}
                <button onClick={() => setShowPrayerRequestsModal(false)} className="text-purple-200 hover:text-white text-xl font-bold ml-2">✕</button>
              </div>
            </div>
            
            {showRequestShare && (
                <div className="bg-purple-50 p-5 border-b border-purple-100 shrink-0 animate-fade-in flex flex-col md:flex-row gap-4 items-center">
                    <div className="bg-white p-2 rounded shadow-sm border border-slate-200 group relative">
                        <img src={requestQrImageUrl} alt="Prayer Request QR" className="w-24 h-24" />
                        <div className="absolute inset-0 bg-black/60 rounded opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                           <button onClick={() => downloadQRCode(requestQrImageUrl, "KHT_Prayer_Request_QR.png")} className="bg-purple-600 hover:bg-purple-700 text-white p-2 rounded-full shadow-lg text-xs" title="Download QR">📥</button>
                        </div>
                    </div>
                    <div className="flex-1">
                        <p className="text-[11px] font-bold text-purple-800 uppercase tracking-widest mb-1">Public Prayer Request Link</p>
                        <p className="text-[10px] text-slate-600 mb-3">Share this link or QR code to allow anyone (Physical or Online) to submit a prayer request securely.</p>
                        <div className="flex items-center bg-white border border-slate-300 rounded p-1 mb-2">
                          <input type="text" readOnly value={prayerRequestLinkUrl} className="bg-transparent flex-1 text-[10px] text-slate-600 outline-none px-2 font-mono" />
                          <button onClick={() => handleCopy(prayerRequestLinkUrl, 'reqShare')} className={`${linkCopied === 'reqShare' ? 'bg-emerald-500' : 'bg-purple-600'} text-white px-3 py-1.5 rounded text-[9px] font-bold hover:bg-purple-700 transition uppercase tracking-wider shadow-sm`}>
                            {linkCopied === 'reqShare' ? '✓ Copied' : 'Copy'}
                          </button>
                        </div>
                        <button onClick={() => window.open(`https://wa.me/?text=${encodeURIComponent(`Submit your prayer requests to Kingdom Hill here: ${prayerRequestLinkUrl}`)}`, '_blank')} className="w-full bg-emerald-500 hover:bg-emerald-600 text-white py-1.5 rounded text-[9px] font-bold uppercase tracking-widest transition flex justify-center items-center shadow-sm">
                          <span className="mr-2">💬</span> Share Link to WhatsApp
                        </button>
                    </div>
                </div>
            )}
            
            <div className="flex-1 overflow-y-auto bg-slate-50 p-4 md:p-6 space-y-4">
               {prayerRequestLogs.length === 0 ? (
                  <div className="flex flex-col items-center justify-center py-20 text-slate-400">
                     <span className="text-5xl mb-4 opacity-50">🕊️</span>
                     <p className="font-bold text-xs uppercase tracking-widest">The Inbox is currently empty.</p>
                  </div>
               ) : prayerRequestLogs.map(req => {
                   let displayId = "UNKNOWN";
                   let displayName = req.staff;
                   
                   const match = req.staff.match(/^\[(.*?)\]\s*(.*)$/);
                   if (match) {
                      displayId = match[1];
                      displayName = match[2];
                   }
                   
                   return (
                     <div key={req.id} className="bg-white p-4 rounded-lg shadow-[0_2px_10px_-3px_rgba(6,81,237,0.1)] border border-slate-200/80 relative group hover:border-purple-200 transition-colors">
                        <div className="flex justify-between items-start mb-3">
                            <div className="flex items-center space-x-3">
                              <div className="h-8 w-8 rounded-full bg-purple-100 text-purple-600 flex items-center justify-center font-bold text-xs shrink-0">
                                {displayName.charAt(0)}
                              </div>
                              <div>
                                  <h4 className="font-bold text-slate-800 text-xs">{displayName}</h4>
                                  <p className="text-[8px] text-slate-400 uppercase tracking-widest mt-0.5">{displayId} • {req.date} at {req.startTime}</p>
                              </div>
                            </div>
                            <div className="flex items-center space-x-2">
                              <span className={`text-[8px] font-bold uppercase tracking-widest px-2 py-0.5 rounded-full border shadow-sm ${req.duration === '1' ? 'bg-emerald-50 text-emerald-600 border-emerald-200' : 'bg-amber-50 text-amber-600 border-amber-200'}`}>
                                  {req.duration === '1' ? 'Answered' : 'Pending'}
                              </span>
                              {userPermissions.canDelete && (
                                <button onClick={() => handleDelete(req.id)} className="text-red-400 hover:text-red-600 p-1 rounded-md opacity-0 group-hover:opacity-100 transition-opacity bg-red-50 hover:bg-red-100" title="Delete Request">
                                  🗑️
                                </button>
                              )}
                            </div>
                        </div>
                        
                        <div className="ml-11 bg-slate-50/50 p-3 rounded-md border border-slate-100/80">
                          <p className="text-[11px] text-slate-600 leading-relaxed font-medium whitespace-pre-wrap italic">
                            "{req.focus}"
                          </p>
                        </div>
                     </div>
                   )
               })}
            </div>
          </div>
        </div>
      )}

      {(showShareModal && (userPermissions.canShareQR || isPublicView)) && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-sm overflow-hidden border border-slate-200 animate-slide-in-right">
            <div className="bg-slate-900 p-3 flex justify-between items-center text-white">
              <h3 className="font-bold text-xs uppercase tracking-wider flex items-center">
                <span className="mr-2">🔗</span> Share Prayer Furnace
              </h3>
              <button onClick={() => setShowShareModal(false)} className="text-slate-400 hover:text-white">✕</button>
            </div>
            <div className="p-5">
              <p className="text-[11px] text-slate-600 mb-4 leading-relaxed">Send this link to members so they can log their personal prayer times from home. Their logs will sync here.</p>
              <div className="flex items-center bg-slate-50 border border-slate-300 rounded p-1 mb-5">
                <input type="text" readOnly value={prayerLinkUrl} className="bg-transparent flex-1 text-[10px] text-slate-600 outline-none px-2 font-mono" />
                <button onClick={() => handleCopy(prayerLinkUrl, 'prayerShare')} className={`${linkCopied === 'prayerShare' ? 'bg-emerald-500' : 'bg-slate-800'} text-white px-2 py-1.5 rounded text-[9px] font-bold hover:bg-slate-700 transition uppercase tracking-wider shadow-sm`}>
                  {linkCopied === 'prayerShare' ? '✓ Copied' : 'Copy'}
                </button>
              </div>
              <button onClick={() => window.open(`https://wa.me/?text=${encodeURIComponent(`Join the Kingdom Hill Prayer Furnace! Verify your identity and start logging your prayer time here: ${prayerLinkUrl}`)}`, '_blank')} className="w-full bg-emerald-500 hover:bg-emerald-600 text-white py-2 rounded text-[10px] font-bold uppercase tracking-widest transition flex justify-center items-center shadow-sm">
                <span className="mr-2">💬</span> SHARE TO WHATSAPP
              </button>
            </div>
          </div>
        </div>
      )}

      {(showQRModal && (userPermissions.canShareQR || isPublicView)) && (
        <div className="fixed inset-0 bg-slate-900/80 backdrop-blur-sm z-[80] flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-lg overflow-hidden border-4 border-indigo-600 animate-slide-in-right flex flex-col max-h-[90vh]">
            <div className="bg-indigo-600 p-5 text-center text-white relative">
              <h2 className="text-xl font-bold tracking-wider">Kingdom Hill Temple</h2>
              <p className="text-indigo-200 text-[9px] uppercase tracking-widest mt-1">Corporate Prayer Kiosk</p>
              <button onClick={() => setShowQRModal(false)} className="absolute top-3 right-4 text-indigo-200 hover:text-white text-lg font-bold">✕</button>
            </div>
            
            <div className="p-6 flex flex-col items-center text-center overflow-y-auto flex-1">
              <p className="text-slate-800 font-bold text-lg mb-1">Enter the Furnace</p>
              <p className="text-slate-500 text-[11px] mb-5">Scan this code with your phone to open the live prayer timer.</p>
              
              <div className="bg-white p-3 rounded-xl border border-slate-200 shadow-inner mb-5 relative group">
                <img src={qrImageUrl} alt="Prayer QR Code" className="w-48 h-48 mx-auto" crossOrigin="anonymous" />
                <div className="absolute inset-0 bg-black/60 rounded-xl opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                  <button onClick={() => downloadQRCode(qrImageUrl, "KHT_Furnace_QR.png")} className="bg-indigo-500 hover:bg-indigo-600 text-white px-4 py-2 rounded-lg text-xs font-bold uppercase tracking-wider flex items-center shadow-lg">
                    <span className="mr-2">📥</span> Download Print
                  </button>
                </div>
              </div>

              <div className="w-full bg-slate-50 p-4 rounded-lg border border-slate-200 mb-2">
                <div className="flex justify-between items-center mb-2">
                  <p className="text-[9px] font-bold text-slate-500 uppercase tracking-widest">Or manually enter link:</p>
                </div>
                <div className="flex items-center bg-white border border-slate-300 rounded p-1">
                  <input type="text" readOnly value={prayerLinkUrl} className="bg-transparent flex-1 text-[10px] text-slate-500 outline-none px-2 font-mono" />
                </div>
              </div>
            </div>
            
            <div className="p-3 bg-slate-50 border-t border-slate-200 text-center">
              <button onClick={() => setShowQRModal(false)} className="bg-slate-800 hover:bg-slate-700 text-white w-full py-2 rounded text-xs font-bold uppercase tracking-wider transition shadow-sm">
                Close Kiosk Display
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}

export default PrayerTracker;