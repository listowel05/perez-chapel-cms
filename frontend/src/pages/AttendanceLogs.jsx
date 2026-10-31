import { useState, useRef, useEffect, Fragment } from 'react';
import Sidebar from '../components/Sidebar';
import FloatingAI from '../components/FloatingAI';

function AttendanceLogs() {
  const [activeTab, setActiveTab] = useState('analytics'); 
  const [analyticsView, setAnalyticsView] = useState('rosters'); 
  
  const [showLogModal, setShowLogModal] = useState(false);
  const [showReconcileModal, setShowReconcileModal] = useState(false);
  const [showHistoryModal, setShowHistoryModal] = useState(null); 
  const [showRosterModal, setShowRosterModal] = useState(null); 
  const [showQRModal, setShowQRModal] = useState(false); 
  
  const [linkCopied, setLinkCopied] = useState(false);

  // --- ☁️ CLOUDINARY ENGINE STATES ---
  const [previewImage, setPreviewImage] = useState(null);
  const [largePreviewSrc, setLargePreviewSrc] = useState(null); 
  const [isUploading, setIsUploading] = useState(false);
  const fileInputRef = useRef(null);

  // --- 🎤 SPECIAL GUESTS ---
  const GUEST_TITLES = ["Pastor", "Prophet", "Prophetess", "Apostle", "Evangelist", "Bishop", "Rev.", "Dr.", "Minister", "Elder", "Mr.", "Mrs.", "Miss", ""];
  const GUEST_ROLES = ["Guest Preacher", "Prophetic Ministration", "Worship / Music Ministration", "Guest Speaker", "Special Guest (Visiting)", "Other"];
  const emptyGuestForm = { guestId: '', title: 'Pastor', name: '', ministry: '', phone: '', avatar: null };

  const [showGuestModal, setShowGuestModal] = useState(false);
  const [showGuestHistoryId, setShowGuestHistoryId] = useState(null);
  const [guestListMode, setGuestListMode] = useState('visits');
  const [guestSearch, setGuestSearch] = useState('');
  const [guestForm, setGuestForm] = useState(emptyGuestForm);
  
  const [perfStartDate, setPerfStartDate] = useState('');
  const [perfEndDate, setPerfEndDate] = useState('');

  // --- 🔒 RBAC SECURITY ENGINE ---
  const [userPermissions, setUserPermissions] = useState({ canDelete: false, canShareQR: false });
  
  useEffect(() => {
    const session = JSON.parse(localStorage.getItem('kht_active_session')) || { role: "Member" };
    const allPerms = JSON.parse(localStorage.getItem('kht_permissions_db_v5')) || {};
    const perms = allPerms[session.role] || { canDelete: false, canShareQR: false };
    setUserPermissions(perms);
  }, []);

  const [kioskOnline, setKioskOnline] = useState(() => localStorage.getItem('kht_kiosk_status') === 'online');

  useEffect(() => {
    const handleStorageChange = (e) => {
       if (e.key === 'kht_kiosk_status') {
          setKioskOnline(e.newValue === 'online');
       }
    };
    window.addEventListener('storage', handleStorageChange);
    return () => window.removeEventListener('storage', handleStorageChange);
  }, []);

  const toggleKioskStatus = () => {
    const newStatus = !kioskOnline;
    setKioskOnline(newStatus);
    localStorage.setItem('kht_kiosk_status', newStatus ? 'online' : 'offline');
  };
  
  const [qrSessionToken, setQrSessionToken] = useState('KHT-STATIC-001');
  const qrBaseUrl = `${window.location.origin}/check-in`;
  const qrFullUrl = `${qrBaseUrl}?session=${qrSessionToken}`;
  const qrImageUrl = `https://api.qrserver.com/v1/create-qr-code/?size=500x500&data=${encodeURIComponent(qrFullUrl)}`;
  
  const [filterEvent, setFilterEvent] = useState('All');
  const [filterDate, setFilterDate] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedSearchMember, setSelectedSearchMember] = useState(null);

  const EVENT_TYPES = [
    "Sunday Service (9AM-12PM)", 
    "Women's Fellowship (Tue 7PM)", 
    "Evening Prayer (Wed 7PM)", 
    "Holy Spirit Encounter (Fri 7PM)", 
    "Rehearsal Service (Sat 4PM)", 
    "Special Event"
  ];

  const getSuggestedEvent = () => {
    const day = new Date().getDay(); 
    if (day === 0) return "Sunday Service (9AM-12PM)";
    if (day === 2) return "Women's Fellowship (Tue 7PM)";
    if (day === 3) return "Evening Prayer (Wed 7PM)";
    if (day === 5) return "Holy Spirit Encounter (Fri 7PM)";
    if (day === 6) return "Rehearsal Service (Sat 4PM)";
    return "Special Event";
  };

  // --- 🔴 FASTAPI BACKEND INTEGRATION ---
  const [logs, setLogs] = useState([]);
  const [guestLogs, setGuestLogs] = useState([]);
  const [closedSessions, setClosedSessions] = useState([]);
  const [allMembers, setAllMembers] = useState([]);
  const [eaglesDb, setEaglesDb] = useState([]);
  const [isLoading, setIsLoading] = useState(true);

  // --- 🛡️ THE FIX: JWT SECURED FETCH DATA ---
  const fetchData = async () => {
    const token = localStorage.getItem('kht_token');
    const headers = token ? { 'Authorization': `Bearer ${token}` } : {};

    try {
      const [attRes, guestRes, sessRes, memRes, soulRes, eaRes] = await Promise.all([
        fetch('https://kht-backend.onrender.com/api/v1/attendance', { headers }),
        fetch('https://kht-backend.onrender.com/api/v1/guests', { headers }),
        fetch('https://kht-backend.onrender.com/api/v1/sessions/closed', { headers }),
        fetch('https://kht-backend.onrender.com/api/v1/members', { headers }),
        fetch('https://kht-backend.onrender.com/api/v1/souls', { headers }),
        fetch('https://kht-backend.onrender.com/api/v1/eagles', { headers })
      ]);

      if (attRes.ok) {
        const data = await attRes.json();
        setLogs(data.map(l => ({ id: l.id, name: l.member_name, memberId: l.member_id, event: l.event_type, date: l.date, time: l.time, status: l.status, method: l.method })));
      }
      if (guestRes.ok) {
        const data = await guestRes.json();
        setGuestLogs(data.map(g => ({ ...g, guestId: g.guest_id, partySize: g.party_size, avatar: g.avatar || null })));
      }
      if (sessRes.ok) {
        const data = await sessRes.json();
        setClosedSessions(data.map(s => s.session_key));
      }

      let combined = [];
      if (memRes.ok) {
        const data = await memRes.json();
        combined = [...combined, ...data.map(m => ({ ...m, firstName: m.first_name, lastName: m.last_name, displayId: `KHT-${String(m.id).substring(0,4)}` }))];
      }
      if (soulRes.ok) {
        const data = await soulRes.json();
        combined = [...combined, ...data.map(s => ({ ...s, firstName: s.first_name, lastName: s.last_name, displayId: `KHT-SOUL-${String(s.id).substring(0,4)}` }))];
      }
      setAllMembers(combined);

      if (eaRes.ok) {
        const data = await eaRes.json();
        setEaglesDb(data.map(e => ({ ...e, firstName: e.first_name, lastName: e.last_name, attendanceCount: 0 })));
      }
    } catch (error) {
      console.error("FastAPI Sync Failed", error);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const currentDate = new Date();
  const currentYear = currentDate.getFullYear().toString();
  const currentMonth = currentDate.toLocaleString('default', { month: 'long' });
  const currentMonthKey = `${currentYear}-${currentMonth}`;

  const [expandedYears, setExpandedYears] = useState({ [currentYear]: true });
  const [expandedMonths, setExpandedMonths] = useState({ [currentMonthKey]: true });

  const toggleYear = (year) => setExpandedYears(prev => ({ ...prev, [year]: !prev[year] }));
  const toggleMonth = (monthKey) => setExpandedMonths(prev => ({ ...prev, [monthKey]: !prev[monthKey] }));
  const monthOrder = { 'January':1, 'February':2, 'March':3, 'April':4, 'May':5, 'June':6, 'July':7, 'August':8, 'September':9, 'October':10, 'November':11, 'December':12 };

  const normalizePhone = (phone) => {
    if (!phone) return "";
    let cleaned = String(phone).replace(/\D/g, ''); 
    if (cleaned.startsWith('233')) return cleaned.substring(3);
    if (cleaned.startsWith('0')) return cleaned.substring(1);
    return cleaned;
  };

  const searchResults = searchQuery.length > 1 
    ? allMembers.filter(m => {
        const nameMatch = (m.firstName + " " + m.lastName).toLowerCase().includes(searchQuery.toLowerCase());
        const searchPhone = normalizePhone(searchQuery);
        const dbPhone = normalizePhone(m.phone);
        const dbWhatsapp = normalizePhone(m.whatsapp);
        const isPhoneSearch = searchPhone.length > 1;
        const phoneMatch = isPhoneSearch && (dbPhone.includes(searchPhone) || dbWhatsapp.includes(searchPhone));
        return nameMatch || phoneMatch;
      }).slice(0, 5) 
    : [];

  const memberAnalytics = [];
  const groupedLogs = logs.reduce((acc, log) => {
    if (!acc[log.memberId]) acc[log.memberId] = { name: log.name, records: [], type: 'Physical' };
    acc[log.memberId].records.push(log);
    return acc;
  }, {});

  for (const [memberId, data] of Object.entries(groupedLogs)) {
    data.records.sort((a, b) => new Date(b.date) - new Date(a.date));
    let lifetime = 0, currentStreak = 0, missedRecently = 0, isStreakBroken = false, isMissBroken = false;
    data.records.forEach(record => {
      if (record.status === 'Present') lifetime++;
      if (record.status === 'Present' && !isStreakBroken) { currentStreak++; isMissBroken = true; }
      else if (record.status === 'Absent' && !isStreakBroken) isStreakBroken = true;
      if (record.status === 'Absent' && !isMissBroken) missedRecently++;
      else if (record.status === 'Present' && !isMissBroken) isMissBroken = true;
    });
    let trend = 'Consistent';
    if (currentStreak >= 3) trend = 'Blazing';
    if (missedRecently === 1) trend = 'Watch';
    if (missedRecently >= 2) trend = 'Declining';
    memberAnalytics.push({ memberId, name: data.name, type: 'Physical', lifetime, currentStreak, missedRecently, trend, history: data.records });
  }

  eaglesDb.forEach(eagle => {
    if (eagle.attendanceCount > 0) {
      memberAnalytics.push({ 
        memberId: `EA-${String(eagle.id).substring(0,4)}`, 
        name: `${eagle.firstName} ${eagle.lastName}`, 
        type: 'Online (EA)', 
        lifetime: eagle.attendanceCount, 
        currentStreak: '-', 
        missedRecently: '-', 
        trend: eagle.attendanceCount >= 10 ? 'Blazing' : 'Consistent', 
        history: [{ event: "Eagle's Arena Network", date: "Aggregated Total", status: "Present", method: "Online Sync" }] 
      });
    }
  });
  memberAnalytics.sort((a, b) => a.name.localeCompare(b.name));

  const guestVisitsSorted = [...guestLogs].sort((a, b) => (new Date(b.date) - new Date(a.date)) || (b.id - a.id));

  const guestMap = {};
  guestVisitsSorted.forEach(v => {
    if (!guestMap[v.guestId]) guestMap[v.guestId] = { guestId: v.guestId, visits: [] };
    guestMap[v.guestId].visits.push(v);
  });

  const guestDirectory = Object.values(guestMap).map(g => {
    const latest = g.visits[0];
    const oldest = g.visits[g.visits.length - 1];
    return {
      guestId: g.guestId,
      avatar: latest.avatar, 
      title: latest.title,
      name: latest.name,
      ministry: latest.ministry,
      phone: latest.phone,
      visits: g.visits,
      totalVisits: g.visits.length,
      totalCompanions: g.visits.reduce((sum, v) => sum + (v.partySize || 0), 0),
      firstVisit: oldest.date,
      lastVisit: latest.date,
      lastEvent: latest.event
    };
  }).sort((a, b) => (new Date(b.lastVisit) - new Date(a.lastVisit)) || a.name.localeCompare(b.name));

  const guestSuggestions = (!guestForm.guestId && guestForm.name.trim().length > 1)
    ? guestDirectory.filter(g => g.name.toLowerCase().includes(guestForm.name.trim().toLowerCase())).slice(0, 5)
    : [];

  const guestHistoryData = showGuestHistoryId ? (guestDirectory.find(g => g.guestId === showGuestHistoryId) || null) : null;

  const guestQuery = guestSearch.trim().toLowerCase();
  const guestQueryPhone = normalizePhone(guestSearch);
  const matchesGuestQuery = (g) => {
    if (!guestQuery) return true;
    const fullName = `${g.title || ''} ${g.name || ''}`.toLowerCase();
    const textMatch = fullName.includes(guestQuery) || [g.ministry, g.role].some(v => (v || '').toLowerCase().includes(guestQuery));
    const phoneMatch = guestQueryPhone.length > 1 && normalizePhone(g.phone).includes(guestQueryPhone);
    return textMatch || phoneMatch;
  };
  const filteredGuestVisits = guestVisitsSorted.filter(matchesGuestQuery);
  const filteredGuestDirectory = guestDirectory.filter(matchesGuestQuery);

  const openGuestModal = (g) => {
    setGuestForm(g ? { guestId: g.guestId, title: g.title || '', name: g.name, ministry: g.ministry || '', phone: g.phone || '', avatar: g.avatar || null } : emptyGuestForm);
    setPreviewImage(g ? (g.avatar || null) : null);
    setShowGuestModal(true);
  };

  // --- ☁️ CLOUDINARY UPLOAD ENGINE (EXTERNAL API - NO JWT REQUIRED) ---
  const handleImageUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    setIsUploading(true);
    const formData = new FormData();
    formData.append('file', file);
    formData.append('upload_preset', 'pci_kht_profiles');

    try {
      const res = await fetch('https://api.cloudinary.com/v1_1/vugzxyir/image/upload', {
        method: 'POST',
        body: formData
      });
      const data = await res.json();
      if (data.secure_url) {
        setPreviewImage(data.secure_url);
      } else {
        alert("Cloudinary Upload Failed. Check your connection.");
      }
    } catch (error) {
      alert("Network Error during image upload.");
    } finally {
      setIsUploading(false);
    }
  };

  // --- 🛡️ THE FIX: JWT SECURED GUEST CREATION ---
  const handleGuestLog = async (e) => {
    e.preventDefault();
    const name = guestForm.name.trim().replace(/\s+/g, ' ');
    if (!name) return alert("Please enter the guest's name before saving.");

    const form = new FormData(e.target);
    const selectedDate = form.get("date");
    const selectedEvent = form.get("event");
    const rawTime = form.get("time");

    const [h, m] = rawTime.split(':');
    const formattedTime = new Date(2026, 0, 1, h, m).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });

    const phoneNorm = normalizePhone(guestForm.phone);
    let guestId = guestForm.guestId;
    if (!guestId) {
      const existing = guestLogs.find(g => {
        const gp = normalizePhone(g.phone);
        if (phoneNorm.length > 5 && gp.length > 5) return gp === phoneNorm;
        return g.name.toLowerCase() === name.toLowerCase();
      });
      guestId = existing ? existing.guestId : `GST-${Math.random().toString(36).substring(2, 8).toUpperCase()}`;
    }

    const isDuplicate = guestLogs.some(l => l.guestId === guestId && l.date === selectedDate && l.event === selectedEvent);
    if (isDuplicate) return alert(`SECURITY BLOCK: Duplicate Guest Entry Prevented!\n\n${guestForm.title} ${name} has already been logged for ${selectedEvent} on ${selectedDate}.`);

    const payload = {
      avatar: previewImage, 
      guest_id: guestId,
      title: guestForm.title,
      name: name,
      ministry: guestForm.ministry.trim() || null,
      phone: guestForm.phone.trim() || null,
      role: form.get("role"),
      event: selectedEvent,
      date: selectedDate,
      time: formattedTime,
      party_size: parseInt(form.get("partySize"), 10) || 0,
      notes: (form.get("notes") || '').trim() || null,
      method: "Manual Entry (Admin)"
    };

    const token = localStorage.getItem('kht_token');

    try {
      const res = await fetch('https://kht-backend.onrender.com/api/v1/guests', {
        method: 'POST', 
        headers: { 
          'Content-Type': 'application/json',
          'Authorization': token ? `Bearer ${token}` : ''
        }, 
        body: JSON.stringify(payload)
      });
      if (res.ok) {
        fetchData();
        setShowGuestModal(false);
        setGuestForm(emptyGuestForm);
        setPreviewImage(null);
      } else {
        const err = await res.json();
        alert(`Error: ${err.detail}`);
      }
    } catch (e) {
      alert("Server Offline.");
    }
  };


  // --- DATE SPAN FILTERING ENGINE ---
  const perfLogs = logs.filter(log => {
     if (perfStartDate && new Date(log.date) < new Date(perfStartDate)) return false;
     if (perfEndDate && new Date(log.date) > new Date(perfEndDate)) return false;
     return true;
  });

  const serviceAnalyticsRaw = {};
  EVENT_TYPES.forEach(event => { serviceAnalyticsRaw[event] = { totalPresent: 0, sessions: new Set() }; });
  
  perfLogs.forEach(log => {
    if (serviceAnalyticsRaw[log.event]) {
      if (log.status === 'Present') serviceAnalyticsRaw[log.event].totalPresent++;
      serviceAnalyticsRaw[log.event].sessions.add(log.date);
    }
  });

  const serviceStats = EVENT_TYPES.map(event => {
    const data = serviceAnalyticsRaw[event];
    const sessionCount = data.sessions.size;
    const avgAttendance = sessionCount > 0 ? Math.round(data.totalPresent / sessionCount) : 0;
    
    let colorClass = "bg-slate-100 border-slate-300 text-slate-800";
    if (event.includes("Sunday")) colorClass = "bg-indigo-50 border-indigo-200 text-indigo-900";
    if (event.includes("Women")) colorClass = "bg-pink-50 border-pink-200 text-pink-900";
    if (event.includes("Prayer")) colorClass = "bg-purple-50 border-purple-200 text-purple-900";
    if (event.includes("Holy Spirit")) colorClass = "bg-orange-50 border-orange-200 text-orange-900";
    if (event.includes("Rehearsal")) colorClass = "bg-emerald-50 border-emerald-200 text-emerald-900";
    
    return { event, totalPresent: data.totalPresent, sessionCount, avgAttendance, colorClass };
  });

  const todayStr = new Date().toISOString().split('T')[0];
  const pastServicesRaw = {};
  
  logs.forEach(log => {
    const key = `${log.date}___${log.event}`;
    if (!pastServicesRaw[key]) {
      pastServicesRaw[key] = { date: log.date, event: log.event, attendees: [], totalPresent: 0, totalAbsent: 0, totalExcused: 0 };
    }
    pastServicesRaw[key].attendees.push(log);
    if (log.status === 'Present') pastServicesRaw[key].totalPresent++;
    if (log.status === 'Absent') pastServicesRaw[key].totalAbsent++;
    if (log.status === 'Excused') pastServicesRaw[key].totalExcused++;
  });

  const allRostersArray = Object.values(pastServicesRaw).sort((a, b) => new Date(b.date) - new Date(a.date));
  
  allRostersArray.forEach(roster => {
    roster.attendees.sort((a, b) => {
      const order = { 'Present': 1, 'Excused': 2, 'Absent': 3 };
      return order[a.status] - order[b.status];
    });
  });

  const liveRosters = allRostersArray.filter(r => r.date === todayStr && !closedSessions.includes(`${r.date}___${r.event}`));
  const pastRosters = allRostersArray.filter(r => r.date !== todayStr || closedSessions.includes(`${r.date}___${r.event}`));

  const groupedPastRosters = {};
  pastRosters.forEach(service => {
    const d = new Date(service.date);
    const year = d.getFullYear().toString();
    const month = d.toLocaleString('default', { month: 'long' });
    
    if (!groupedPastRosters[year]) groupedPastRosters[year] = { year, total: 0, months: {} };
    if (!groupedPastRosters[year].months[month]) groupedPastRosters[year].months[month] = { month, total: 0, services: [] };
    
    groupedPastRosters[year].months[month].services.push(service);
    groupedPastRosters[year].total++;
    groupedPastRosters[year].months[month].total++;
  });

  let processedLogs = logs;
  if (filterEvent !== 'All') processedLogs = processedLogs.filter(log => log.event === filterEvent);
  if (filterDate) processedLogs = processedLogs.filter(log => log.date === filterDate);
  processedLogs.sort((a, b) => new Date(b.date) - new Date(a.date));
  
  const totalPhysicalLogs = processedLogs.length;

  // --- 🛡️ THE FIX: JWT SECURED CHECK-IN ---
  const handleManualLog = async (e) => {
    e.preventDefault();
    if (!selectedSearchMember) return alert("Verification Failed: Please search and select a verified member.");
    
    const form = new FormData(e.target);
    const selectedDate = form.get("date");
    const selectedEvent = form.get("event");
    const rawTime = form.get("time"); 
    
    const [h, m] = rawTime.split(':');
    const formattedTime = new Date(2026, 0, 1, h, m).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });

    const searchPhone = normalizePhone(selectedSearchMember.phone);
    const searchEmail = selectedSearchMember.email ? selectedSearchMember.email.toLowerCase().trim() : '';

    const isDuplicate = logs.some(l => {
       if (l.date === selectedDate && l.event === selectedEvent) {
          if (l.memberId === selectedSearchMember.displayId) return true;
          const loggedMember = allMembers.find(m => m.displayId === l.memberId);
          if (loggedMember) {
             const loggedPhone = normalizePhone(loggedMember.phone);
             const loggedEmail = loggedMember.email ? loggedMember.email.toLowerCase().trim() : '';
             if (searchPhone && searchPhone.length > 5 && loggedPhone === searchPhone) return true;
             if (searchEmail && loggedEmail === searchEmail) return true;
          }
       }
       return false;
    });

    if (isDuplicate) return alert(`SECURITY BLOCK: Duplicate Check-In Prevented!`);

    const payload = { 
      member_name: `${selectedSearchMember.firstName} ${selectedSearchMember.lastName}`, 
      member_id: selectedSearchMember.displayId, 
      event_type: selectedEvent, 
      date: selectedDate, 
      time: formattedTime, 
      status: form.get("status"), 
      method: "Manual Entry (Admin)" 
    };

    const token = localStorage.getItem('kht_token');

    try {
      const res = await fetch('https://kht-backend.onrender.com/api/v1/attendance', {
        method: 'POST', 
        headers: { 
          'Content-Type': 'application/json',
          'Authorization': token ? `Bearer ${token}` : ''
        }, 
        body: JSON.stringify(payload)
      });
      if (res.ok) {
        fetchData();
        setShowLogModal(false);
        setSearchQuery('');
        setSelectedSearchMember(null);
      }
    } catch (error) {
      alert("Server Offline.");
    }
  };

  // --- 🛡️ THE FIX: JWT SECURED AUTO-ABSENCE ---
  const runAutoAbsent = async (selectedEvent, selectedDate) => {
    const logsForEvent = logs.filter(l => l.event === selectedEvent && l.date === selectedDate);
    const loggedMemberIds = logsForEvent.map(l => l.memberId);

    const missingMembers = allMembers.filter(m => 
      m.displayId.startsWith("KHT-") && 
      !m.displayId.startsWith("KHT-SOUL-") && 
      m.cohort !== "Eagle's Arena" && 
      !loggedMemberIds.includes(m.displayId)
    );

    if (missingMembers.length === 0) return true;

    const batchPayload = missingMembers.map((m) => ({
      member_name: `${m.firstName} ${m.lastName}`,
      member_id: m.displayId,
      event_type: selectedEvent,
      date: selectedDate,
      time: "Service Closed",
      status: "Absent",
      method: "System Auto-Reconciliation"
    }));

    const token = localStorage.getItem('kht_token');

    await fetch('https://kht-backend.onrender.com/api/v1/attendance/batch', {
       method: 'POST', 
       headers: {
         'Content-Type': 'application/json',
         'Authorization': token ? `Bearer ${token}` : ''
       }, 
       body: JSON.stringify(batchPayload)
    });
    return true;
  };

  // --- 🛡️ THE FIX: JWT SECURED RECONCILE ---
  const handleReconcile = async (e) => {
    e.preventDefault();
    const form = new FormData(e.target);
    const selectedEvent = form.get("event");
    const selectedDate = form.get("date");
    const sessionKey = `${selectedDate}___${selectedEvent}`;

    if (closedSessions.includes(sessionKey)) return alert(`Error: The ${selectedEvent} session for ${selectedDate} has already been closed.`);

    const logsForEvent = logs.filter(l => l.event === selectedEvent && l.date === selectedDate);
    if (logsForEvent.length === 0) return alert(`Error: No active check-ins found for ${selectedEvent} on ${selectedDate}.`);

    if (window.confirm(`Auto-Reconciliation will close the session and mark unlogged physical members as ABSENT for ${selectedEvent} on ${selectedDate}. Proceed?`)) {
      setIsLoading(true);
      const token = localStorage.getItem('kht_token');

      try {
        await runAutoAbsent(selectedEvent, selectedDate);
        await fetch('https://kht-backend.onrender.com/api/v1/sessions/closed', {
           method: 'POST', 
           headers: {
             'Content-Type': 'application/json',
             'Authorization': token ? `Bearer ${token}` : ''
           }, 
           body: JSON.stringify({ session_key: sessionKey })
        });
        await fetchData();
        alert(`Success! Session Closed and Absences Logged.`);
      } catch (error) {
        alert("Server Offline.");
      } finally {
        setShowReconcileModal(false);
      }
    }
  };

  // --- 🛡️ THE FIX: JWT SECURED END SESSION ---
  const handleEndSession = async (date, event) => {
    const sessionKey = `${date}___${event}`;
    if (closedSessions.includes(sessionKey)) return alert("This session is already closed.");

    if(window.confirm(`Are you sure you want to end the ${event} session? This will move it to Past Rosters AND automatically mark all missing physical members as ABSENT.`)) {
      setIsLoading(true);
      const token = localStorage.getItem('kht_token');

      try {
        await runAutoAbsent(event, date);
        await fetch('https://kht-backend.onrender.com/api/v1/sessions/closed', {
           method: 'POST', 
           headers: {
             'Content-Type': 'application/json',
             'Authorization': token ? `Bearer ${token}` : ''
           }, 
           body: JSON.stringify({ session_key: sessionKey })
        });
        await fetchData();
        alert(`Session Ended Successfully.`);
      } catch (error) {
        alert("Server Offline.");
      }
    }
  };


  // --- 🛡️ THE FIX: JWT SECURED DELETIONS ---
  const handleDelete = async (idToDelete) => {
    if (!userPermissions.canDelete) return alert("Access Denied.");
    
    if (window.confirm("WARNING: Are you sure you want to permanently delete this attendance log?")) {
      const token = localStorage.getItem('kht_token');
      try {
        const response = await fetch(`https://kht-backend.onrender.com/api/v1/attendance/${idToDelete}`, { 
          method: 'DELETE',
          headers: token ? { 'Authorization': `Bearer ${token}` } : {}
        });
        if (response.ok) {
          setLogs(logs.filter(log => log.id !== idToDelete));
          if (showRosterModal) setShowRosterModal(prev => ({ ...prev, attendees: prev.attendees.filter(a => a.id !== idToDelete) }));
        } else {
          const err = await response.json();
          alert(`Failed to delete: ${err.detail}`);
        }
      } catch (error) { alert("Server Offline."); }
    }
  };

  const handleDeleteRoster = async (serviceDate, serviceEvent) => {
    if (!userPermissions.canDelete) return alert("Access Denied.");
    
    if (!window.confirm(`CRITICAL WARNING: Are you sure you want to permanently delete the ENTIRE ${serviceEvent} session on ${serviceDate}? \n\nThis will erase ALL attendance records for this session from the database. This CANNOT be undone.`)) return;
    
    const logsToDelete = logs.filter(log => log.date === serviceDate && log.event === serviceEvent);
    let deletedCount = 0;
    const token = localStorage.getItem('kht_token');
    
    for (const log of logsToDelete) {
       try {
          const res = await fetch(`https://kht-backend.onrender.com/api/v1/attendance/${log.id}`, { 
            method: 'DELETE',
            headers: token ? { 'Authorization': `Bearer ${token}` } : {}
          });
          if (res.ok) deletedCount++;
       } catch (e) { console.error("Deletion loop error:", e); }
    }
    
    alert(`Successfully erased ${deletedCount} logs for this session from the cloud.`);
    fetchData();
  };

  const handleWipeMemberHistory = async (memberId, memberName) => {
    if (!userPermissions.canDelete) return alert("Access Denied");
    
    if (!window.confirm(`CRITICAL WARNING: Are you sure you want to completely WIPE all attendance history for ${memberName}? This will permanently erase every log associated with them.`)) return;
    
    const logsToDelete = logs.filter(log => log.memberId === memberId);
    let deletedCount = 0;
    const token = localStorage.getItem('kht_token');
    
    for (const log of logsToDelete) {
       try {
          const res = await fetch(`https://kht-backend.onrender.com/api/v1/attendance/${log.id}`, { 
            method: 'DELETE',
            headers: token ? { 'Authorization': `Bearer ${token}` } : {}
          });
          if (res.ok) deletedCount++;
       } catch (e) { console.error("Deletion loop error:", e); }
    }
    
    alert(`Successfully wiped ${deletedCount} historical logs for ${memberName}.`);
    fetchData();
  };

  const handleDeleteGuestLog = async (idToDelete) => {
    if (!userPermissions.canDelete) return alert("Access Denied.");
    
    if (window.confirm("WARNING: Are you sure you want to permanently delete this guest log?")) {
      const token = localStorage.getItem('kht_token');
      try {
        const response = await fetch(`https://kht-backend.onrender.com/api/v1/guests/${idToDelete}`, { 
          method: 'DELETE',
          headers: token ? { 'Authorization': `Bearer ${token}` } : {}
        });
        if (response.ok) {
          setGuestLogs(prev => prev.filter(g => g.id !== idToDelete));
        } else {
          const err = await response.json();
          alert(`Failed to delete: ${err.detail}`);
        }
      } catch (error) { alert("Server Offline."); }
    }
  };


  const generateNewQR = () => setQrSessionToken(`KHT-SECURE-${Math.random().toString(36).substring(2, 10).toUpperCase()}`);
  const handleCopyLink = () => { navigator.clipboard.writeText(qrFullUrl); setLinkCopied(true); setTimeout(() => setLinkCopied(false), 2000); };
  const downloadQRCode = async () => {
    try {
      const response = await fetch(qrImageUrl);
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `KHT_CheckIn_QR_${qrSessionToken}.png`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } catch (err) { console.error("Error downloading QR Code", err); }
  };

  const getStatusBadge = (status) => {
    switch (status) {
      case 'Present': return 'bg-emerald-100 text-emerald-700 border-emerald-200';
      case 'Absent': return 'bg-red-100 text-red-700 border-red-200';
      case 'Excused': return 'bg-yellow-100 text-yellow-700 border-yellow-200';
      default: return 'bg-slate-100 text-slate-700';
    }
  };
  const getTrendBadge = (trend) => {
    switch (trend) {
      case 'Blazing': return 'bg-gradient-to-r from-orange-500 to-red-500 text-white shadow-sm border-none';
      case 'Consistent': return 'bg-emerald-100 text-emerald-700 border-emerald-200';
      case 'Watch': return 'bg-yellow-100 text-yellow-700 border-yellow-200';
      case 'Declining': return 'bg-red-100 text-red-700 border-red-200';
      default: return 'bg-slate-100 text-slate-700';
    }
  };

  const aiContext = {
    pageTitle: "Attendance Intelligence",
    currentView: { activeTab, analyticsView },
    filters: { filterEvent, filterDate, perfStartDate, perfEndDate },
    permissions: userPermissions,
    liveSession: { kioskOnline, today: todayStr },
    stats: { totalPhysicalLogs, liveRostersCount: liveRosters.length, pastRostersCount: pastRosters.length },
    liveRosters: liveRosters.map(r => ({ date: r.date, event: r.event, totalPresent: r.totalPresent, totalAbsent: r.totalAbsent, totalExcused: r.totalExcused, attendees: r.attendees.map(a => ({ name: a.name, memberId: a.memberId, time: a.time, status: a.status })) })),
    pastRosters: pastRosters.map(r => ({ date: r.date, event: r.event, totalPresent: r.totalPresent, totalAbsent: r.totalAbsent, totalExcused: r.totalExcused })),
    serviceStats: serviceStats.map(({ event, totalPresent, sessionCount, avgAttendance }) => ({ event, totalPresent, sessionCount, avgAttendance })),
    memberTrends: memberAnalytics.map(({ memberId, name, type, lifetime, currentStreak, missedRecently, trend }) => ({ memberId, name, type, lifetime, currentStreak, missedRecently, trend })),
    specialGuests: {
      totalVisits: guestLogs.length,
      uniqueGuests: guestDirectory.length,
      guestDirectory: guestDirectory.map(({ title, name, ministry, totalVisits, firstVisit, lastVisit, lastEvent }) => ({ title, name, ministry, totalVisits, firstVisit, lastVisit, lastEvent })),
      recentVisits: guestVisitsSorted.slice(0, 100).map(({ title, name, ministry, role, event, date, time, partySize, notes }) => ({ title, name, ministry, role, event, date, time, partySize, notes }))
    },
    recentLogs: [...processedLogs].slice(0, 200).map(({ name, memberId, event, date, time, status, method }) => ({ name, memberId, event, date, time, status, method }))
  };

  return (
    <div className="flex min-h-screen bg-slate-50 relative font-sans text-slate-800">
      <Sidebar />

      <div className="flex-1 min-w-0 md:min-w-[auto] p-3 pb-24 md:p-6 h-screen overflow-y-auto">
        
        {/* --- MOBILE RESPONSIVE HEADER --- */}
        <div className="flex flex-col gap-3 md:gap-0 md:flex-row md:justify-between md:items-end mb-4 border-b border-slate-200 pb-3">
          <div>
            <h1 className="text-xl font-bold text-slate-800 leading-tight">Attendance Intelligence</h1>
            <p className="text-[10px] text-slate-500 uppercase tracking-widest mt-0.5">{isLoading ? "🔌 FETCHING LIVE DATABASES..." : "Physical Services & Eagle's Arena Tracking"}</p>
          </div>
          
          <div className="flex flex-wrap items-center gap-2 md:flex-nowrap md:gap-0 md:space-x-3 w-full md:w-auto">
            <div className="flex items-center bg-white border border-slate-200 rounded p-1 shadow-sm">
              <span className={`text-[9px] font-bold uppercase tracking-wider mr-1.5 ${kioskOnline ? 'text-slate-400' : 'text-red-500'}`}>Offline</span>
              <button onClick={toggleKioskStatus} className={`w-8 h-4 rounded-full p-0.5 transition-colors duration-300 flex ${kioskOnline ? 'bg-emerald-500 justify-end' : 'bg-slate-300 justify-start'}`}>
                <div className="bg-white w-3 h-3 rounded-full shadow-sm"></div>
              </button>
              <span className={`text-[9px] font-bold uppercase tracking-wider ml-1.5 ${kioskOnline ? 'text-emerald-500' : 'text-slate-400'}`}>Live</span>
            </div>

            <div className="bg-slate-200 p-0.5 rounded flex space-x-0.5 flex-1 md:flex-initial">
              <button onClick={() => setActiveTab('analytics')} className={`flex-1 md:flex-initial px-2 md:px-3 py-1 text-[9px] md:text-[10px] font-bold uppercase tracking-wider rounded transition-all ${activeTab === 'analytics' ? 'bg-white text-indigo-700 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}>📊 Analytics</button>
              <button onClick={() => setActiveTab('logs')} className={`flex-1 md:flex-initial px-2 md:px-3 py-1 text-[9px] md:text-[10px] font-bold uppercase tracking-wider rounded transition-all ${activeTab === 'logs' ? 'bg-white text-indigo-700 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}>📝 Raw Logs</button>
            </div>
            
            {userPermissions.canShareQR && (
              <button onClick={() => setShowQRModal(true)} className={`px-3 py-1.5 ${kioskOnline ? 'bg-emerald-500 hover:bg-emerald-600' : 'bg-slate-400 cursor-not-allowed'} text-white rounded transition-colors text-[10px] font-bold uppercase tracking-wider shadow-sm flex items-center`} disabled={!kioskOnline}>
                <span className="mr-1">📱</span> QR Kiosk
              </button>
            )}

            <button onClick={() => openGuestModal()} className="px-3 py-1.5 bg-amber-500 text-white rounded hover:bg-amber-600 transition-colors text-[10px] font-bold uppercase tracking-wider shadow-sm flex items-center">
              <span className="mr-1">🎤</span> Special Guest
            </button>

            <button onClick={() => {setShowLogModal(true); setSearchQuery(''); setSelectedSearchMember(null);}} className="px-3 py-1.5 bg-indigo-600 text-white rounded hover:bg-indigo-700 transition-colors text-[10px] font-bold uppercase tracking-wider shadow-sm flex items-center">
              <span className="mr-1">➕</span> Manual Entry
            </button>
          </div>
        </div>

        {activeTab === 'analytics' && (
          <div className="animate-fade-in space-y-4">
            <div className="flex space-x-2 border-b border-slate-200 pb-2 overflow-x-auto md:overflow-visible">
               <button onClick={() => setAnalyticsView('rosters')} className={`shrink-0 whitespace-nowrap md:shrink md:whitespace-normal px-4 py-1.5 text-xs font-bold uppercase tracking-widest rounded-t-md transition ${analyticsView === 'rosters' ? 'bg-slate-800 text-white' : 'bg-slate-100 text-slate-500 hover:bg-slate-200'}`}>📅 Live & Past Rosters</button>
               <button onClick={() => setAnalyticsView('services')} className={`shrink-0 whitespace-nowrap md:shrink md:whitespace-normal px-4 py-1.5 text-xs font-bold uppercase tracking-widest rounded-t-md transition ${analyticsView === 'services' ? 'bg-slate-800 text-white' : 'bg-slate-100 text-slate-500 hover:bg-slate-200'}`}>📈 Service Performance</button>
               <button onClick={() => setAnalyticsView('members')} className={`shrink-0 whitespace-nowrap md:shrink md:whitespace-normal px-4 py-1.5 text-xs font-bold uppercase tracking-widest rounded-t-md transition ${analyticsView === 'members' ? 'bg-slate-800 text-white' : 'bg-slate-100 text-slate-500 hover:bg-slate-200'}`}>👥 Member Trends</button>
               <button onClick={() => setAnalyticsView('guests')} className={`shrink-0 whitespace-nowrap md:shrink md:whitespace-normal px-4 py-1.5 text-xs font-bold uppercase tracking-widest rounded-t-md transition ${analyticsView === 'guests' ? 'bg-slate-800 text-white' : 'bg-slate-100 text-slate-500 hover:bg-slate-200'}`}>🎤 Special Guests</button>
            </div>

            {/* --- 1. LIVE & PAST ROSTERS VIEW --- */}
            {analyticsView === 'rosters' && (
               <div className="animate-slide-in-right space-y-6">
                  
                  {/* LIVE ROSTERS (TODAY) */}
                  <div className="bg-white rounded shadow-sm border border-emerald-300 overflow-x-auto md:overflow-hidden">
                     <div className="p-3 border-b border-emerald-200 bg-emerald-50 flex justify-between items-center">
                        <h2 className="text-emerald-900 font-bold text-[11px] uppercase tracking-wider flex items-center">
                           <span className="flex h-2 w-2 relative mr-2">
                             <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                             <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
                           </span>
                           LIVE TODAY'S ROSTERS ({todayStr})
                        </h2>
                     </div>
                     
                     {isLoading ? (
                        <div className="p-8 text-center text-emerald-800 text-xs font-bold animate-pulse">Syncing Services from Database...</div>
                     ) : liveRosters.length > 0 ? (
                        <table className="w-full text-left border-collapse min-w-[640px] md:min-w-0">
                           <thead>
                              <tr className="bg-emerald-800 text-white text-[9px] uppercase tracking-widest">
                                 <th className="p-2.5 font-bold border-r border-emerald-700 w-1/3">Event Type</th>
                                 <th className="p-2.5 font-bold text-center border-r border-emerald-700">Total Checked In</th>
                                 <th className="p-2.5 font-bold text-center border-r border-emerald-700">Absent / Excused</th>
                                 <th className="p-2.5 font-bold text-right">Actions</th>
                              </tr>
                           </thead>
                           <tbody className="text-xs divide-y divide-emerald-100">
                              {liveRosters.map((service, idx) => (
                                 <tr key={idx} className="hover:bg-emerald-50 transition-colors">
                                    <td className="p-2.5 border-r border-emerald-100 font-black text-emerald-800">{service.event}</td>
                                    <td className="p-2.5 text-center border-r border-emerald-100">
                                      <span className="bg-emerald-200 text-emerald-900 px-4 py-1 rounded-md shadow-sm font-black text-lg animate-pulse">{service.totalPresent}</span>
                                    </td>
                                    <td className="p-2.5 text-center border-r border-emerald-100 text-[10px] font-bold">
                                      <span className="text-red-500">{service.totalAbsent} Absent</span> <span className="text-slate-300 mx-1">|</span> <span className="text-yellow-600">{service.totalExcused} Excused</span>
                                    </td>
                                    <td className="p-2.5 text-right flex items-center justify-end space-x-2">
                                       <button onClick={() => setShowRosterModal(service)} className="px-3 py-1 bg-emerald-600 text-white text-[9px] font-bold uppercase tracking-wider rounded hover:bg-emerald-700 transition shadow-sm">
                                         Live Roster
                                       </button>
                                       <button onClick={() => handleEndSession(service.date, service.event)} className="px-3 py-1 bg-slate-800 text-white text-[9px] font-bold uppercase tracking-wider rounded hover:bg-slate-700 transition shadow-sm">
                                         End Session
                                       </button>
                                    </td>
                                 </tr>
                              ))}
                           </tbody>
                        </table>
                     ) : (
                        <div className="p-8 text-center bg-emerald-50/30">
                           <div className="text-2xl mb-2 opacity-50">📡</div>
                           <p className="text-emerald-800 font-bold text-sm">No services are currently active today.</p>
                           <p className="text-emerald-600/80 text-[10px] mt-1 uppercase tracking-widest">Use the Manual Entry button or turn on the QR Kiosk to start logging.</p>
                        </div>
                     )}
                  </div>

                  {/* PAST ROSTERS (ARCHIVED - GROUPED BY YEAR/MONTH) */}
                  <div className="bg-white rounded shadow-sm border border-slate-200 overflow-x-auto md:overflow-hidden">
                     <div className="p-3 border-b border-slate-100 bg-slate-50 flex justify-between items-center">
                        <h2 className="text-slate-900 font-bold text-[11px] uppercase tracking-wider">📅 Historical Service Records</h2>
                        <span className="text-[9px] text-slate-500 uppercase tracking-widest font-bold">Archived Sessions: {pastRosters.length}</span>
                     </div>
                     <table className="w-full text-left border-collapse min-w-[760px] md:min-w-0">
                        <thead>
                           <tr className="bg-slate-900 text-white text-[9px] uppercase tracking-widest">
                              <th className="p-2.5 font-bold border-r border-slate-700">Service Date</th>
                              <th className="p-2.5 font-bold border-r border-slate-700">Event Type</th>
                              <th className="p-2.5 font-bold text-center border-r border-slate-700">Total Present</th>
                              <th className="p-2.5 font-bold text-center border-r border-slate-700">Absent / Excused</th>
                              <th className="p-2.5 font-bold text-right">Actions</th>
                           </tr>
                        </thead>
                        <tbody className="text-xs divide-y divide-slate-100">
                           {Object.keys(groupedPastRosters).length === 0 ? (
                              <tr><td colSpan="5" className="p-6 text-center text-slate-500 text-xs">No past services recorded.</td></tr>
                           ) : (
                              Object.keys(groupedPastRosters).sort((a,b) => b - a).map(year => (
                                 <Fragment key={year}>
                                    
                                    {/* YEAR HEADER */}
                                    <tr onClick={() => toggleYear(year)} className="cursor-pointer bg-slate-200 hover:bg-slate-300 transition-colors border-y border-slate-300">
                                       <td colSpan="5" className="p-2.5 font-black text-slate-900 text-[11px] flex items-center">
                                          <span className="mr-2 text-slate-500 text-[9px]">{expandedYears[year] ? '▼' : '▶'}</span> {year} 
                                          <span className="ml-2 text-[8px] bg-slate-800 text-white px-1.5 py-0.5 rounded">{groupedPastRosters[year].total} Services</span>
                                       </td>
                                    </tr>

                                    {expandedYears[year] && Object.keys(groupedPastRosters[year].months).sort((a,b) => monthOrder[b] - monthOrder[a]).map(month => {
                                       const monthKey = `${year}-${month}`;
                                       const monthData = groupedPastRosters[year].months[month];
                                       return (
                                          <Fragment key={monthKey}>
                                             
                                             {/* MONTH HEADER */}
                                             <tr onClick={() => toggleMonth(monthKey)} className="cursor-pointer bg-slate-100 hover:bg-slate-200 transition-colors border-b border-slate-200">
                                                <td colSpan="5" className="p-2.5 pl-6 font-bold text-indigo-900 text-[10px] flex items-center">
                                                   <span className="mr-2 text-indigo-400 text-[8px]">{expandedMonths[monthKey] ? '▼' : '▶'}</span> {month} 
                                                   <span className="ml-2 text-[8px] bg-indigo-200 text-indigo-800 px-1.5 py-0.5 rounded">{monthData.total} Services</span>
                                                </td>
                                             </tr>

                                             {/* INDIVIDUAL SERVICES */}
                                             {expandedMonths[monthKey] && monthData.services.map((service, idx) => (
                                                <tr key={`${monthKey}-${idx}`} className="hover:bg-slate-50 transition-colors bg-white">
                                                   <td className="p-2.5 pl-10 border-r border-slate-100 font-bold text-slate-800 text-[10px] flex items-center">
                                                      <span className="w-1 h-1 bg-slate-300 rounded-full mr-2"></span>{service.date}
                                                   </td>
                                                   <td className="p-2.5 border-r border-slate-100 font-bold text-indigo-700">{service.event}</td>
                                                   <td className="p-2.5 text-center border-r border-slate-100">
                                                      <span className="bg-slate-100 border border-slate-200 text-slate-800 px-3 py-0.5 rounded shadow-sm font-bold">{service.totalPresent}</span>
                                                   </td>
                                                   <td className="p-2.5 text-center border-r border-slate-100 text-[10px] font-bold">
                                                      <span className="text-red-500">{service.totalAbsent} Absent</span> <span className="text-slate-300 mx-1">|</span> <span className="text-yellow-600">{service.totalExcused} Excused</span>
                                                   </td>
                                                   <td className="p-2.5 text-right flex items-center justify-end">
                                                      <button onClick={() => setShowRosterModal(service)} className="px-3 py-1 bg-slate-800 text-white text-[9px] font-bold uppercase tracking-wider rounded hover:bg-slate-700 transition shadow-sm">
                                                        View Roster
                                                      </button>
                                                      
                                                      {userPermissions.canDelete && (
                                                         <button onClick={() => handleDeleteRoster(service.date, service.event)} className="px-3 py-1 bg-red-50 text-red-600 border border-red-200 text-[9px] font-bold uppercase tracking-wider rounded hover:bg-red-100 transition shadow-sm ml-2">
                                                           Delete
                                                         </button>
                                                      )}
                                                   </td>
                                                </tr>
                                             ))}
                                          </Fragment>
                                       )
                                    })}
                                 </Fragment>
                              ))
                           )}
                        </tbody>
                     </table>
                  </div>
               </div>
            )}

            {/* --- 2. DENSE SERVICE PERFORMANCE GRID (WITH DATE SPAN) --- */}
            {analyticsView === 'services' && (
               <div className="animate-slide-in-right">
                  
                  {/* NEW: DATE SPAN FILTER */}
                  <div className="flex flex-wrap items-center gap-2 md:flex-nowrap md:gap-0 md:space-x-3 bg-white p-2 rounded shadow-sm border border-slate-200 mb-4 inline-flex">
                     <div className="flex items-center space-x-2">
                        <span className="text-[9px] font-bold text-slate-500 uppercase tracking-widest">From:</span>
                        <input type="date" value={perfStartDate} onChange={(e) => setPerfStartDate(e.target.value)} className="px-2 py-1 border border-slate-300 text-slate-700 rounded outline-none focus:border-indigo-500 text-[10px] bg-slate-50" />
                     </div>
                     <div className="flex items-center space-x-2">
                        <span className="text-[9px] font-bold text-slate-500 uppercase tracking-widest">To:</span>
                        <input type="date" value={perfEndDate} onChange={(e) => setPerfEndDate(e.target.value)} className="px-2 py-1 border border-slate-300 text-slate-700 rounded outline-none focus:border-indigo-500 text-[10px] bg-slate-50" />
                     </div>
                     {(perfStartDate || perfEndDate) && (
                        <button onClick={() => {setPerfStartDate(''); setPerfEndDate('');}} className="px-2 py-1 bg-red-50 text-red-600 font-bold text-[9px] uppercase tracking-wider rounded hover:bg-red-100 transition shadow-sm w-full md:w-auto">Clear Filter</button>
                     )}
                  </div>

                  <div className="grid grid-cols-2 md:grid-cols-6 gap-3 mb-4">
                    {serviceStats.map((stat, idx) => {
                      const shortName = stat.event.split(' (')[0];
                      return (
                        <div key={idx} className={`p-3 rounded shadow-sm border ${stat.colorClass} flex flex-col justify-between`}>
                          <p className="text-[8px] font-bold uppercase tracking-widest mb-2 opacity-80">{shortName}</p>
                          <div>
                            <h3 className="text-xl font-black leading-none mb-1">{stat.avgAttendance}</h3>
                            <p className="text-[7px] uppercase font-bold tracking-widest opacity-60">Avg. Attendees</p>
                          </div>
                          <div className="mt-3 pt-2 border-t border-black/10 flex justify-between">
                             <span className="text-[8px] font-bold opacity-80">Lifetme: {stat.totalPresent}</span>
                             <span className="text-[8px] font-bold opacity-80">Sess: {stat.sessionCount}</span>
                          </div>
                        </div>
                      )
                    })}
                  </div>

                  <div className="bg-white rounded shadow-sm border border-slate-200 overflow-x-auto md:overflow-hidden">
                     <div className="p-3 border-b border-slate-100 bg-slate-50 flex justify-between items-center">
                        <h2 className="text-slate-900 font-bold text-[11px] uppercase tracking-wider">Attendance Averages By Service</h2>
                        <span className="text-[9px] font-bold text-slate-500 uppercase tracking-widest">{perfStartDate || perfEndDate ? 'Filtered Data' : 'All-Time Data'}</span>
                     </div>
                     <table className="w-full text-left border-collapse min-w-[640px] md:min-w-0">
                        <thead>
                           <tr className="bg-slate-900 text-white text-[9px] uppercase tracking-widest">
                              <th className="p-2.5 font-bold border-r border-slate-700">Service / Event Name</th>
                              <th className="p-2.5 font-bold text-center border-r border-slate-700">Total Sessions Logged</th>
                              <th className="p-2.5 font-bold text-center border-r border-slate-700">Total Attendees</th>
                              <th className="p-2.5 font-bold text-center bg-indigo-900">Average Attendance (Per Session)</th>
                           </tr>
                        </thead>
                        <tbody className="text-xs divide-y divide-slate-100">
                           {serviceStats.map((stat, idx) => (
                              <tr key={idx} className="hover:bg-slate-50 transition-colors">
                                 <td className="p-2.5 border-r border-slate-100 font-bold text-slate-800">{stat.event}</td>
                                 <td className="p-2.5 text-center border-r border-slate-100 text-slate-600 font-mono">{stat.sessionCount}</td>
                                 <td className="p-2.5 text-center border-r border-slate-100 text-slate-600 font-mono">{stat.totalPresent}</td>
                                 <td className="p-2.5 text-center bg-indigo-50/30">
                                    <span className="text-sm font-bold text-indigo-700">{stat.avgAttendance}</span> <span className="text-[9px] text-slate-400 uppercase tracking-widest">/ session</span>
                                 </td>
                              </tr>
                           ))}
                        </tbody>
                     </table>
                  </div>
               </div>
            )}

            {/* --- 4. SPECIAL GUESTS (VISITING MINISTERS & NON-MEMBERS) --- */}
            {analyticsView === 'guests' && (
               <div className="animate-slide-in-right">
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-4">
                     <div className="bg-white p-4 rounded shadow-sm border border-slate-200 border-l-4 border-l-amber-500"><p className="text-[9px] font-bold text-slate-500 uppercase tracking-widest mb-1">Total Guest Visits</p><h3 className="text-xl font-bold text-slate-800">{guestLogs.length}</h3></div>
                     <div className="bg-white p-4 rounded shadow-sm border border-slate-200"><p className="text-[9px] font-bold text-slate-500 uppercase tracking-widest mb-1">Unique Guests</p><h3 className="text-xl font-bold text-slate-800">{guestDirectory.length}</h3></div>
                     <div className="bg-white p-4 rounded shadow-sm border border-slate-200"><p className="text-[9px] font-bold text-slate-500 uppercase tracking-widest mb-1">Visits This Month</p><h3 className="text-xl font-bold text-slate-800">{guestLogs.filter(g => (g.date || '').startsWith(todayStr.substring(0, 7))).length}</h3></div>
                     <div className="bg-white p-4 rounded shadow-sm border border-slate-200"><p className="text-[9px] font-bold text-slate-500 uppercase tracking-widest mb-1">Most Recent Guest</p><h3 className="text-sm font-bold text-slate-800 leading-tight">{guestVisitsSorted[0] ? `${guestVisitsSorted[0].title} ${guestVisitsSorted[0].name}`.trim() : '—'}</h3>{guestVisitsSorted[0] && <p className="text-[9px] text-slate-400 mt-0.5">{guestVisitsSorted[0].date}</p>}</div>
                  </div>

                  <div className="flex flex-col gap-2 md:gap-0 md:flex-row md:justify-between md:items-center mb-3">
                     <div className="flex flex-wrap items-center gap-2 md:flex-nowrap md:gap-0 md:space-x-2 w-full md:w-auto">
                        <input type="text" placeholder="Search name, ministry or phone..." value={guestSearch} onChange={(e) => setGuestSearch(e.target.value)} className="px-2 py-1 bg-white border border-slate-300 text-slate-700 rounded outline-none focus:border-amber-500 text-[10px] shadow-sm flex-1 md:flex-initial md:w-64" />
                        <div className="bg-slate-200 p-0.5 rounded flex space-x-0.5">
                           <button onClick={() => setGuestListMode('visits')} className={`px-2 md:px-3 py-1 text-[9px] md:text-[10px] font-bold uppercase tracking-wider rounded transition-all ${guestListMode === 'visits' ? 'bg-white text-amber-700 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}>Visit Log</button>
                           <button onClick={() => setGuestListMode('directory')} className={`px-2 md:px-3 py-1 text-[9px] md:text-[10px] font-bold uppercase tracking-wider rounded transition-all ${guestListMode === 'directory' ? 'bg-white text-amber-700 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}>Guest Directory</button>
                        </div>
                     </div>
                     <button onClick={() => openGuestModal()} className="px-3 py-1.5 bg-amber-500 text-white rounded hover:bg-amber-600 transition-colors text-[10px] font-bold uppercase tracking-wider shadow-sm flex items-center justify-center"><span className="mr-1">🎤</span> Log Special Guest</button>
                  </div>

                  {/* VISIT LOG (every guest appearance, newest first) */}
                  {guestListMode === 'visits' && (
                     <div className="bg-white rounded shadow-sm border border-slate-200 overflow-x-auto md:overflow-hidden">
                        <table className="w-full text-left border-collapse min-w-[760px] md:min-w-0">
                           <thead>
                              <tr className="bg-slate-900 text-white text-[9px] uppercase tracking-widest">
                                 <th className="p-2.5 font-bold border-r border-slate-700">Guest</th>
                                 <th className="p-2.5 font-bold border-r border-slate-700">Event & Date</th>
                                 <th className="p-2.5 font-bold border-r border-slate-700">Ministration</th>
                                 <th className="p-2.5 font-bold text-center border-r border-slate-700">Accompanied By</th>
                                 <th className="p-2.5 font-bold text-right">Actions</th>
                              </tr>
                           </thead>
                           <tbody className="text-[11px] divide-y divide-slate-100">
                              {isLoading ? (
                                <tr><td colSpan="5" className="p-12 text-center text-slate-500 text-xs font-bold uppercase tracking-widest"><span className="animate-pulse">Loading Live Database Logs...</span></td></tr>
                              ) : filteredGuestVisits.map((v) => (
                                 <tr key={v.id} className="hover:bg-slate-50 transition-colors">
                                    <td className="p-2.5 flex items-center border-r border-slate-100">
                                       <div onClick={() => { if (v.avatar) setLargePreviewSrc(v.avatar); }} className={`h-7 w-7 rounded-full bg-amber-100 text-amber-600 shrink-0 flex items-center justify-center font-bold mr-2 text-[10px] overflow-hidden ${v.avatar ? 'cursor-zoom-in hover:opacity-80 transition' : ''}`}>
                                         {v.avatar ? <img src={v.avatar} alt="avatar" className="h-full w-full object-cover" /> : v.name?.charAt(0) || "👤"}
                                       </div>
                                       <div>
                                         <div className="font-bold text-slate-800 mb-0.5">{v.title} {v.name}</div>
                                         <div className="text-[9px] text-slate-500">{v.ministry || 'Ministry not specified'}</div>
                                       </div>
                                    </td>
                                    <td className="p-2.5 border-r border-slate-100"><div className="font-bold text-indigo-700 text-xs">{v.event}</div><div className="text-[9px] text-slate-400 font-medium mt-0.5">{v.date} • {v.time}</div></td>
                                    <td className="p-2.5 border-r border-slate-100"><span className="px-2 py-0.5 rounded border bg-amber-50 text-amber-700 border-amber-200 text-[8px] font-bold uppercase tracking-widest shadow-sm">{v.role}</span>{v.notes && <div className="text-[9px] text-slate-400 italic mt-1">{v.notes}</div>}</td>
                                    <td className="p-2.5 border-r border-slate-100 text-center font-bold text-slate-600">{v.partySize > 0 ? `+${v.partySize}` : '—'}</td>
                                    <td className="p-2.5 text-right">
                                       <div className="flex items-center justify-end space-x-2">
                                          <button onClick={() => setShowGuestHistoryId(v.guestId)} className="px-2 py-1 bg-indigo-50 text-indigo-700 font-bold text-[9px] uppercase tracking-wider rounded hover:bg-indigo-100 transition shadow-sm">History</button>
                                          {userPermissions.canDelete && (
                                             <button onClick={() => handleDeleteGuestLog(v.id)} className="px-2 py-1 bg-red-50 text-red-600 font-bold text-[9px] uppercase tracking-wider rounded hover:bg-red-100 transition shadow-sm">Delete</button>
                                          )}
                                       </div>
                                    </td>
                                 </tr>
                              ))}
                              {!isLoading && filteredGuestVisits.length === 0 && (
                                 <tr><td colSpan="5" className="p-6 text-center text-slate-500 text-xs">{guestLogs.length === 0 ? 'No special guests logged yet. Use "Log Special Guest" to record a visiting pastor, prophet or minister.' : 'No guests match your search.'}</td></tr>
                              )}
                           </tbody>
                        </table>
                     </div>
                  )}

                  {/* GUEST DIRECTORY (one row per guest, with total visits) */}
                  {guestListMode === 'directory' && (
                     <div className="bg-white rounded shadow-sm border border-slate-200 overflow-x-auto md:overflow-hidden">
                        <table className="w-full text-left border-collapse min-w-[760px] md:min-w-0">
                           <thead>
                              <tr className="bg-slate-900 text-white text-[9px] uppercase tracking-widest">
                                 <th className="p-2.5 font-bold border-r border-slate-700">Guest</th>
                                 <th className="p-2.5 font-bold border-r border-slate-700">Ministry & Contact</th>
                                 <th className="p-2.5 font-bold text-center border-r border-slate-700">Total Visits</th>
                                 <th className="p-2.5 font-bold border-r border-slate-700">Last Visit</th>
                                 <th className="p-2.5 font-bold text-right">Actions</th>
                              </tr>
                           </thead>
                           <tbody className="text-[11px] divide-y divide-slate-100">
                              {filteredGuestDirectory.map((g) => (
                                 <tr key={g.guestId} className="hover:bg-slate-50 transition-colors">
                                    <td className="p-2.5 flex items-center border-r border-slate-100">
                                       <div onClick={() => { if (g.avatar) setLargePreviewSrc(g.avatar); }} className={`h-7 w-7 rounded-full bg-amber-100 text-amber-600 shrink-0 flex items-center justify-center font-bold mr-2 text-[10px] overflow-hidden ${g.avatar ? 'cursor-zoom-in hover:opacity-80 transition' : ''}`}>
                                         {g.avatar ? <img src={g.avatar} alt="avatar" className="h-full w-full object-cover" /> : g.name?.charAt(0) || "👤"}
                                       </div>
                                       <div>
                                         <div className="font-bold text-slate-800 mb-0.5">{g.title} {g.name}</div>
                                         <div className="text-[9px] text-slate-500 font-mono">ID: {g.guestId}</div>
                                       </div>
                                    </td>
                                    <td className="p-2.5 border-r border-slate-100"><div className="font-bold text-slate-700">{g.ministry || 'Ministry not specified'}</div><div className="text-[9px] text-slate-400 mt-0.5">{g.phone || 'No phone on record'}</div></td>
                                    <td className="p-2.5 border-r border-slate-100 text-center"><span className="text-sm font-bold text-slate-700 bg-slate-100 border border-slate-200 px-3 py-0.5 rounded shadow-sm">{g.totalVisits}</span></td>
                                    <td className="p-2.5 border-r border-slate-100"><div className="font-bold text-slate-700">{g.lastVisit}</div><div className="text-[9px] text-indigo-600 font-bold mt-0.5">{g.lastEvent}</div></td>
                                    <td className="p-2.5 text-right">
                                       <div className="flex items-center justify-end space-x-2">
                                          <button onClick={() => setShowGuestHistoryId(g.guestId)} className="px-2 py-1 bg-indigo-50 text-indigo-700 font-bold text-[9px] uppercase tracking-wider rounded hover:bg-indigo-100 transition shadow-sm">View History</button>
                                          <button onClick={() => openGuestModal(g)} className="px-2 py-1 bg-amber-50 text-amber-700 font-bold text-[9px] uppercase tracking-wider rounded hover:bg-amber-100 transition shadow-sm">Log Again</button>
                                       </div>
                                    </td>
                                 </tr>
                              ))}
                              {filteredGuestDirectory.length === 0 && (
                                 <tr><td colSpan="5" className="p-6 text-center text-slate-500 text-xs">{guestLogs.length === 0 ? 'No special guests logged yet.' : 'No guests match your search.'}</td></tr>
                              )}
                           </tbody>
                        </table>
                     </div>
                  )}
               </div>
            )}

            {/* --- 3. MEMBER TRENDS --- */}
            {analyticsView === 'members' && (
               <div className="animate-slide-in-right">
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-4">
                     <div className="bg-white p-4 rounded shadow-sm border border-slate-200"><p className="text-[9px] font-bold text-slate-500 uppercase tracking-widest mb-1">Tracked Members</p><h3 className="text-xl font-bold text-slate-800">{memberAnalytics.length}</h3></div>
                     <div className="bg-gradient-to-br from-orange-500 to-red-500 p-4 rounded shadow-sm text-white"><p className="text-[9px] font-bold text-orange-100 uppercase tracking-widest mb-1">🔥 Blazing (Consistent)</p><h3 className="text-xl font-bold">{memberAnalytics.filter(m => m.trend === 'Blazing').length}</h3></div>
                     <div className="bg-white p-4 rounded shadow-sm border border-slate-200 border-l-4 border-l-emerald-500"><p className="text-[9px] font-bold text-slate-500 uppercase tracking-widest mb-1">Consistent Regulars</p><h3 className="text-xl font-bold text-slate-800">{memberAnalytics.filter(m => m.trend === 'Consistent').length}</h3></div>
                     <div className="bg-white p-4 rounded shadow-sm border border-slate-200 border-l-4 border-l-red-500"><p className="text-[9px] font-bold text-red-500 uppercase tracking-widest mb-1">Declining (At Risk)</p><h3 className="text-xl font-bold text-red-600">{memberAnalytics.filter(m => m.trend === 'Declining').length}</h3></div>
                  </div>
                  <div className="bg-white rounded shadow-sm border border-slate-200 overflow-x-auto md:overflow-hidden">
                     <table className="w-full text-left border-collapse min-w-[760px] md:min-w-0">
                        <thead>
                           <tr className="bg-slate-50 border-b border-slate-200 text-[9px] uppercase tracking-widest text-slate-500">
                              <th className="p-3 font-semibold">Member</th><th className="p-3 font-semibold text-center">Platform</th><th className="p-3 font-semibold text-center">Lifetime Attds</th><th className="p-3 font-semibold text-center">Current Streak</th><th className="p-3 font-semibold text-center">Engagement Trend</th><th className="p-3 font-semibold text-right">Actions</th>
                           </tr>
                        </thead>
                        <tbody className="text-xs divide-y divide-slate-100">
                           {memberAnalytics.map((member) => (
                           <tr key={member.memberId} className="hover:bg-slate-50 transition-colors">
                              <td className="p-3"><div className="font-bold text-slate-800 text-sm mb-0.5">{member.name}</div><div className="text-[9px] text-slate-500 font-mono">ID: {member.memberId}</div></td>
                              <td className="p-3 text-center"><span className={`px-2 py-0.5 rounded text-[8px] font-bold uppercase tracking-wider ${member.type === 'Online (EA)' ? 'bg-blue-100 text-blue-700' : 'bg-emerald-100 text-emerald-700'}`}>{member.type}</span></td>
                              <td className="p-3 text-center"><span className="text-sm font-bold text-slate-700 bg-slate-100 border border-slate-200 px-3 py-0.5 rounded shadow-sm">{member.lifetime}</span></td>
                              <td className="p-3 text-center">{member.type === 'Online (EA)' ? <span className="text-slate-400 text-[9px] uppercase">Auto-Sync</span> : member.currentStreak > 0 ? <span className="font-bold text-emerald-600">{member.currentStreak} weeks</span> : <span className="font-bold text-red-500">Missed {member.missedRecently}</span>}</td>
                              <td className="p-3 text-center"><span className={`px-2.5 py-1 rounded-full text-[9px] font-bold uppercase tracking-widest border shadow-sm ${getTrendBadge(member.trend)}`}>{member.trend === 'Blazing' && <span className="mr-1">🔥</span>}{member.trend === 'Declining' && <span className="mr-1">📉</span>}{member.trend}</span></td>
                              <td className="p-3 text-right">
                                 <div className="flex items-center justify-end space-x-2">
                                    <button onClick={() => setShowHistoryModal(member)} className="px-2 py-1 bg-indigo-50 text-indigo-700 font-bold text-[9px] uppercase tracking-wider rounded hover:bg-indigo-100 transition shadow-sm">View History</button>
                                    
                                    {/* MASS DELETE FOR INDIVIDUAL MEMBER */}
                                    {userPermissions.canDelete && (
                                       <button onClick={() => handleWipeMemberHistory(member.memberId, member.name)} className="px-2 py-1 bg-red-50 text-red-600 font-bold text-[9px] uppercase tracking-wider rounded hover:bg-red-100 transition shadow-sm">Wipe Logs</button>
                                    )}
                                 </div>
                              </td>
                           </tr>
                           ))}
                        </tbody>
                     </table>
                  </div>
               </div>
            )}
          </div>
        )}

        {/* --- RAW LOGS --- */}
        {activeTab === 'logs' && (
          <div className="animate-fade-in">
            <div className="flex flex-col gap-3 md:gap-0 md:flex-row md:justify-between md:items-center mb-3">
              <div className="flex space-x-2 w-full md:w-auto">
                <input type="date" value={filterDate} onChange={(e) => setFilterDate(e.target.value)} className="px-2 py-1 bg-white border border-slate-300 text-slate-700 rounded outline-none focus:border-indigo-500 text-[10px] shadow-sm flex-1 md:flex-initial" />
                <select value={filterEvent} onChange={(e) => setFilterEvent(e.target.value)} className="px-2 py-1 bg-white border border-slate-300 text-slate-700 rounded outline-none focus:border-indigo-500 text-[10px] shadow-sm cursor-pointer flex-1 md:flex-initial">
                   <option value="All">All Events</option>
                   {EVENT_TYPES.map(e => <option key={e} value={e}>{e}</option>)}
                </select>
              </div>
              <div className="flex justify-between md:justify-end w-full md:w-auto space-x-3 items-center">
                 <div className="text-[11px] text-slate-500">Total Logs: <strong className="text-slate-800">{totalPhysicalLogs}</strong></div>
                 <button onClick={() => setShowReconcileModal(true)} className="px-3 py-1 bg-slate-800 text-white font-bold text-[10px] uppercase tracking-wider rounded shadow-sm hover:bg-slate-700 transition">
                    🔄 Close Service
                 </button>
              </div>
            </div>
            <div className="bg-white rounded shadow-sm border border-slate-200 overflow-x-auto md:overflow-hidden">
              <table className="w-full text-left border-collapse min-w-[760px] md:min-w-0">
                <thead>
                  <tr className="bg-slate-900 text-white text-[9px] uppercase tracking-widest">
                     <th className="p-2.5 font-bold border-r border-slate-700">Member Details</th>
                     <th className="p-2.5 font-bold border-r border-slate-700">Event & Date</th>
                     <th className="p-2.5 font-bold border-r border-slate-700">Time & Method</th>
                     <th className="p-2.5 font-bold text-center border-r border-slate-700">Status</th>
                     <th className="p-2.5 font-bold text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="text-[11px] divide-y divide-slate-100">
                  {isLoading ? (
                    <tr><td colSpan="5" className="p-12 text-center text-slate-500 text-xs font-bold uppercase tracking-widest"><span className="animate-pulse">Loading Live Database Logs...</span></td></tr>
                  ) : processedLogs.map((log) => (
                    <tr key={log.id} className="hover:bg-slate-50 transition-colors group">
                      <td className="p-2.5 border-r border-slate-100"><div className="font-bold text-slate-800 mb-0.5">{log.name}</div><div className="text-[9px] text-slate-500 font-mono">ID: {log.memberId}</div></td>
                      <td className="p-2.5 border-r border-slate-100"><div className="font-bold text-indigo-700 text-xs">{log.event}</div><div className="text-[9px] text-slate-400 font-medium mt-0.5">{log.date}</div></td>
                      <td className="p-2.5 border-r border-slate-100"><div className="font-bold text-slate-700">{log.time}</div><div className="text-[8px] text-slate-400 uppercase tracking-wider mt-0.5">{log.method}</div></td>
                      <td className="p-2.5 border-r border-slate-100 text-center"><span className={`px-2 py-0.5 rounded border text-[8px] font-bold uppercase tracking-widest shadow-sm ${getStatusBadge(log.status)}`}>{log.status}</span></td>
                      <td className="p-2.5 text-right">
                        {userPermissions.canDelete && (
                          <button onClick={() => handleDelete(log.id)} className="text-red-400 hover:text-red-600 font-bold text-[9px] uppercase tracking-wider transition-colors opacity-0 group-hover:opacity-100">Delete</button>
                        )}
                      </td>
                    </tr>
                  ))}
                  {!isLoading && processedLogs.length === 0 && (
                    <tr><td colSpan="5" className="p-6 text-center text-slate-500 text-xs">No records found.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      <FloatingAI pageKey="attendance" aiContext={aiContext} />

      {/* --- STRICT MANUAL ENTRY MODAL WITH CUSTOM TIME & DUPLICATE PROTECTION --- */}
      {showLogModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-md overflow-hidden border border-slate-200 animate-slide-in-right">
            <div className="bg-indigo-600 p-4 flex justify-between items-center text-white">
              <div><h3 className="font-bold text-xs uppercase tracking-wider">Manual Attendance</h3><p className="text-[9px] text-indigo-200 mt-0.5">Smart Search & Custom Time Logging.</p></div>
              <button onClick={() => setShowLogModal(false)} className="text-indigo-200 hover:text-white text-lg">✕</button>
            </div>
            <form onSubmit={handleManualLog} className="p-5">
              <div className="mb-4 relative">
                <label className="block text-[9px] font-bold text-slate-500 uppercase mb-1">Search & Verify Member</label>
                {selectedSearchMember ? (
                  <div className="flex items-center justify-between border border-emerald-300 bg-emerald-50 rounded-md p-2 shadow-sm">
                    <div><div className="text-[11px] font-bold text-emerald-800">✅ {selectedSearchMember.firstName} {selectedSearchMember.lastName}</div><div className="text-[9px] text-emerald-600 font-mono mt-0.5">{selectedSearchMember.displayId} • {selectedSearchMember.phone}</div></div>
                    <button type="button" onClick={() => {setSelectedSearchMember(null); setSearchQuery('');}} className="text-emerald-500 hover:text-emerald-700 text-[10px] font-bold uppercase bg-emerald-100 px-2 py-1 rounded">Change</button>
                  </div>
                ) : (
                  <div>
                    <input name="searchName" type="text" placeholder="Type name or ANY phone format (e.g. 024, +233, 246...)" value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} className="w-full border-2 border-indigo-300 rounded p-1.5 text-xs text-slate-700 focus:border-indigo-500 focus:outline-none shadow-inner" autoComplete="off" />
                    {searchQuery.length > 1 && searchResults.length === 0 && (
                      <div className="mt-1 text-[10px] text-red-500 font-bold">No member found. They must be in the directory first.</div>
                    )}
                    {searchResults.length > 0 && (
                      <div className="absolute z-10 w-full mt-1 bg-white border border-indigo-200 rounded-md shadow-xl overflow-hidden">
                        {searchResults.map(member => (
                          <div key={member.id} onClick={() => setSelectedSearchMember(member)} className="p-3 hover:bg-indigo-50 cursor-pointer border-b border-slate-100 last:border-0 flex justify-between items-center">
                            <div>
                               <div className="text-[11px] font-bold text-slate-800">{member.firstName} {member.lastName}</div>
                               <div className="text-[9px] text-slate-500 mt-0.5">{member.phone}</div>
                            </div>
                            <div className="text-[9px] font-mono text-indigo-400 bg-indigo-50 px-2 py-1 rounded">{member.displayId}</div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
              <div className="grid grid-cols-2 gap-2 mb-4">
                <div>
                   <label className="block text-[9px] font-bold text-slate-500 uppercase mb-1">Event Type (Auto-Detected)</label>
                   <select name="event" defaultValue={getSuggestedEvent()} className="w-full border border-slate-300 rounded p-1.5 text-[11px] text-slate-700 focus:border-indigo-500 focus:outline-none bg-white">
                      {EVENT_TYPES.map(e => <option key={e} value={e}>{e}</option>)}
                   </select>
                </div>
                <div><label className="block text-[9px] font-bold text-slate-500 uppercase mb-1">Date</label><input required name="date" type="date" defaultValue={todayStr} className="w-full border border-slate-300 rounded p-1.5 text-[11px] text-slate-700 focus:border-indigo-500 focus:outline-none" /></div>
              </div>
              <div className="grid grid-cols-2 gap-2 mb-5">
                <div>
                  <label className="block text-[9px] font-bold text-slate-500 uppercase mb-1">Status</label>
                  <select name="status" className="w-full border border-slate-300 rounded p-1.5 text-[11px] text-slate-700 focus:border-indigo-500 focus:outline-none bg-white"><option value="Present">Present</option><option value="Excused">Excused Absence</option><option value="Absent">Absent</option></select>
                </div>
                <div>
                  <label className="block text-[9px] font-bold text-indigo-500 uppercase mb-1">Custom Arrival Time</label>
                  <input required name="time" type="time" defaultValue={new Date().toTimeString().substring(0, 5)} className="w-full border-2 border-indigo-200 bg-indigo-50/50 rounded p-1.5 text-[11px] text-indigo-800 font-bold focus:border-indigo-500 focus:outline-none" />
                </div>
              </div>
              <div className="pt-3 flex justify-end space-x-2 border-t border-slate-100">
                <button type="button" onClick={() => setShowLogModal(false)} className="px-3 py-1.5 bg-white border border-slate-300 text-slate-700 rounded hover:bg-slate-50 transition text-[9px] font-bold uppercase tracking-wider">Cancel</button>
                <button type="submit" className="px-3 py-1.5 bg-indigo-600 text-white rounded hover:bg-indigo-700 transition text-[9px] font-bold uppercase tracking-wider shadow-sm">Save Log</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* --- PAST SERVICE ROSTER MODAL --- */}
      {showRosterModal && (
        <div className="fixed inset-0 bg-slate-900/70 backdrop-blur-sm z-[90] flex items-center justify-center p-4">
          <div className="bg-white rounded shadow-2xl w-full max-w-4xl h-[85vh] overflow-hidden border border-slate-200 flex flex-col animate-scale-in">
            <div className="bg-slate-900 p-4 flex flex-wrap md:flex-nowrap gap-2 justify-between items-center text-white shrink-0">
              <div>
                 <h3 className="font-bold text-base tracking-wide flex items-center"><span className="mr-2">📅</span> {showRosterModal.event}</h3>
                 <p className="text-[10px] text-slate-400 uppercase tracking-widest mt-1">Service Date: {showRosterModal.date}</p>
              </div>
              <div className="flex items-center space-x-2 md:space-x-4">
                 <div className="bg-slate-800 border border-slate-700 px-3 py-1 rounded text-[10px] font-bold flex space-x-2 md:space-x-3">
                   <span className="text-emerald-400">Present: {showRosterModal.totalPresent}</span>
                   <span className="text-slate-500">|</span>
                   <span className="text-red-400">Absent: {showRosterModal.totalAbsent}</span>
                 </div>
                 <button onClick={() => setShowRosterModal(null)} className="text-slate-400 hover:text-white text-xl font-bold">✕</button>
              </div>
            </div>
            
            <div className="flex-1 overflow-y-auto bg-slate-50 p-3 md:p-6">
              <table className="w-full text-left border-collapse bg-white rounded shadow-sm border border-slate-200 min-w-[640px] md:min-w-0">
                <thead>
                  <tr className="bg-slate-100 border-b border-slate-200 text-[9px] uppercase tracking-widest text-slate-500">
                     <th className="p-3 font-bold border-r border-slate-200">Member Details</th>
                     <th className="p-3 font-bold border-r border-slate-200">Check-In Time</th>
                     <th className="p-3 font-bold border-r border-slate-200">Method</th>
                     <th className="p-3 font-bold text-center border-r border-slate-200">Status</th>
                     {userPermissions.canDelete && <th className="p-3 font-bold text-right">Actions</th>}
                  </tr>
                </thead>
                <tbody className="text-xs divide-y divide-slate-100">
                  {showRosterModal.attendees.map((a, idx) => (
                    <tr key={idx} className="hover:bg-slate-50 transition-colors">
                      <td className="p-3 border-r border-slate-100"><div className="font-bold text-slate-800">{a.name}</div><div className="text-[9px] text-slate-500 font-mono mt-0.5">ID: {a.memberId}</div></td>
                      <td className="p-3 border-r border-slate-100 font-bold text-slate-700">{a.time || '--:--'}</td>
                      <td className="p-3 border-r border-slate-100 text-[9px] font-bold text-slate-400 uppercase tracking-widest">{a.method}</td>
                      <td className="p-3 border-r border-slate-100 text-center"><span className={`px-2 py-0.5 rounded border text-[8px] font-bold uppercase tracking-widest shadow-sm ${getStatusBadge(a.status)}`}>{a.status}</span></td>
                      
                      {/* --- INDIVIDUAL LOG DELETION INSIDE ROSTER --- */}
                      {userPermissions.canDelete && (
                        <td className="p-3 text-right">
                          <button onClick={() => handleDelete(a.id)} className="text-red-500 hover:text-red-700 font-bold text-[9px] uppercase tracking-wider transition-colors">Delete</button>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* --- RECONCILE MODAL --- */}
      {showReconcileModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-md overflow-hidden border border-slate-200">
            <div className="bg-slate-900 p-4 flex justify-between items-center text-white">
              <div><h3 className="font-bold text-xs uppercase tracking-wider">Close Service & Reconcile</h3><p className="text-[9px] text-slate-400 mt-0.5">Automatically log missing members as absent.</p></div>
              <button onClick={() => setShowReconcileModal(false)} className="text-slate-400 hover:text-white text-lg">✕</button>
            </div>
            <form onSubmit={handleReconcile} className="p-5">
              <div className="bg-yellow-50 border border-yellow-200 p-3 rounded mb-4">
                 <p className="text-[10px] text-yellow-800 leading-relaxed font-medium">This action will scan the entire Member Directory. Anyone who is <strong>not</strong> already marked Present or Excused for the selected event will be automatically marked as <strong>Absent</strong>.</p>
              </div>
              <div className="grid grid-cols-2 gap-2 mb-5">
                <div>
                   <label className="block text-[9px] font-bold text-slate-500 uppercase mb-1">Select Event To Close</label>
                   <select name="event" defaultValue={getSuggestedEvent()} className="w-full border border-slate-300 rounded p-1.5 text-[11px] text-slate-700 focus:border-slate-500 focus:outline-none bg-white">
                      {EVENT_TYPES.map(e => <option key={e} value={e}>{e}</option>)}
                   </select>
                </div>
                <div><label className="block text-[9px] font-bold text-slate-500 uppercase mb-1">Date of Event</label><input required name="date" type="date" defaultValue={todayStr} className="w-full border border-slate-300 rounded p-1.5 text-[11px] text-slate-700 focus:border-slate-500 focus:outline-none" /></div>
              </div>
              <div className="pt-3 flex justify-end space-x-2 border-t border-slate-100">
                <button type="button" onClick={() => setShowReconcileModal(false)} className="px-3 py-1.5 bg-white border border-slate-300 text-slate-700 rounded hover:bg-slate-50 transition text-[9px] font-bold uppercase tracking-wider">Cancel</button>
                <button type="submit" className="px-3 py-1.5 bg-slate-900 text-white rounded hover:bg-black transition text-[9px] font-bold uppercase tracking-wider shadow-sm">Execute Auto-Absence</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* --- QR CODE DISPLAY MODAL --- */}
      {showQRModal && kioskOnline && userPermissions.canShareQR && (
        <div className="fixed inset-0 bg-slate-900/80 backdrop-blur-sm z-[80] flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-lg overflow-hidden border-4 border-emerald-500 flex flex-col max-h-[90vh]">
            <div className="bg-emerald-500 p-5 text-center text-white relative">
              <h2 className="text-xl font-bold tracking-wider">Kingdom Hill</h2>
              <p className="text-emerald-100 text-[9px] uppercase tracking-widest mt-1">Smart Check-In Kiosk • LIVE</p>
              <button onClick={() => setShowQRModal(false)} className="absolute top-3 right-4 text-emerald-100 hover:text-white text-lg font-bold">✕</button>
            </div>
            
            <div className="p-6 flex flex-col items-center text-center overflow-y-auto flex-1">
              <p className="text-slate-800 font-bold text-lg mb-1">Welcome to Church!</p>
              <p className="text-slate-500 text-[11px] mb-4">Scan this code with your phone camera to check in instantly.</p>
              
              <div className="bg-white p-3 rounded-xl border border-slate-200 shadow-inner mb-4 relative group">
                <img src={qrImageUrl} alt="Check-In QR Code" className="w-56 h-56 mx-auto" />
                <div className="absolute inset-0 bg-black/60 rounded-xl opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                  <button onClick={downloadQRCode} className="bg-emerald-500 hover:bg-emerald-600 text-white px-3 py-1.5 rounded-lg font-bold text-xs uppercase tracking-wider flex items-center shadow-lg">
                    <span className="mr-2">📥</span> Download Print File
                  </button>
                </div>
              </div>

              <div className="w-full bg-slate-50 p-4 rounded-lg border border-slate-200 mb-2">
                <div className="flex justify-between items-center mb-2">
                  <p className="text-[9px] font-bold text-slate-500 uppercase tracking-widest">Or manually share check-in link:</p>
                  <span className="text-[9px] font-mono bg-emerald-100 text-emerald-700 px-2 py-0.5 rounded ml-2 shadow-sm">Session: {qrSessionToken}</span>
                </div>
                
                <div className="flex items-center bg-white border border-slate-300 rounded p-1 mb-3">
                  <input type="text" readOnly value={qrFullUrl} className="bg-transparent flex-1 text-[9px] text-slate-500 outline-none px-2 font-mono" />
                  <button 
                    onClick={handleCopyLink} 
                    className={`${linkCopied ? 'bg-green-500' : 'bg-slate-800'} text-white px-2 py-1 rounded text-[9px] font-bold hover:bg-slate-700 transition uppercase tracking-wider shadow-sm`}
                  >
                    {linkCopied ? '✓ Copied' : 'Copy'}
                  </button>
                </div>

                <button onClick={generateNewQR} className="w-full border border-indigo-300 text-indigo-600 hover:bg-indigo-50 py-1.5 rounded text-[10px] font-bold uppercase tracking-wider transition">
                  🔄 Rollout New Code
                </button>
              </div>
            </div>
            <div className="p-3 bg-slate-50 border-t border-slate-200 text-center">
              <button onClick={() => setShowQRModal(false)} className="bg-slate-800 hover:bg-slate-700 text-white w-full py-2 rounded font-bold uppercase tracking-wider transition shadow-sm text-xs">
                Close Kiosk Display
              </button>
            </div>
          </div>
        </div>
      )}

      {/* --- SPECIAL GUEST ENTRY MODAL --- */}
      {showGuestModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[75] flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-md max-h-[92vh] overflow-y-auto border border-slate-200 animate-slide-in-right">
            <div className="bg-amber-500 p-4 flex justify-between items-center text-white">
              <div><h3 className="font-bold text-xs uppercase tracking-wider">Special Guest Attendance</h3><p className="text-[9px] text-amber-100 mt-0.5">Visiting pastors, prophets, ministers & other non-members.</p></div>
              <button onClick={() => setShowGuestModal(false)} className="text-amber-100 hover:text-white text-lg">✕</button>
            </div>
            <form onSubmit={handleGuestLog} className="p-5">
              
              {/* --- NEW CLOUDINARY GUEST PHOTO UI --- */}
              <div className="flex items-center mb-5 border-b border-slate-100 pb-5">
                <div onClick={() => { if (previewImage) setLargePreviewSrc(previewImage); }} className={`h-14 w-14 rounded-full bg-slate-200 flex items-center justify-center text-xl font-bold text-slate-400 border-2 border-dashed border-slate-400 mr-4 overflow-hidden shrink-0 ${previewImage ? 'cursor-zoom-in border-solid border-amber-400' : ''}`}>
                  {previewImage ? <img src={previewImage} alt="Profile" className="h-full w-full object-cover" /> : (guestForm.name ? guestForm.name.charAt(0) : "👤")}
                </div>
                <div>
                  <input type="file" ref={fileInputRef} onChange={handleImageUpload} className="hidden" accept="image/*" />
                  <div className="flex space-x-2 mb-1">
                    <button type="button" onClick={() => fileInputRef.current.click()} disabled={isUploading} className="px-2 py-1 bg-white border border-slate-300 rounded text-[9px] font-bold text-slate-700 hover:bg-slate-50 transition shadow-sm uppercase tracking-wider disabled:opacity-50">
                      {isUploading ? "⏳ Uploading..." : "📷 Guest Photo (Optional)"}
                    </button>
                    {previewImage && <button type="button" onClick={() => setPreviewImage(null)} className="px-2 py-1 bg-white border border-red-200 text-red-500 rounded text-[9px] font-bold hover:bg-red-50 transition shadow-sm uppercase tracking-wider">🗑️</button>}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2 mb-4">
                <div>
                  <label className="block text-[9px] font-bold text-slate-500 uppercase mb-1">Title</label>
                  <select value={guestForm.title} onChange={(e) => setGuestForm(p => ({ ...p, title: e.target.value }))} className="w-full border border-slate-300 rounded p-1.5 text-[11px] text-slate-700 focus:border-amber-500 focus:outline-none bg-white">
                    {GUEST_TITLES.map(t => <option key={t || 'none'} value={t}>{t || '(No title)'}</option>)}
                  </select>
                </div>
                <div className="col-span-2 relative">
                  <label className="block text-[9px] font-bold text-slate-500 uppercase mb-1">Full Name</label>
                  <input name="guestName" required type="text" placeholder="Guest's full name" value={guestForm.name} onChange={(e) => setGuestForm(p => ({ ...p, name: e.target.value, guestId: '' }))} className="w-full border-2 border-amber-300 rounded p-1.5 text-xs text-slate-700 focus:border-amber-500 focus:outline-none shadow-inner" autoComplete="off" />
                  {guestForm.guestId && (
                    <div className="mt-1 text-[9px] font-bold text-emerald-600">↩ Returning guest • {(guestDirectory.find(g => g.guestId === guestForm.guestId) || {}).totalVisits || 0} previous visit(s)</div>
                  )}
                  {guestSuggestions.length > 0 && (
                    <div className="absolute z-10 w-full mt-1 bg-white border border-amber-200 rounded-md shadow-xl overflow-hidden">
                      {guestSuggestions.map(g => (
                        <div key={g.guestId} onClick={() => {setGuestForm({ guestId: g.guestId, title: g.title || '', name: g.name, ministry: g.ministry || '', phone: g.phone || '', avatar: g.avatar || null }); setPreviewImage(g.avatar || null);}} className="p-3 hover:bg-amber-50 cursor-pointer border-b border-slate-100 last:border-0 flex justify-between items-center">
                          <div>
                            <div className="text-[11px] font-bold text-slate-800">{g.title} {g.name}</div>
                            <div className="text-[9px] text-slate-500 mt-0.5">{g.ministry || 'Ministry not specified'}</div>
                          </div>
                          <div className="text-[9px] font-mono text-amber-600 bg-amber-50 px-2 py-1 rounded">{g.totalVisits}x</div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <div className="mb-4">
                <label className="block text-[9px] font-bold text-slate-500 uppercase mb-1">Ministry / Church</label>
                <input name="ministry" type="text" placeholder="e.g. Grace Chapel International, Kumasi" value={guestForm.ministry} onChange={(e) => setGuestForm(p => ({ ...p, ministry: e.target.value }))} className="w-full border border-slate-300 rounded p-1.5 text-[11px] text-slate-700 focus:border-amber-500 focus:outline-none" />
              </div>

              <div className="mb-4">
                <label className="block text-[9px] font-bold text-slate-500 uppercase mb-1">Phone (Optional)</label>
                <input name="phone" type="tel" placeholder="Helps us recognise them when they return" value={guestForm.phone} onChange={(e) => setGuestForm(p => ({ ...p, phone: e.target.value }))} className="w-full border border-slate-300 rounded p-1.5 text-[11px] text-slate-700 focus:border-amber-500 focus:outline-none" />
              </div>

              <div className="grid grid-cols-2 gap-2 mb-4">
                <div>
                  <label className="block text-[9px] font-bold text-slate-500 uppercase mb-1">Role / Ministration</label>
                  <select name="role" defaultValue="Guest Preacher" className="w-full border border-slate-300 rounded p-1.5 text-[11px] text-slate-700 focus:border-amber-500 focus:outline-none bg-white">
                    {GUEST_ROLES.map(r => <option key={r} value={r}>{r}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-[9px] font-bold text-slate-500 uppercase mb-1">Accompanied By (No.)</label>
                  <input name="partySize" type="number" min="0" defaultValue="0" className="w-full border border-slate-300 rounded p-1.5 text-[11px] text-slate-700 focus:border-amber-500 focus:outline-none" />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 mb-4">
                <div>
                  <label className="block text-[9px] font-bold text-slate-500 uppercase mb-1">Event Type (Auto-Detected)</label>
                  <select name="event" defaultValue={getSuggestedEvent()} className="w-full border border-slate-300 rounded p-1.5 text-[11px] text-slate-700 focus:border-amber-500 focus:outline-none bg-white">
                    {EVENT_TYPES.map(e => <option key={e} value={e}>{e}</option>)}
                  </select>
                </div>
                <div><label className="block text-[9px] font-bold text-slate-500 uppercase mb-1">Date</label><input required name="date" type="date" defaultValue={todayStr} className="w-full border border-slate-300 rounded p-1.5 text-[11px] text-slate-700 focus:border-amber-500 focus:outline-none" /></div>
              </div>

              <div className="mb-4">
                <label className="block text-[9px] font-bold text-amber-600 uppercase mb-1">Arrival Time</label>
                <input required name="time" type="time" defaultValue={new Date().toTimeString().substring(0, 5)} className="w-full border-2 border-amber-200 bg-amber-50/50 rounded p-1.5 text-[11px] text-amber-800 font-bold focus:border-amber-500 focus:outline-none" />
              </div>

              <div className="mb-5">
                <label className="block text-[9px] font-bold text-slate-500 uppercase mb-1">Notes (Optional)</label>
                <textarea name="notes" rows="2" placeholder="Message topic, remarks, special arrangements..." className="w-full border border-slate-300 rounded p-1.5 text-[11px] text-slate-700 focus:border-amber-500 focus:outline-none resize-none"></textarea>
              </div>

              <div className="pt-3 flex justify-end space-x-2 border-t border-slate-100">
                <button type="button" onClick={() => setShowGuestModal(false)} className="px-3 py-1.5 bg-white border border-slate-300 text-slate-700 rounded hover:bg-slate-50 transition text-[9px] font-bold uppercase tracking-wider">Cancel</button>
                <button type="submit" disabled={isUploading} className="px-3 py-1.5 bg-amber-500 text-white rounded hover:bg-amber-600 transition text-[9px] font-bold uppercase tracking-wider shadow-sm disabled:opacity-50">Save Guest Log</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* --- SPECIAL GUEST HISTORY DRAWER --- */}
      {guestHistoryData && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[70] flex justify-end">
          <div className="bg-white w-full max-w-sm h-full shadow-2xl flex flex-col animate-slide-in-right">
            <div className="bg-slate-800 p-4 flex justify-between items-start text-white">
              <div><h2 className="text-base font-bold">{guestHistoryData.title} {guestHistoryData.name}</h2><p className="text-slate-400 text-[9px] uppercase tracking-widest mt-1">{guestHistoryData.ministry || 'Visiting Guest'}{guestHistoryData.phone ? ` • ${guestHistoryData.phone}` : ''}</p></div>
              <button onClick={() => setShowGuestHistoryId(null)} className="text-slate-400 hover:text-white text-lg">✕</button>
            </div>
            <div className="p-4 bg-slate-50 border-b border-slate-200 grid grid-cols-2 gap-3">
               <div className="bg-white p-2 rounded border border-slate-200 shadow-sm"><p className="text-[8px] font-bold text-slate-400 uppercase tracking-widest mb-0.5">Total Visits</p><p className="text-lg font-bold text-slate-800">{guestHistoryData.totalVisits} <span className="text-[10px] text-slate-500 font-normal">Times</span></p></div>
               <div className="bg-white p-2 rounded border border-slate-200 shadow-sm"><p className="text-[8px] font-bold text-slate-400 uppercase tracking-widest mb-0.5">Last Visit</p><p className="text-sm font-bold text-slate-800">{guestHistoryData.lastVisit}</p><p className="text-[8px] text-slate-400 mt-0.5">First: {guestHistoryData.firstVisit}</p></div>
            </div>
            <div className="px-4 py-3 border-b border-slate-100">
               <button onClick={() => openGuestModal(guestHistoryData)} className="w-full px-3 py-1.5 bg-amber-500 text-white rounded hover:bg-amber-600 transition text-[10px] font-bold uppercase tracking-wider shadow-sm">🎤 Log Another Visit</button>
            </div>
            <div className="flex-1 overflow-y-auto p-5 bg-white">
              <div className="relative border-l-2 border-slate-200 ml-2 space-y-4">
                {guestHistoryData.visits.map((record) => (
                  <div key={record.id} className="relative pl-5">
                    <div className="absolute -left-[7px] top-1 h-3 w-3 rounded-full border-2 border-white bg-amber-500"></div>
                    <div className="bg-slate-50 border border-slate-100 p-2.5 rounded shadow-sm">
                      <div className="flex justify-between items-start mb-1"><span className="font-bold text-slate-800 text-[11px]">{record.event}</span><span className="text-[8px] font-bold uppercase tracking-wider text-amber-600 text-right ml-2">{record.role}</span></div>
                      <div className="text-[9px] text-slate-500 font-medium">{record.date} • {record.time}{record.partySize > 0 ? ` • +${record.partySize} with them` : ''}</div>
                      {record.notes && <div className="text-[9px] text-slate-500 italic mt-1">{record.notes}</div>}
                      <div className="flex justify-between items-center mt-1.5">
                        <div className="text-[8px] text-slate-400 uppercase tracking-wider">Logged via: {record.method}</div>
                        {userPermissions.canDelete && (
                          <button onClick={() => handleDeleteGuestLog(record.id)} className="text-red-400 hover:text-red-600 font-bold text-[9px] uppercase tracking-wider transition-colors">Delete</button>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* HISTORY MODAL (Single Member History) */}
      {showHistoryModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[70] flex justify-end">
          <div className="bg-white w-full max-w-sm h-full shadow-2xl flex flex-col animate-slide-in-right">
            <div className="bg-slate-800 p-4 flex justify-between items-start text-white">
              <div><h2 className="text-base font-bold">{showHistoryModal.name}</h2><p className="text-slate-400 text-[9px] uppercase tracking-widest mt-1">Detailed Attendance Timeline</p></div>
              <button onClick={() => setShowHistoryModal(null)} className="text-slate-400 hover:text-white text-lg">✕</button>
            </div>
            <div className="p-4 bg-slate-50 border-b border-slate-200 grid grid-cols-2 gap-3">
               <div className="bg-white p-2 rounded border border-slate-200 shadow-sm"><p className="text-[8px] font-bold text-slate-400 uppercase tracking-widest mb-0.5">Lifetime</p><p className="text-lg font-bold text-slate-800">{showHistoryModal.lifetime} <span className="text-[10px] text-slate-500 font-normal">Present</span></p></div>
               <div className="bg-white p-2 rounded border border-slate-200 shadow-sm"><p className="text-[8px] font-bold text-slate-400 uppercase tracking-widest mb-1">Current Status</p><span className={`inline-block px-1.5 py-0.5 rounded text-[8px] font-bold uppercase tracking-widest border ${getTrendBadge(showHistoryModal.trend)}`}>{showHistoryModal.trend === 'Blazing' && <span className="mr-1">🔥</span>}{showHistoryModal.trend}</span></div>
            </div>
            <div className="flex-1 overflow-y-auto p-5 bg-white">
              <div className="relative border-l-2 border-slate-200 ml-2 space-y-4">
                {showHistoryModal.history.map((record, index) => (
                  <div key={index} className="relative pl-5">
                    <div className={`absolute -left-[7px] top-1 h-3 w-3 rounded-full border-2 border-white ${record.status === 'Present' ? 'bg-emerald-500' : record.status === 'Excused' ? 'bg-yellow-500' : 'bg-red-500'}`}></div>
                    <div className="bg-slate-50 border border-slate-100 p-2.5 rounded shadow-sm">
                      <div className="flex justify-between items-start mb-1"><span className="font-bold text-slate-800 text-[11px]">{record.event}</span><span className={`text-[8px] font-bold uppercase tracking-wider ${record.status === 'Present' ? 'text-emerald-600' : record.status === 'Excused' ? 'text-yellow-600' : 'text-red-600'}`}>{record.status}</span></div>
                      <div className="text-[9px] text-slate-500 font-medium">{record.date} {record.time ? `• ${record.time}` : ''}</div>
                      <div className="text-[8px] text-slate-400 mt-1.5 uppercase tracking-wider">Logged via: {record.method}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {largePreviewSrc && (
        <div onClick={() => setLargePreviewSrc(null)} className="fixed inset-0 bg-black/90 z-[100] flex items-center justify-center p-8 cursor-zoom-out backdrop-blur-sm">
          <img src={largePreviewSrc} alt="Large Preview" className="max-h-full max-w-full rounded shadow-2xl border-2 border-white/10" />
        </div>
      )}

    </div>
  );
}

export default AttendanceLogs;