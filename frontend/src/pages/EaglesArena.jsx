import { useState, useRef, useEffect, Fragment } from 'react';
import Sidebar from '../components/Sidebar';
import FloatingAI from '../components/FloatingAI';

function EaglesArena() {
  const [activeTab, setActiveTab] = useState('analytics'); 
  const [analyticsView, setAnalyticsView] = useState('rosters'); 
  
  const [showLogModal, setShowLogModal] = useState(false);
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [showShareModal, setShowShareModal] = useState(null); 
  const [showPrayerHistory, setShowPrayerHistory] = useState(null); 
  const [showShareProfileModal, setShowShareProfileModal] = useState(false);
  const [showRosterModal, setShowRosterModal] = useState(null);
  const [selectedMember, setSelectedMember] = useState(null);
  
  const [linkCopied, setLinkCopied] = useState('');
  const [previewImage, setPreviewImage] = useState(null);
  const [largePreviewSrc, setLargePreviewSrc] = useState(null);
  const [isUploading, setIsUploading] = useState(false); 

  const [selectedCohortOption, setSelectedCohortOption] = useState("Eagle's Arena");

  const [filterTimezone, setFilterTimezone] = useState('All');
  const [filterStatus, setFilterStatus] = useState('All');
  const [filterDate, setFilterDate] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedSearchMember, setSelectedSearchMember] = useState(null);
  
  const [isQuickRegister, setIsQuickRegister] = useState(false);
  const [perfStartDate, setPerfStartDate] = useState('');
  const [perfEndDate, setPerfEndDate] = useState('');
  const fileInputRef = useRef(null);

  const [userPermissions, setUserPermissions] = useState({ canDelete: false, canShareQR: false });
  
  useEffect(() => {
    const session = JSON.parse(localStorage.getItem('kht_active_session')) || { role: "Member" };
    const allPerms = JSON.parse(localStorage.getItem('kht_permissions_db_v5')) || {};
    const perms = allPerms[session.role] || { canDelete: false, canShareQR: false };
    setUserPermissions(perms);
  }, []);

  const [kioskOnline, setKioskOnline] = useState(() => localStorage.getItem('kht_ea_kiosk_status') === 'online');

  const toggleKioskStatus = () => {
    const newStatus = !kioskOnline;
    setKioskOnline(newStatus);
    localStorage.setItem('kht_ea_kiosk_status', newStatus ? 'online' : 'offline');
  };

  const todayDateStr = new Date().toISOString().split('T')[0];
  const currentDayName = new Date().toLocaleString('en-US', { weekday: 'long' });
  const liveSessionName = `${currentDayName} Prayer Session`;

  const [eagles, setEagles] = useState([]);
  const [eaLogs, setEaLogs] = useState([]);
  const [prayerLogs, setPrayerLogs] = useState([]); // 🛡️ NEW STATE TO HOLD REQUESTS
  const [isLoading, setIsLoading] = useState(true);
  const [isReconciling, setIsReconciling] = useState(false);

  const [eaClosedSessions, setEaClosedSessions] = useState(() => {
    return JSON.parse(localStorage.getItem('kht_ea_closed_sessions_v1')) || [];
  });
  
  const [searchableNetwork, setSearchableNetwork] = useState([]);

  // --- 🛡️ THE FIX: FETCH PRAYER REQUESTS ALONGSIDE EAGLES ---
  const fetchData = async () => {
    const token = localStorage.getItem('kht_token');
    const headers = token ? { 'Authorization': `Bearer ${token}` } : {};

    try {
      const [eaglesRes, logsRes, prayersRes] = await Promise.all([
        fetch('https://kht-backend.onrender.com/api/v1/eagles', { headers }),
        fetch('https://kht-backend.onrender.com/api/v1/eagles/attendance', { headers }),
        fetch('https://kht-backend.onrender.com/api/v1/prayer', { headers }) // 🛡️ Fetching the requests!
      ]);
      
      let eaglesData = [];
      let mappedPrayers = [];

      if (prayersRes.ok) {
         const pData = await prayersRes.json();
         // Filter out actual Prayer Furnace sessions, keeping only the "Eagle Request" submissions
         mappedPrayers = pData.filter(p => p.intensity === "Eagle Request");
         setPrayerLogs(mappedPrayers);
      }

      if (eaglesRes.ok) {
         const data = await eaglesRes.json();
         eaglesData = data.map(e => {
           const eagleId = `EA-${String(e.id).substring(0,4)}`;
           // Match prayer requests to this specific eagle!
           const myPrayers = mappedPrayers.filter(p => p.member_id === eagleId).map(p => ({
              id: p.id,
              date: p.date,
              request: p.focus,
              status: p.duration === 1 ? "Answered" : "Pending"
           }));

           return {
             ...e,
             displayId: eagleId,
             departments: e.departments ? e.departments.split(',') : [],
             title: e.title || "",
             firstName: e.first_name,
             lastName: e.last_name,
             employmentStatus: e.employment_status || "",
             workSchoolLocation: e.work_school_location || "",
             joinDate: e.join_date,
             status: e.status || "Active",
             prayerRequests: myPrayers // 🛡️ Attached directly to the profile!
           };
         });
         setEagles(eaglesData);
      }

      if (logsRes.ok) {
         const data = await logsRes.json();
         const logsData = data.map(l => ({
            ...l,
            memberId: l.member_id,
            rawTime: l.raw_time
         }));
         setEaLogs(logsData);
      }

      const physicalDb = JSON.parse(localStorage.getItem('kht_members_db_v2')) || [];
      const dualMembers = physicalDb.filter(m => m.cohort === "Both (Dual Member)" || m.cohort === "Eagle's Arena").map(m => ({ ...m, displayId: `KHT-${String(m.id).substring(0,4)}` }));
      setSearchableNetwork([...eaglesData, ...dualMembers]);

    } catch (error) {
      console.error("Database connection failed", error);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => { fetchData(); }, []);

  useEffect(() => {
    localStorage.setItem('kht_ea_closed_sessions_v1', JSON.stringify(eaClosedSessions));
  }, [eaClosedSessions]);

  const currentDate = new Date();
  const currentYear = currentDate.getFullYear().toString();
  const currentMonth = currentDate.toLocaleString('default', { month: 'long' });
  const currentMonthKey = `${currentYear}-${currentMonth}`;

  const [expandedYears, setExpandedYears] = useState({ [currentYear]: true });
  const [expandedMonths, setExpandedMonths] = useState({ [currentMonthKey]: true });

  const toggleYear = (year) => setExpandedYears(prev => ({ ...prev, [year]: !prev[year] }));
  const toggleMonth = (monthKey) => setExpandedMonths(prev => ({ ...prev, [monthKey]: !prev[monthKey] }));
  const monthOrder = { 'January':1, 'February':2, 'March':3, 'April':4, 'May':5, 'June':6, 'July':7, 'August':8, 'September':9, 'October':10, 'November':11, 'December':12 };

  const getFellowship = (gender, depts = []) => {
    if (depts.includes('Youths')) return 'Youths';
    return gender === 'Male' ? 'Men Fellowship' : 'Women Fellowship';
  };

  // --- EAGLES ARENA PENDING LOGIC ---
  const activeEagles = eagles.filter(e => e.status !== 'Pending');
  const pendingEagles = eagles.filter(e => e.status === 'Pending');

  const filteredEagles = filterStatus === 'Pending'
    ? pendingEagles.filter(e => filterTimezone === 'All' || e.timezone === filterTimezone)
    : activeEagles.filter(e => filterTimezone === 'All' || e.timezone === filterTimezone);

  const handleApprove = async (eagleToApprove) => {
    if (!window.confirm(`Approve ${eagleToApprove.firstName} ${eagleToApprove.lastName} and add them to the Eagle's Arena directory?`)) return;

    const token = localStorage.getItem('kht_token');
    const payload = {
      avatar: eagleToApprove.avatar, 
      title: eagleToApprove.title,
      first_name: eagleToApprove.firstName,
      last_name: eagleToApprove.lastName,
      gender: eagleToApprove.gender,
      phone: eagleToApprove.phone,
      whatsapp: eagleToApprove.whatsapp,
      email: eagleToApprove.email,
      employment_status: eagleToApprove.employmentStatus,
      work_school_location: eagleToApprove.workSchoolLocation,
      departments: eagleToApprove.departments.join(','),
      location: eagleToApprove.location,
      timezone: eagleToApprove.timezone,
      role: eagleToApprove.role,
      cohort: eagleToApprove.cohort,
      join_date: eagleToApprove.joinDate,
      status: "Active" 
    };

    try {
      const response = await fetch(`https://kht-backend.onrender.com/api/v1/eagles/${eagleToApprove.id}`, {
        method: 'PUT',
        headers: { 
          'Content-Type': 'application/json',
          'Authorization': token ? `Bearer ${token}` : ''
        },
        body: JSON.stringify(payload)
      });
      if (response.ok) {
        fetchData(); 
        if (pendingEagles.length === 1 && filterStatus === 'Pending') setFilterStatus('All');
      } else {
        alert("Failed to approve eagle.");
      }
    } catch (error) {
      alert("Server Offline.");
    }
  };

  useEffect(() => {
    const checkIdleStatus = setInterval(() => {
       const liveSessionKey = `${todayDateStr}___${liveSessionName}`;
       if (eaClosedSessions.includes(liveSessionKey)) return; 

       const todayLogs = eaLogs.filter(l => l.date === todayDateStr && l.event === liveSessionName);
       if (todayLogs.length > 0) {
          todayLogs.sort((a, b) => b.rawTime - a.rawTime);
          const lastActivityTime = todayLogs[0].rawTime;
          const timeSinceLastLog = Date.now() - lastActivityTime;
          
          if (timeSinceLastLog > 10800000) {
             setEaClosedSessions(prev => [...prev, liveSessionKey]);
          }
       }
    }, 60000); 
    return () => clearInterval(checkIdleStatus);
  }, [eaLogs, eaClosedSessions, todayDateStr, liveSessionName]);

  const normalizePhone = (phone) => {
    if (!phone) return "";
    let cleaned = String(phone).replace(/\D/g, ''); 
    if (cleaned.startsWith('233')) return cleaned.substring(3);
    if (cleaned.startsWith('0')) return cleaned.substring(1);
    return cleaned;
  };

  const searchResults = searchQuery.length > 1 
    ? searchableNetwork.filter(m => {
        const nameMatch = (m.firstName + " " + m.lastName).toLowerCase().includes(searchQuery.toLowerCase());
        const searchPhone = normalizePhone(searchQuery);
        const dbPhone = normalizePhone(m.phone);
        const dbWhatsapp = normalizePhone(m.whatsapp);
        const phoneMatch = searchPhone.length > 1 && (dbPhone.includes(searchPhone) || dbWhatsapp.includes(searchPhone));
        return nameMatch || phoneMatch;
      }).slice(0, 5) 
    : [];

  const eaAnalytics = [];
  const groupedEaLogs = eaLogs.reduce((acc, log) => {
    if (!acc[log.memberId]) acc[log.memberId] = { name: log.name, records: [] };
    acc[log.memberId].records.push(log);
    return acc;
  }, {});

  for (const [memberId, data] of Object.entries(groupedEaLogs)) {
    data.records.sort((a, b) => new Date(b.date) - new Date(a.date));
    let lifetime = 0, currentStreak = 0, isStreakBroken = false;
    data.records.forEach(record => {
      if (record.status === 'Present') {
        lifetime++;
        if (!isStreakBroken) currentStreak++;
      } else if (record.status === 'Absent') {
        isStreakBroken = true;
      }
    });
    let trend = 'Consistent';
    if (currentStreak >= 5) trend = 'Blazing';
    if (currentStreak === 0 && lifetime > 0) trend = 'Declining';
    eaAnalytics.push({ memberId, name: data.name, lifetime, currentStreak, trend, history: data.records });
  }
  eaAnalytics.sort((a, b) => b.lifetime - a.lifetime);

  const pastServicesRaw = {};
  eaLogs.forEach(log => {
    const key = `${log.date}___${log.event}`;
    if (!pastServicesRaw[key]) pastServicesRaw[key] = { date: log.date, event: log.event, attendees: [], totalPresent: 0, totalAbsent: 0 };
    pastServicesRaw[key].attendees.push(log);
    if (log.status === 'Present') pastServicesRaw[key].totalPresent++;
    if (log.status === 'Absent') pastServicesRaw[key].totalAbsent++;
  });

  const allRostersArray = Object.values(pastServicesRaw).sort((a, b) => new Date(b.date) - new Date(a.date));
  
  allRostersArray.forEach(roster => {
    roster.attendees.sort((a, b) => {
      const order = { 'Present': 1, 'Excused': 2, 'Absent': 3 };
      return order[a.status] - order[b.status];
    });
  });

  const liveRosters = allRostersArray.filter(r => r.date === todayDateStr && !eaClosedSessions.includes(`${r.date}___${r.event}`));
  const pastRosters = allRostersArray.filter(r => r.date !== todayDateStr || eaClosedSessions.includes(`${r.date}___${r.event}`));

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

  const perfLogs = eaLogs.filter(log => {
     if (perfStartDate && new Date(log.date) < new Date(perfStartDate)) return false;
     if (perfEndDate && new Date(log.date) > new Date(perfEndDate)) return false;
     return true;
  });

  const serviceAnalyticsRaw = {};
  perfLogs.forEach(log => {
    if (!serviceAnalyticsRaw[log.event]) {
       serviceAnalyticsRaw[log.event] = { totalPresent: 0, sessions: new Set() };
    }
    if (log.status === 'Present') serviceAnalyticsRaw[log.event].totalPresent++;
    serviceAnalyticsRaw[log.event].sessions.add(log.date);
  });

  const serviceStats = Object.keys(serviceAnalyticsRaw).map((event, idx) => {
    const data = serviceAnalyticsRaw[event];
    const sessionCount = data.sessions.size;
    const avgAttendance = sessionCount > 0 ? Math.round(data.totalPresent / sessionCount) : 0;
    
    const colors = ["bg-indigo-50 border-indigo-200 text-indigo-900", "bg-pink-50 border-pink-200 text-pink-900", "bg-purple-50 border-purple-200 text-purple-900", "bg-emerald-50 border-emerald-200 text-emerald-900", "bg-orange-50 border-orange-200 text-orange-900"];
    const colorClass = colors[idx % colors.length];
    
    return { event, totalPresent: data.totalPresent, sessionCount, avgAttendance, colorClass };
  });

  const handleEndSession = async (serviceDate, serviceEvent) => {
    if (!window.confirm(`Are you sure you want to officially end the ${serviceEvent} session? \n\nThis will automatically mark anyone who hasn't checked in as 'Absent' and move the roster to History.`)) return;
    
    setIsReconciling(true);
    const token = localStorage.getItem('kht_token');

    try {
      const todayLogs = eaLogs.filter(log => log.date === serviceDate && log.event === serviceEvent);
      const checkedInIds = todayLogs.map(l => l.memberId);
      
      const missingMembers = searchableNetwork.filter(m => !checkedInIds.includes(m.displayId));
      
      if (missingMembers.length > 0) {
        const bulkPayload = missingMembers.map(m => ({
          name: `${m.firstName} ${m.lastName}`,
          member_id: m.displayId,
          event: serviceEvent,
          date: serviceDate,
          time: "--:--",
          raw_time: Date.now(),
          status: "Absent",
          method: "System Auto-Reconciliation"
        }));

        for (const payload of bulkPayload) {
           await fetch('https://kht-backend.onrender.com/api/v1/eagles/attendance', {
             method: 'POST', 
             headers: { 
               'Content-Type': 'application/json',
               'Authorization': token ? `Bearer ${token}` : ''
             }, 
             body: JSON.stringify(payload)
           });
        }
      }
      
      setEaClosedSessions(prev => [...prev, `${serviceDate}___${serviceEvent}`]);
      fetchData();
      alert(`Session ended successfully. Marked ${missingMembers.length} missing network members as Absent.`);
    } catch (error) {
      alert("Error running reconciliation sequence.");
    } finally {
      setIsReconciling(false);
    }
  };

  const handleManualLog = async (e) => {
    e.preventDefault();
    const form = new FormData(e.target);
    const selectedDate = form.get("date");
    const rawTime = form.get("time"); 
    const [h, m] = rawTime.split(':');
    const formattedTime = new Date(2026, 0, 1, h, m).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
    const dayNameOfSelection = new Date(selectedDate).toLocaleString('en-US', { weekday: 'long' });
    const dynamicEventName = `${dayNameOfSelection} Prayer Session`;

    const token = localStorage.getItem('kht_token');

    if (isQuickRegister) {
       const eaglePayload = {
          first_name: form.get("newFirstName"),
          last_name: form.get("newLastName"),
          gender: form.get("newGender"),
          phone: form.get("newPhone"),
          location: form.get("newLocation"),
          timezone: form.get("newTimezone"),
          role: "First-Time Visitor", 
          cohort: "Eagle's Arena",
          join_date: todayDateStr,
          status: "Active"
       };
       
       try {
         const eagleRes = await fetch('https://kht-backend.onrender.com/api/v1/eagles', {
           method: 'POST', 
           headers: { 
             'Content-Type': 'application/json',
             'Authorization': token ? `Bearer ${token}` : ''
           }, 
           body: JSON.stringify(eaglePayload)
         });
         
         if (!eagleRes.ok) {
            const err = await eagleRes.json();
            return alert(`Failed to create profile: ${err.detail}`);
         }
         
         const newEagle = await eagleRes.json();
         
         const attPayload = {
           name: `${newEagle.first_name} ${newEagle.last_name}`, 
           member_id: `EA-${String(newEagle.id).substring(0,4)}`, 
           event: dynamicEventName, 
           date: selectedDate, 
           time: formattedTime, 
           raw_time: Date.now(),
           status: form.get("status"), 
           method: "Quick Registration" 
         };
         
         await fetch('https://kht-backend.onrender.com/api/v1/eagles/attendance', {
           method: 'POST', 
           headers: { 
             'Content-Type': 'application/json',
             'Authorization': token ? `Bearer ${token}` : ''
           }, 
           body: JSON.stringify(attPayload)
         });
         
         fetchData();
         setShowLogModal(false);
         setIsQuickRegister(false);
         setSearchQuery('');
       } catch (error) {
         alert("Server Offline.");
       }
    } else {
      if (!selectedSearchMember) return alert("Verification Failed: Please select a verified member.");
      
      const payload = { 
        name: `${selectedSearchMember.firstName} ${selectedSearchMember.lastName}`, 
        member_id: selectedSearchMember.displayId, 
        event: dynamicEventName, 
        date: selectedDate, 
        time: formattedTime, 
        raw_time: Date.now(),
        status: form.get("status"), 
        method: "Manual Entry" 
      };
      
      try {
        const res = await fetch('https://kht-backend.onrender.com/api/v1/eagles/attendance', {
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
        } else {
           const err = await res.json();
           alert(`Database Error: ${err.detail}`);
        }
      } catch (error) {
        alert("Server Offline.");
      }
    }
  };

  const handleDeleteLog = async (idToDelete) => {
    if (!userPermissions.canDelete) return alert("Access Denied.");
    
    if (window.confirm("WARNING: Are you sure you want to permanently delete this check-in log from the database?")) {
      const token = localStorage.getItem('kht_token');
      try {
        const response = await fetch(`https://kht-backend.onrender.com/api/v1/eagles/attendance/${idToDelete}`, { 
          method: 'DELETE',
          headers: token ? { 'Authorization': `Bearer ${token}` } : {}
        });
        if (response.ok) {
          setEaLogs(eaLogs.filter(log => log.id !== idToDelete));
          if (showRosterModal) {
             setShowRosterModal(prev => {
                const deletedLog = prev.attendees.find(a => a.id === idToDelete);
                return {
                   ...prev,
                   attendees: prev.attendees.filter(a => a.id !== idToDelete),
                   totalPresent: deletedLog?.status === 'Present' ? prev.totalPresent - 1 : prev.totalPresent,
                   totalAbsent: deletedLog?.status === 'Absent' ? prev.totalAbsent - 1 : prev.totalAbsent
                };
             });
          }
        } else {
          const err = await response.json();
          alert(`Failed to delete: ${err.detail}`);
        }
      } catch (error) { alert("Server Offline."); }
    }
  };

  const handleDeleteProfile = async (idToDelete, isReject = false) => {
    if (!userPermissions.canDelete && !isReject) return alert("Access Denied.");
    
    const msg = isReject 
      ? "Reject and delete this pending registration?" 
      : "CRITICAL WARNING: Are you sure you want to permanently delete this member?";
    
    if (window.confirm(msg)) {
      const token = localStorage.getItem('kht_token');
      try {
        const response = await fetch(`https://kht-backend.onrender.com/api/v1/eagles/${idToDelete}`, { 
          method: 'DELETE',
          headers: token ? { 'Authorization': `Bearer ${token}` } : {}
        });
        if (response.ok) {
          setEagles(eagles.filter(eagle => eagle.id !== idToDelete));
          if (isReject && pendingEagles.length === 1 && filterStatus === 'Pending') {
            setFilterStatus('All');
          }
        } else {
          const err = await response.json();
          alert(`Failed to delete: ${err.detail}`);
        }
      } catch (error) { alert("Server Offline."); }
    }
  };

  const handleDeleteSession = async (serviceDate, serviceEvent) => {
    if (!userPermissions.canDelete) return alert("Access Denied.");
    
    if (!window.confirm(`CRITICAL WARNING: Are you sure you want to permanently delete the ENTIRE ${serviceEvent} session on ${serviceDate}? \n\nThis will erase ALL attendance records for this specific session from the database. This CANNOT be undone.`)) return;
    
    const logsToDelete = eaLogs.filter(log => log.date === serviceDate && log.event === serviceEvent);
    let deletedCount = 0;
    const token = localStorage.getItem('kht_token');
    
    for (const log of logsToDelete) {
       try {
          const res = await fetch(`https://kht-backend.onrender.com/api/v1/eagles/attendance/${log.id}`, { 
            method: 'DELETE',
            headers: token ? { 'Authorization': `Bearer ${token}` } : {}
          });
          if (res.ok) deletedCount++;
       } catch (e) { console.error("Deletion loop error:", e); }
    }
    
    alert(`Successfully erased ${deletedCount} logs for this session from the cloud.`);
    fetchData();
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    const form = new FormData(e.target);

    const selectedDepartments = form.getAll("departments").join(',');
    
    const inputPhone = form.get("phone");
    const inputEmail = form.get("email");
    const inputWhatsapp = form.get("whatsapp");
    const newCohort = form.get("cohort");

    const cleanPhone = (p) => p ? String(p).replace(/\D/g, '') : '';
    const searchPhone = cleanPhone(inputPhone);
    const searchWhatsapp = cleanPhone(inputWhatsapp);
    const searchEmail = inputEmail ? String(inputEmail).toLowerCase().trim() : '';

    const isDuplicate = activeEagles.some(m => {
       if (selectedMember && m.id === selectedMember.id) return false; 
       const dbPhone = cleanPhone(m.phone);
       const dbWhatsapp = cleanPhone(m.whatsapp);
       const dbEmail = m.email ? String(m.email).toLowerCase().trim() : '';
       if (searchPhone && searchPhone.length > 5 && (dbPhone === searchPhone || dbWhatsapp === searchPhone)) return true;
       if (searchWhatsapp && searchWhatsapp.length > 5 && (dbPhone === searchWhatsapp || dbWhatsapp === searchWhatsapp)) return true;
       if (searchEmail && dbEmail === searchEmail) return true;
       return false;
    });

    if (isDuplicate) {
       alert("SECURITY BLOCK: Duplication Detected!\nA profile with this exact Phone Number or Email Address already exists.");
       return;
    }

    if (selectedMember && selectedMember.cohort !== newCohort) {
       if (newCohort === "Both (Dual Member)") {
         const confirmDual = window.confirm("DUAL ENROLLMENT: You are upgrading this member to Dual Status. Their profile will be automatically cloned and synced with the Physical Member Directory database. Proceed?");
         if (!confirmDual) return;
       }
    }

    const payload = {
      avatar: previewImage, 
      title: form.get("title") || null,
      first_name: form.get("firstName"),
      last_name: form.get("lastName"),
      gender: form.get("gender"),
      phone: form.get("phone"),
      whatsapp: form.get("whatsapp") || null,
      email: form.get("email") || null,
      employment_status: form.get("employmentStatus") || null,
      work_school_location: form.get("workSchoolLocation") || null,
      departments: selectedDepartments || null,
      location: form.get("location"),
      timezone: form.get("timezone"),
      role: form.get("role"),
      cohort: newCohort,
      join_date: selectedMember ? selectedMember.joinDate : todayDateStr,
      status: "Active"
    };
    
    const token = localStorage.getItem('kht_token');

    if (selectedMember) {
       try {
         const response = await fetch(`https://kht-backend.onrender.com/api/v1/eagles/${selectedMember.id}`, {
           method: 'PUT', 
           headers: { 
             'Content-Type': 'application/json',
             'Authorization': token ? `Bearer ${token}` : ''
           }, 
           body: JSON.stringify(payload)
         });
         if (response.ok) { fetchData(); setShowProfileModal(false); }
         else { const err = await response.json(); alert(`Error: ${typeof err.detail === 'string' ? err.detail : JSON.stringify(err.detail)}`); }
       } catch (error) {
         alert("Server offline");
       }
    } else {
       try {
         const response = await fetch('https://kht-backend.onrender.com/api/v1/eagles', {
           method: 'POST', 
           headers: { 
             'Content-Type': 'application/json',
             'Authorization': token ? `Bearer ${token}` : ''
           }, 
           body: JSON.stringify(payload)
         });
         if (response.ok) { fetchData(); setShowProfileModal(false); }
         else { const err = await response.json(); alert(`Error: ${typeof err.detail === 'string' ? err.detail : JSON.stringify(err.detail)}`); }
       } catch (error) {
         alert("Server offline");
       }
    }
  };

  const handleCopy = (text, id) => { navigator.clipboard.writeText(text); setLinkCopied(id); setTimeout(() => setLinkCopied(''), 2000); };
  const handleWhatsAppShare = (message) => window.open(`https://wa.me/?text=${encodeURIComponent(message)}`, '_blank');
  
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

  // 🛡️ THE FIX: Allows Admins to delete the prayer request permanently from the database!
  const handleDeletePrayerRequest = async (requestId) => {
    if (!userPermissions.canDelete) return alert("Access Denied.");
    if (!window.confirm("Delete this prayer request permanently?")) return;

    const token = localStorage.getItem('kht_token');
    try {
      const res = await fetch(`https://kht-backend.onrender.com/api/v1/prayer/${requestId}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) {
        fetchData(); // Refresh to remove it from the list
        setShowPrayerHistory(prev => ({
           ...prev,
           prayerRequests: prev.prayerRequests.filter(req => req.id !== requestId)
        }));
      } else {
        alert("Failed to delete request.");
      }
    } catch (error) {
      alert("Server Offline.");
    }
  };

  const getRoleBadge = (role) => {
    switch (role) {
      case 'Online Member': return 'bg-indigo-100 text-indigo-700 border border-indigo-200';
      case 'First-Time Visitor': return 'bg-pink-100 text-pink-700 border border-pink-200';
      case 'Head Pastor': return 'bg-yellow-100 text-yellow-800 border border-yellow-300';
      case 'Staff': return 'bg-red-100 text-red-700 border border-red-200';
      case 'Elder': return 'bg-slate-800 text-white border border-slate-900';
      case 'Deacons':
      case 'Deaconess': return 'bg-teal-100 text-teal-700 border border-teal-200';
      case 'Worker': return 'bg-purple-100 text-purple-700 border border-purple-200';
      case 'Member': return 'bg-slate-100 text-slate-600 border border-slate-200';
      default: return 'bg-slate-100 text-slate-600 border border-slate-200';
    }
  };

  const getTrendBadge = (trend) => {
    switch (trend) {
      case 'Blazing': return 'bg-gradient-to-r from-orange-500 to-red-500 text-white shadow-sm border-none';
      case 'Consistent': return 'bg-emerald-100 text-emerald-700 border-emerald-200';
      case 'Declining': return 'bg-red-100 text-red-700 border-red-200';
      default: return 'bg-slate-100 text-slate-700 border-slate-200';
    }
  };

  const getStatusBadge = (status) => {
    switch (status) {
      case 'Present': return 'bg-emerald-100 text-emerald-700 border-emerald-200';
      case 'Absent': return 'bg-red-100 text-red-700 border-red-200';
      default: return 'bg-slate-100 text-slate-700';
    }
  };

  const TITLES = ["Mr.", "Mrs.", "Miss.", "Dr.", "Prof.", "Rev.", "Pastor", "Minister", "Prophet", "Evangelist", "Apostle"];
  const EMPLOYMENT_STATUS = ["Employed", "Self-Employed", "Student", "Unemployed", "Retired"];
  const DEPARTMENTS = ["Media", "Usher", "Instrumentalist", "KHT Choir", "Prayer Warrior", "Youths"];

  const aiContext = {
    pageTitle: "Eagle's Arena Network",
    currentView: { activeTab, analyticsView },
    filters: { filterTimezone, filterDate, perfStartDate, perfEndDate },
    permissions: userPermissions,
    liveSession: { kioskOnline, today: todayDateStr, sessionName: liveSessionName },
    stats: { networkSize: eagles.length, totalLogs: eaLogs.length, liveSessions: liveRosters.length, archivedSessions: pastRosters.length },
    eagles: filteredEagles.map(e => ({ ...e, avatar: e.avatar ? "[photo]" : null, prayerRequests: undefined, prayerRequestCount: e.prayerRequests?.length || 0 })),
    liveRosters: liveRosters.map(r => ({ date: r.date, event: r.event, totalPresent: r.totalPresent, totalAbsent: r.totalAbsent, attendees: r.attendees.map(a => ({ name: a.name, memberId: a.memberId, time: a.time, status: a.status, id: a.id })) })),
    pastRosters: pastRosters.map(r => ({ date: r.date, event: r.event, totalPresent: r.totalPresent, totalAbsent: r.totalAbsent })),
    serviceStats: serviceStats.map(({ event, totalPresent, sessionCount, avgAttendance }) => ({ event, totalPresent, sessionCount, avgAttendance })),
    memberTrends: eaAnalytics.map(({ memberId, name, lifetime, currentStreak, trend }) => ({ memberId, name, lifetime, currentStreak, trend })),
    recentLogs: [...eaLogs].sort((a, b) => b.rawTime - a.rawTime).slice(0, 200).map(({ name, memberId, event, date, time, status, method, id }) => ({ name, memberId, event, date, time, status, method, id }))
  };

  return (
    <div className="flex min-h-screen bg-slate-50 relative font-sans text-slate-800">
      <Sidebar />

      <div className="flex-1 min-w-0 md:min-w-[auto] p-3 pb-24 md:p-6 h-screen overflow-y-auto">
        
        <div className="flex flex-col gap-3 md:gap-0 md:flex-row md:justify-between md:items-end mb-4 border-b border-slate-200 pb-3">
          <div>
            <h1 className="text-xl font-bold text-slate-800 leading-tight">Eagle's Arena Network</h1>
            <p className="text-[10px] text-slate-500 mt-0.5 uppercase tracking-widest">{isLoading ? "🔌 CONNECTING TO NEON DATABASE..." : "GLOBAL ONLINE PRAYER COMMUNITY"}</p>
          </div>
          
          <div className="flex flex-wrap items-center gap-2 md:flex-nowrap md:gap-0 md:space-x-3">
            
            <div className="flex items-center bg-white border border-slate-200 rounded p-1 shadow-sm">
              <span className={`text-[9px] font-bold uppercase tracking-wider mr-1.5 ${kioskOnline ? 'text-slate-400' : 'text-red-500'}`}>Offline</span>
              <button onClick={toggleKioskStatus} className={`w-8 h-4 rounded-full p-0.5 transition-colors duration-300 flex ${kioskOnline ? 'bg-emerald-500 justify-end' : 'bg-slate-300 justify-start'}`}>
                <div className="bg-white w-3 h-3 rounded-full shadow-sm"></div>
              </button>
              <span className={`text-[9px] font-bold uppercase tracking-wider ml-1.5 ${kioskOnline ? 'text-emerald-500' : 'text-slate-400'}`}>Live</span>
            </div>

            <div className="bg-slate-200 p-0.5 rounded flex space-x-0.5 w-full md:w-auto">
              <button onClick={() => setActiveTab('directory')} className={`flex-1 md:flex-initial px-1.5 md:px-3 py-1 text-[9px] md:text-[10px] font-bold uppercase tracking-wider rounded transition-all ${activeTab === 'directory' ? 'bg-white text-blue-700 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}>🌍 Directory</button>
              <button onClick={() => setActiveTab('analytics')} className={`flex-1 md:flex-initial px-1.5 md:px-3 py-1 text-[9px] md:text-[10px] font-bold uppercase tracking-wider rounded transition-all ${activeTab === 'analytics' ? 'bg-white text-blue-700 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}>📊 Intelligence</button>
              <button onClick={() => setActiveTab('logs')} className={`flex-1 md:flex-initial px-1.5 md:px-3 py-1 text-[9px] md:text-[10px] font-bold uppercase tracking-wider rounded transition-all ${activeTab === 'logs' ? 'bg-white text-blue-700 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}>📝 Raw Logs</button>
            </div>

            <button onClick={() => { setSelectedSearchMember(null); setSearchQuery(''); setIsQuickRegister(false); setShowLogModal(true); }} className="px-3 py-1 bg-blue-600 text-white rounded hover:bg-blue-700 transition-colors text-[10px] font-bold uppercase tracking-wider shadow-sm flex items-center">
              <span className="mr-1">➕</span> Check-In
            </button>
          </div>
        </div>

        {userPermissions.canShareQR && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-2 mb-4">
            <button onClick={() => setShowShareModal('registration')} className="bg-white border border-slate-200 p-2 rounded shadow-sm hover:border-slate-300 transition flex items-center justify-center space-x-2">
              <span className="text-sm">🔗</span><span className="text-[9px] font-bold text-slate-700 uppercase tracking-widest">Share Registration</span>
            </button>
            <button onClick={() => setShowShareModal('attendance')} className={`border p-2 rounded shadow-sm transition flex items-center justify-center space-x-2 ${kioskOnline ? 'bg-emerald-50 border-emerald-200 hover:bg-emerald-100' : 'bg-red-50 border-red-200 hover:bg-red-100'}`}>
              <span className="text-sm">{kioskOnline ? '📝' : '🛑'}</span><span className={`text-[9px] font-bold uppercase tracking-widest ${kioskOnline ? 'text-emerald-700' : 'text-red-700'}`}>{kioskOnline ? 'Smart Check-In (LIVE)' : 'Check-In (OFFLINE)'}</span>
            </button>
            <button onClick={() => setShowShareModal('prayer')} className="bg-purple-50 border border-purple-200 p-2 rounded shadow-sm hover:bg-purple-100 transition flex items-center justify-center space-x-2">
              <span className="text-sm">🙏</span><span className="text-[9px] font-bold text-purple-700 uppercase tracking-widest">Prayer Request Link</span>
            </button>
          </div>
        )}

        {/* --- DIRECTORY TAB --- */}
        {activeTab === 'directory' && (
          <div className="animate-fade-in">
            <div className="flex flex-wrap gap-2 md:flex-nowrap md:gap-0 justify-between items-center mb-3">
              <div className="flex flex-wrap gap-2 md:flex-nowrap md:gap-0 md:space-x-2 items-center">
                
                {/* ⚠️ THE PENDING BUTTON ADDED HERE */}
                {pendingEagles.length > 0 && filterStatus !== 'Pending' && (
                  <button 
                    onClick={() => setFilterStatus('Pending')} 
                    className="px-3 py-1 bg-orange-100 text-orange-700 border border-orange-400 rounded text-[10px] font-bold uppercase tracking-wider animate-pulse flex items-center shadow-md hover:bg-orange-200 transition"
                  >
                    <span className="mr-1.5 text-xs">⚠️</span> {pendingEagles.length} Pending
                  </button>
                )}

                <select value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)} className="px-2 py-1 bg-white border border-slate-300 text-slate-700 rounded outline-none focus:border-blue-500 text-[10px] shadow-sm cursor-pointer font-bold uppercase">
                  <option value="All">All Active Eagles</option>
                  <option value="Pending" className="text-orange-600 font-bold">Pending Approvals ({pendingEagles.length}) ⚠️</option>
                </select>

                <select value={filterTimezone} onChange={(e) => setFilterTimezone(e.target.value)} className="px-2 py-1 bg-white border border-slate-300 text-slate-700 rounded outline-none focus:border-blue-500 text-[10px] shadow-sm cursor-pointer">
                  <option value="All">All Timezones</option><option value="GMT">GMT (UK/Ghana)</option><option value="EST">EST (US East)</option><option value="PST">PST (US West)</option><option value="WAT">WAT (West Africa)</option><option value="CAT">CAT (Central Africa)</option>
                </select>
                <button onClick={() => { setSelectedMember(null); setPreviewImage(null); setSelectedCohortOption("Eagle's Arena"); setShowProfileModal(true); }} className="px-2 py-1 bg-slate-800 text-white rounded hover:bg-slate-700 transition text-[9px] font-bold uppercase tracking-wider shadow-sm">
                  Add Profile
                </button>
              </div>
              <div className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Showing: <strong className="text-blue-700 text-xs ml-1">{filteredEagles.length}</strong></div>
            </div>

            <div className="bg-white rounded shadow-sm border border-slate-200 overflow-x-auto md:overflow-hidden">
              <table className="w-full text-left border-collapse min-w-[820px] md:min-w-0">
                <thead>
                  <tr className="bg-slate-900 text-white text-[9px] uppercase tracking-widest">
                    <th className="p-2.5 font-bold border-r border-slate-700">Online Member Details</th>
                    <th className="p-2.5 font-bold border-r border-slate-700">Contact & Demographics</th>
                    <th className="p-2.5 font-bold border-r border-slate-700 w-1/3">Network Classification & Departments</th>
                    <th className="p-2.5 font-bold text-center border-r border-slate-700">Prayer Requests</th>
                    <th className="p-2.5 font-bold text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="text-[11px] divide-y divide-slate-100">
                  {isLoading ? (
                    <tr><td colSpan="5" className="p-12 text-center text-slate-500 text-xs font-bold uppercase tracking-widest"><span className="animate-pulse">Loading Live Cloud Data...</span></td></tr>
                  ) : filteredEagles.map((eagle) => (
                    <tr key={eagle.id} className={`transition-colors group ${eagle.status === 'Pending' ? 'bg-orange-50/50 hover:bg-orange-50' : 'hover:bg-slate-50'}`}>
                      <td className="p-2.5 flex items-center border-r border-slate-100">
                        <div onClick={(e) => { e.stopPropagation(); if (eagle.avatar) setLargePreviewSrc(eagle.avatar); }} className={`h-7 w-7 rounded-full bg-blue-100 text-blue-600 flex items-center justify-center font-bold mr-2 text-[10px] overflow-hidden ${eagle.avatar ? 'cursor-zoom-in hover:opacity-80 transition shadow-sm' : ''}`}>
                          {eagle.avatar ? <img src={eagle.avatar} alt="avatar" className="h-full w-full object-cover pointer-events-none" /> : eagle?.firstName?.charAt(0) || "👤"}
                        </div>
                        <div>
                          <div className="font-bold text-slate-800">
                             {eagle.title ? `${eagle.title} ` : ''}{eagle.firstName} {eagle.lastName}
                             {eagle.status === 'Pending' && <span className="ml-2 px-1 py-0.5 bg-orange-100 text-orange-700 rounded text-[7px] uppercase tracking-widest border border-orange-200">Awaiting Approval</span>}
                          </div>
                          <div className="text-[9px] text-slate-400 font-mono mt-0.5">EA-{String(eagle.id).substring(0,4)} • {eagle.gender}</div>
                        </div>
                      </td>
                      <td className="p-2.5 border-r border-slate-100">
                        <div className="text-slate-700 font-medium">{eagle.whatsapp || eagle.phone}</div>
                        <div className="text-[9px] text-blue-600 font-bold uppercase tracking-wider mt-0.5 flex items-center">
                          <span className="mr-1">📍</span> {eagle.location} ({eagle.timezone})
                        </div>
                      </td>
                      
                      <td className="p-2.5 border-r border-slate-100">
                        <div className="flex flex-wrap gap-1">
                          <span className={`px-1.5 py-0.5 rounded text-[8px] font-bold uppercase tracking-widest shadow-sm ${getRoleBadge(eagle.role)}`}>
                             {eagle.role}
                          </span>
                          <span className={`px-1.5 py-0.5 rounded text-[8px] font-bold uppercase tracking-widest ${eagle.cohort === 'Both (Dual Member)' ? 'bg-indigo-100 text-indigo-700 border border-indigo-200' : 'bg-slate-100 text-slate-500 border border-slate-200'}`}>
                             {eagle.cohort}
                          </span>
                          <span className="px-1.5 py-0.5 rounded text-[8px] font-bold uppercase tracking-widest bg-blue-50 text-blue-600 border border-blue-200">
                            {getFellowship(eagle.gender, eagle.departments)}
                          </span>
                          {eagle.departments && eagle.departments.filter(d => d !== 'Youths').map(dept => (
                            <span key={dept} className="px-1.5 py-0.5 rounded text-[8px] font-bold uppercase tracking-widest bg-slate-100 text-slate-600 border border-slate-200">
                              {dept}
                            </span>
                          ))}
                        </div>
                      </td>

                      <td className="p-2.5 text-center border-r border-slate-100">
                        <button onClick={() => setShowPrayerHistory(eagle)} className="px-2 py-1 bg-purple-50 text-purple-700 border border-purple-200 rounded text-[9px] font-bold uppercase tracking-wider hover:bg-purple-100 transition shadow-sm">
                          View {eagle.prayerRequests?.length || 0}
                        </button>
                      </td>
                      <td className="p-2.5 text-right">
                        <div className="flex items-center justify-end space-x-2">
                          {eagle.status === 'Pending' ? (
                            <>
                              <button onClick={() => handleApprove(eagle)} className="text-emerald-700 bg-emerald-100 hover:bg-emerald-200 px-2 py-1 rounded border border-emerald-300 font-bold text-[9px] uppercase tracking-wider transition-colors shadow-sm">Approve</button>
                              <button onClick={() => handleDeleteProfile(eagle.id, true)} className="text-red-400 hover:text-red-600 font-bold text-[9px] uppercase tracking-wider transition-colors px-2 py-1">Reject</button>
                            </>
                          ) : (
                            <>
                              <button onClick={() => { setSelectedMember(eagle); setPreviewImage(eagle.avatar || null); setSelectedCohortOption(eagle.cohort || "Eagle's Arena"); setShowProfileModal(true); }} className="text-blue-600 hover:text-blue-800 font-bold text-[9px] uppercase tracking-wider transition-colors">Profile</button>
                              {userPermissions.canDelete && <button onClick={() => handleDeleteProfile(eagle.id)} className="text-red-400 hover:text-red-600 font-bold text-[9px] uppercase tracking-wider transition-colors opacity-0 group-hover:opacity-100">Delete</button>}
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                  {!isLoading && filteredEagles.length === 0 && (
                    <tr><td colSpan="5" className="p-6 text-center text-slate-500 text-xs">No records found for this category.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* --- INTELLIGENCE TAB (ROSTERS & ANALYTICS) --- */}
        {activeTab === 'analytics' && (
          <div className="animate-fade-in space-y-4">
            <div className="flex space-x-2 border-b border-slate-200 pb-2 overflow-x-auto md:overflow-visible">
               <button onClick={() => setAnalyticsView('rosters')} className={`shrink-0 whitespace-nowrap md:shrink md:whitespace-normal px-4 py-1.5 text-xs font-bold uppercase tracking-widest rounded-t-md transition ${analyticsView === 'rosters' ? 'bg-slate-800 text-white' : 'bg-slate-100 text-slate-500 hover:bg-slate-200'}`}>📅 Live & Past Rosters</button>
               <button onClick={() => setAnalyticsView('services')} className={`shrink-0 whitespace-nowrap md:shrink md:whitespace-normal px-4 py-1.5 text-xs font-bold uppercase tracking-widest rounded-t-md transition ${analyticsView === 'services' ? 'bg-slate-800 text-white' : 'bg-slate-100 text-slate-500 hover:bg-slate-200'}`}>📈 Service Performance</button>
               <button onClick={() => setAnalyticsView('members')} className={`shrink-0 whitespace-nowrap md:shrink md:whitespace-normal px-4 py-1.5 text-xs font-bold uppercase tracking-widest rounded-t-md transition ${analyticsView === 'members' ? 'bg-slate-800 text-white' : 'bg-slate-100 text-slate-500 hover:bg-slate-200'}`}>👥 Member Trends</button>
            </div>

            {/* LIVE & PAST ROSTERS */}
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
                           LIVE TODAY ({todayDateStr})
                        </h2>
                     </div>
                     
                     {isLoading ? (
                        <div className="p-8 text-center text-emerald-800 text-xs font-bold animate-pulse">Scanning Cloud Database...</div>
                     ) : liveRosters.length > 0 ? (
                        <table className="w-full text-left border-collapse min-w-[640px] md:min-w-0">
                           <thead>
                              <tr className="bg-emerald-800 text-white text-[9px] uppercase tracking-widest">
                                 <th className="p-2.5 font-bold border-r border-emerald-700 w-1/3">Session Name</th>
                                 <th className="p-2.5 font-bold text-center border-r border-emerald-700">Online Check-Ins</th>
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
                                    <td className="p-2.5 text-right flex items-center justify-end space-x-2">
                                       <button onClick={() => setShowRosterModal(service)} className="px-3 py-1 bg-emerald-600 text-white text-[9px] font-bold uppercase tracking-wider rounded hover:bg-emerald-700 transition shadow-sm">
                                         Live Roster
                                       </button>
                                       
                                       <button onClick={() => handleEndSession(service.date, service.event)} disabled={isReconciling} className="px-3 py-1 bg-slate-800 text-white text-[9px] font-bold uppercase tracking-wider rounded hover:bg-slate-700 transition shadow-sm disabled:opacity-50">
                                         {isReconciling ? 'Running...' : 'End Session'}
                                       </button>
                                    </td>
                                 </tr>
                              ))}
                           </tbody>
                        </table>
                     ) : (
                        <div className="p-8 text-center bg-emerald-50/30">
                           <div className="text-2xl mb-2 opacity-50">📡</div>
                           <p className="text-emerald-800 font-bold text-sm">No live network sessions active today.</p>
                           <p className="text-emerald-600/80 text-[10px] mt-1 uppercase tracking-widest">Any new check-ins will automatically open today's session.</p>
                        </div>
                     )}
                  </div>

                  {/* PAST ROSTERS (ARCHIVED - GROUPED BY YEAR/MONTH) */}
                  <div className="bg-white rounded shadow-sm border border-slate-200 overflow-x-auto md:overflow-hidden">
                     <div className="p-3 border-b border-slate-100 bg-slate-50 flex justify-between items-center">
                        <h2 className="text-slate-900 font-bold text-[11px] uppercase tracking-wider">📅 Historical Network Sessions</h2>
                        <span className="text-[9px] text-slate-500 uppercase tracking-widest font-bold">Archived Sessions: {pastRosters.length}</span>
                     </div>
                     <table className="w-full text-left border-collapse min-w-[760px] md:min-w-0">
                        <thead>
                           <tr className="bg-slate-900 text-white text-[9px] uppercase tracking-widest">
                              <th className="p-2.5 font-bold border-r border-slate-700">Date</th>
                              <th className="p-2.5 font-bold border-r border-slate-700">Session Name</th>
                              <th className="p-2.5 font-bold text-center border-r border-slate-700">Total Check-Ins</th>
                              <th className="p-2.5 font-bold text-right">Actions</th>
                           </tr>
                        </thead>
                        <tbody className="text-xs divide-y divide-slate-100">
                           {Object.keys(groupedPastRosters).length === 0 ? (
                              <tr><td colSpan="4" className="p-6 text-center text-slate-500 text-xs">No past sessions recorded.</td></tr>
                           ) : (
                              Object.keys(groupedPastRosters).sort((a,b) => b - a).map(year => (
                                 <Fragment key={year}>
                                    <tr onClick={() => toggleYear(year)} className="cursor-pointer bg-slate-200 hover:bg-slate-300 transition-colors border-y border-slate-300">
                                       <td colSpan="4" className="p-2.5 font-black text-slate-900 text-[11px] flex items-center">
                                          <span className="mr-2 text-slate-500 text-[9px]">{expandedYears[year] ? '▼' : '▶'}</span> {year} 
                                          <span className="ml-2 text-[8px] bg-slate-800 text-white px-1.5 py-0.5 rounded">{groupedPastRosters[year].total} Sessions</span>
                                       </td>
                                    </tr>

                                    {expandedYears[year] && Object.keys(groupedPastRosters[year].months).sort((a,b) => monthOrder[b] - monthOrder[a]).map(month => {
                                       const monthKey = `${year}-${month}`;
                                       const monthData = groupedPastRosters[year].months[month];
                                       return (
                                          <Fragment key={monthKey}>
                                             <tr onClick={() => toggleMonth(monthKey)} className="cursor-pointer bg-slate-100 hover:bg-slate-200 transition-colors border-b border-slate-200">
                                                <td colSpan="4" className="p-2.5 pl-6 font-bold text-indigo-900 text-[10px] flex items-center">
                                                   <span className="mr-2 text-indigo-400 text-[8px]">{expandedMonths[monthKey] ? '▼' : '▶'}</span> {month} 
                                                   <span className="ml-2 text-[8px] bg-indigo-200 text-indigo-800 px-1.5 py-0.5 rounded">{monthData.total} Sessions</span>
                                                </td>
                                             </tr>

                                             {expandedMonths[monthKey] && monthData.services.map((service, idx) => (
                                                <tr key={`${monthKey}-${idx}`} className="hover:bg-slate-50 transition-colors bg-white">
                                                   <td className="p-2.5 pl-10 border-r border-slate-100 font-bold text-slate-800 text-[10px] flex items-center">
                                                      <span className="w-1 h-1 bg-slate-300 rounded-full mr-2"></span>{service.date}
                                                   </td>
                                                   <td className="p-2.5 border-r border-slate-100 font-bold text-blue-700">{service.event}</td>
                                                   <td className="p-2.5 text-center border-r border-slate-100">
                                                      <span className="bg-slate-100 border border-slate-200 text-slate-800 px-3 py-0.5 rounded shadow-sm font-bold">{service.totalPresent}</span>
                                                   </td>
                                                   <td className="p-2.5 text-right flex items-center justify-end space-x-2">
                                                      <button onClick={() => setShowRosterModal(service)} className="px-3 py-1 bg-slate-800 text-white text-[9px] font-bold uppercase tracking-wider rounded hover:bg-slate-700 transition shadow-sm">
                                                        View Roster
                                                      </button>
                                                      {userPermissions.canDelete && (
                                                        <button onClick={() => handleDeleteSession(service.date, service.event)} className="px-3 py-1 bg-red-50 text-red-600 border border-red-200 text-[9px] font-bold uppercase tracking-wider rounded hover:bg-red-100 transition shadow-sm">
                                                          Delete Session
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

            {/* --- 2. DYNAMIC SERVICE PERFORMANCE ENGINE --- */}
            {analyticsView === 'services' && (
               <div className="animate-slide-in-right">
                  <div className="flex flex-wrap items-center gap-2 md:flex-nowrap md:gap-0 md:space-x-3 bg-white p-2 rounded shadow-sm border border-slate-200 mb-4 inline-flex">
                     <div className="flex items-center space-x-2">
                        <span className="text-[9px] font-bold text-slate-500 uppercase tracking-widest">From:</span>
                        <input type="date" value={perfStartDate} onChange={(e) => setPerfStartDate(e.target.value)} className="px-2 py-1 border border-slate-300 text-slate-700 rounded outline-none focus:border-blue-500 text-[10px] bg-slate-50" />
                     </div>
                     <div className="flex items-center space-x-2">
                        <span className="text-[9px] font-bold text-slate-500 uppercase tracking-widest">To:</span>
                        <input type="date" value={perfEndDate} onChange={(e) => setPerfEndDate(e.target.value)} className="px-2 py-1 border border-slate-300 text-slate-700 rounded outline-none focus:border-blue-500 text-[10px] bg-slate-50" />
                     </div>
                     {(perfStartDate || perfEndDate) && (
                        <button onClick={() => {setPerfStartDate(''); setPerfEndDate('');}} className="px-2 py-1 bg-red-50 text-red-600 font-bold text-[9px] uppercase tracking-wider rounded hover:bg-red-100 transition shadow-sm">Clear Filter</button>
                     )}
                  </div>

                  <div className="grid grid-cols-2 md:grid-cols-5 gap-3 mb-4">
                    {serviceStats.map((stat, idx) => (
                        <div key={idx} className={`p-3 rounded shadow-sm border ${stat.colorClass} flex flex-col justify-between`}>
                          <p className="text-[8px] font-bold uppercase tracking-widest mb-2 opacity-80">{stat.event}</p>
                          <div>
                            <h3 className="text-xl font-black leading-none mb-1">{stat.avgAttendance}</h3>
                            <p className="text-[7px] uppercase font-bold tracking-widest opacity-60">Avg. Attendees</p>
                          </div>
                          <div className="mt-3 pt-2 border-t border-black/10 flex justify-between">
                             <span className="text-[8px] font-bold opacity-80">Lifetme: {stat.totalPresent}</span>
                             <span className="text-[8px] font-bold opacity-80">Sess: {stat.sessionCount}</span>
                          </div>
                        </div>
                    ))}
                  </div>
               </div>
            )}

            {/* MEMBER TRENDS */}
            {analyticsView === 'members' && (
               <div className="animate-slide-in-right">
                  <div className="grid grid-cols-2 md:grid-cols-3 gap-3 mb-4">
                     <div className="bg-gradient-to-br from-orange-500 to-red-500 p-4 rounded shadow-sm text-white col-span-2 md:col-span-1"><p className="text-[9px] font-bold text-orange-100 uppercase tracking-widest mb-1">🔥 Blazing Eagles (5+)</p><h3 className="text-xl font-bold">{eaAnalytics.filter(m => m.trend === 'Blazing').length}</h3></div>
                     <div className="bg-white p-4 rounded shadow-sm border border-slate-200 border-l-4 border-l-emerald-500"><p className="text-[9px] font-bold text-slate-500 uppercase tracking-widest mb-1">Consistent Regulars</p><h3 className="text-xl font-bold text-slate-800">{eaAnalytics.filter(m => m.trend === 'Consistent').length}</h3></div>
                     <div className="bg-white p-4 rounded shadow-sm border border-slate-200 border-l-4 border-l-red-500"><p className="text-[9px] font-bold text-red-500 uppercase tracking-widest mb-1">Declining (At Risk)</p><h3 className="text-xl font-bold text-red-600">{eaAnalytics.filter(m => m.trend === 'Declining').length}</h3></div>
                  </div>
                  <div className="bg-white rounded shadow-sm border border-slate-200 overflow-x-auto md:overflow-hidden">
                     <table className="w-full text-left border-collapse min-w-[720px] md:min-w-0">
                        <thead>
                           <tr className="bg-slate-50 border-b border-slate-200 text-[9px] uppercase tracking-widest text-slate-500">
                              <th className="p-3 font-semibold">Eagle Member</th><th className="p-3 font-semibold text-center">Lifetime Attds</th><th className="p-3 font-semibold text-center">Current Streak</th><th className="p-3 font-semibold text-center">Engagement Trend</th>
                           </tr>
                        </thead>
                        <tbody className="text-xs divide-y divide-slate-100">
                           {eaAnalytics.map((member) => (
                           <tr key={member.memberId} className="hover:bg-slate-50 transition-colors">
                              <td className="p-3"><div className="font-bold text-slate-800 text-sm mb-0.5">{member.name}</div><div className="text-[9px] text-slate-500 font-mono">ID: {member.memberId}</div></td>
                              <td className="p-3 text-center"><span className="text-sm font-bold text-slate-700 bg-slate-100 border border-slate-200 px-3 py-0.5 rounded shadow-sm">{member.lifetime}</span></td>
                              <td className="p-3 text-center">{member.currentStreak > 0 ? <span className="font-bold text-emerald-600">{member.currentStreak} weeks</span> : <span className="font-bold text-red-500">Broken Streak</span>}</td>
                              <td className="p-3 text-center"><span className={`px-2.5 py-1 rounded-full text-[9px] font-bold uppercase tracking-widest border shadow-sm ${getTrendBadge(member.trend)}`}>{member.trend === 'Blazing' && <span className="mr-1">🔥</span>}{member.trend === 'Declining' && <span className="mr-1">📉</span>}{member.trend}</span></td>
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
            <div className="flex flex-wrap gap-2 md:flex-nowrap md:gap-0 justify-between items-center mb-3">
              <div className="flex space-x-2">
                <input type="date" value={filterDate} onChange={(e) => setFilterDate(e.target.value)} className="px-2 py-1 bg-white border border-slate-300 text-slate-700 rounded outline-none focus:border-blue-500 text-[10px] shadow-sm" />
              </div>
              <div className="text-[11px] text-slate-500">Total Global Network Logs: <strong className="text-slate-800">{eaLogs.length}</strong></div>
            </div>
            <div className="bg-white rounded shadow-sm border border-slate-200 overflow-x-auto md:overflow-hidden">
              <table className="w-full text-left border-collapse min-w-[760px] md:min-w-0">
                <thead>
                  <tr className="bg-slate-900 text-white text-[9px] uppercase tracking-widest">
                     <th className="p-2.5 font-bold border-r border-slate-700">Online Member Details</th>
                     <th className="p-2.5 font-bold border-r border-slate-700">Session & Date</th>
                     <th className="p-2.5 font-bold border-r border-slate-700">Time & Method</th>
                     <th className="p-2.5 font-bold text-center border-r border-slate-700">Status</th>
                     <th className="p-2.5 font-bold text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="text-[11px] divide-y divide-slate-100">
                  {isLoading ? (
                    <tr><td colSpan="5" className="p-12 text-center text-slate-500 text-xs font-bold uppercase tracking-widest"><span className="animate-pulse">Loading Live Database Logs...</span></td></tr>
                  ) : eaLogs.filter(log => !filterDate || log.date === filterDate).sort((a,b) => b.rawTime - a.rawTime).map((log) => (
                    <tr key={log.id} className="hover:bg-slate-50 transition-colors group">
                      <td className="p-2.5 border-r border-slate-100"><div className="font-bold text-slate-800 mb-0.5">{log.name}</div><div className="text-[9px] text-slate-500 font-mono">ID: {log.memberId}</div></td>
                      <td className="p-2.5 border-r border-slate-100"><div className="font-bold text-blue-700 text-xs">{log.event}</div><div className="text-[9px] text-slate-400 font-medium mt-0.5">{log.date}</div></td>
                      <td className="p-2.5 border-r border-slate-100"><div className="font-bold text-slate-700">{log.time}</div><div className="text-[8px] text-slate-400 uppercase tracking-wider mt-0.5">{log.method}</div></td>
                      <td className="p-2.5 border-r border-slate-100 text-center"><span className={`px-2 py-0.5 rounded border text-[8px] font-bold uppercase tracking-widest shadow-sm ${getStatusBadge(log.status)}`}>{log.status}</span></td>
                      <td className="p-2.5 text-right">
                        {userPermissions.canDelete && (
                          <button onClick={() => handleDeleteLog(log.id)} className="text-red-400 hover:text-red-600 font-bold text-[9px] uppercase tracking-wider transition-colors opacity-0 group-hover:opacity-100">Delete</button>
                        )}
                      </td>
                    </tr>
                  ))}
                  {!isLoading && eaLogs.length === 0 && (
                    <tr><td colSpan="5" className="p-6 text-center text-slate-500 text-xs">No records found.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

      </div>

      <FloatingAI pageKey="eagles-arena" aiContext={aiContext} />

      {/* --- ADD / MANUAL CHECK-IN MODAL WITH QUICK REGISTRATION --- */}
      {showLogModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-md overflow-hidden border border-slate-200 animate-slide-in-bottom">
            <div className="bg-blue-600 p-4 flex justify-between items-center text-white">
              <div><h3 className="font-bold text-xs uppercase tracking-wider">Manual Check-In</h3><p className="text-[9px] text-blue-200 mt-0.5">Search or Register New Member instantly.</p></div>
              <button onClick={() => {setShowLogModal(false); setIsQuickRegister(false);}} className="text-blue-200 hover:text-white text-lg">✕</button>
            </div>
            <form onSubmit={handleManualLog} className="p-5">
              <div className="mb-4 relative">
                <label className="block text-[9px] font-bold text-slate-500 uppercase mb-1">Verify Network Member</label>
                
                {isQuickRegister ? (
                  <div className="space-y-3 bg-blue-50 p-4 rounded-md border border-blue-200 shadow-inner">
                     <div className="flex justify-between items-center mb-1">
                        <p className="text-[10px] font-bold text-blue-800 uppercase tracking-widest">Quick Profile Registration</p>
                        <button type="button" onClick={() => setIsQuickRegister(false)} className="text-[9px] font-bold text-slate-500 hover:text-slate-700 bg-white border border-slate-300 px-2 py-0.5 rounded transition">Cancel</button>
                     </div>
                     <div className="grid grid-cols-2 gap-2">
                        <input required name="newFirstName" placeholder="First Name" className="w-full border border-blue-300 rounded p-1.5 text-[11px] text-slate-700 focus:outline-none focus:border-blue-500 bg-white" />
                        <input required name="newLastName" placeholder="Last Name" className="w-full border border-blue-300 rounded p-1.5 text-[11px] text-slate-700 focus:outline-none focus:border-blue-500 bg-white" />
                     </div>
                     <div className="grid grid-cols-2 gap-2">
                        <input required name="newPhone" placeholder="Phone Number" defaultValue={searchQuery} className="w-full border border-blue-300 rounded p-1.5 text-[11px] text-slate-700 focus:outline-none focus:border-blue-500 bg-white" />
                        <select name="newGender" className="w-full border border-blue-300 rounded p-1.5 text-[11px] text-slate-700 bg-white focus:outline-none focus:border-blue-500"><option>Male</option><option>Female</option></select>
                     </div>
                     <div className="grid grid-cols-2 gap-2">
                        <input required name="newLocation" placeholder="City, Country" className="w-full border border-blue-300 rounded p-1.5 text-[11px] text-slate-700 focus:outline-none focus:border-blue-500 bg-white" />
                        <select name="newTimezone" className="w-full border border-blue-300 rounded p-1.5 text-[11px] text-slate-700 bg-white focus:outline-none focus:border-blue-500"><option>GMT</option><option>EST</option><option>PST</option><option>CAT</option><option>WAT</option></select>
                     </div>
                  </div>
                ) : selectedSearchMember ? (
                  <div className="flex items-center justify-between border border-blue-300 bg-blue-50 rounded-md p-2 shadow-sm">
                    <div><div className="text-[11px] font-bold text-blue-800">✅ {selectedSearchMember.firstName} {selectedSearchMember.lastName}</div><div className="text-[9px] text-blue-600 font-mono mt-0.5">{selectedSearchMember.displayId} • {selectedSearchMember.phone}</div></div>
                    <button type="button" onClick={() => {setSelectedSearchMember(null); setSearchQuery('');}} className="text-blue-500 hover:text-blue-700 text-[10px] font-bold uppercase bg-blue-100 px-2 py-1 rounded">Change</button>
                  </div>
                ) : (
                  <div>
                    <input name="searchName" type="text" placeholder="Type name or ANY phone format (e.g. 024, +233...)" value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} className="w-full border-2 border-blue-300 rounded p-1.5 text-xs text-slate-700 focus:border-blue-500 focus:outline-none shadow-inner" autoComplete="off" />
                    {searchQuery.length > 2 && searchResults.length === 0 && (
                      <div className="mt-2 text-[10px] text-red-500 font-bold flex justify-between items-center bg-red-50 p-2 rounded border border-red-200">
                        <span>No member found in database.</span>
                        <button type="button" onClick={() => setIsQuickRegister(true)} className="bg-red-500 text-white px-2 py-1 rounded shadow-sm hover:bg-red-600 transition tracking-wider">Register & Check-In</button>
                      </div>
                    )}
                    {searchResults.length > 0 && (
                      <div className="absolute z-10 w-full mt-1 bg-white border border-blue-200 rounded-md shadow-xl overflow-hidden">
                        {searchResults.map(member => (
                          <div key={member.id} onClick={() => setSelectedSearchMember(member)} className="p-3 hover:bg-blue-50 cursor-pointer border-b border-slate-100 last:border-0 flex justify-between items-center">
                            <div>
                               <div className="text-[11px] font-bold text-slate-800">{member.firstName} {member.lastName}</div>
                               <div className="text-[9px] text-slate-500 mt-0.5">{member.phone}</div>
                            </div>
                            <div className="text-[9px] font-mono text-blue-500 bg-blue-50 px-2 py-1 rounded">{member.displayId}</div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
              <div className="grid grid-cols-2 gap-2 mb-4">
                <div><label className="block text-[9px] font-bold text-slate-500 uppercase mb-1">Session Name (Auto)</label><input readOnly name="event" type="text" value={liveSessionName} className="w-full border border-slate-300 rounded p-1.5 text-[11px] text-slate-500 bg-slate-50 outline-none" /></div>
                <div><label className="block text-[9px] font-bold text-slate-500 uppercase mb-1">Date</label><input required name="date" type="date" defaultValue={todayDateStr} className="w-full border border-slate-300 rounded p-1.5 text-[11px] text-slate-700 focus:border-blue-500 focus:outline-none" /></div>
              </div>
              <div className="grid grid-cols-2 gap-2 mb-5">
                <div>
                  <label className="block text-[9px] font-bold text-slate-500 uppercase mb-1">Status</label>
                  <select name="status" className="w-full border border-slate-300 rounded p-1.5 text-[11px] text-slate-700 focus:border-blue-500 focus:outline-none bg-white"><option value="Present">Present</option><option value="Absent">Absent</option></select>
                </div>
                <div>
                  <label className="block text-[9px] font-bold text-blue-500 uppercase mb-1">Custom Arrival Time</label>
                  <input required name="time" type="time" defaultValue={new Date().toTimeString().substring(0, 5)} className="w-full border-2 border-blue-200 bg-blue-50/50 rounded p-1.5 text-[11px] text-blue-800 font-bold focus:border-blue-500 focus:outline-none" />
                </div>
              </div>
              <div className="pt-3 flex justify-end space-x-2 border-t border-slate-100">
                <button type="button" onClick={() => {setShowLogModal(false); setIsQuickRegister(false);}} className="px-3 py-1.5 bg-white border border-slate-300 text-slate-700 rounded hover:bg-slate-50 transition text-[9px] font-bold uppercase tracking-wider">Cancel</button>
                <button type="submit" className="px-3 py-1.5 bg-blue-600 text-white rounded hover:bg-blue-700 transition text-[9px] font-bold uppercase tracking-wider shadow-sm">Save Check-In</button>
              </div>
            </form>
          </div>
        </div>
      )}

     {/* --- GLOBAL SHARE LINK MODAL --- */}
      {showShareModal && userPermissions.canShareQR && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-sm overflow-hidden border border-slate-200 animate-slide-in-bottom">
            <div className="bg-slate-900 p-3 flex justify-between items-center text-white">
              <h3 className="font-bold text-xs uppercase tracking-wider flex items-center">
                <span className="mr-2">🔗</span> Share Link
              </h3>
              <button onClick={() => setShowShareModal(null)} className="text-slate-400 hover:text-white text-lg">✕</button>
            </div>
            
            {(() => {
                let description = "";
                let shareLink = "";
                let message = "";
                
                if (showShareModal === 'registration') {
                  description = "Collects details for new Eagles to join the network."; 
                  shareLink = `${window.location.origin}/join/eagles-arena`; 
                  message = `Join the Eagle's Arena Online Prayer Network! Register here: ${shareLink}`;
                } else if (showShareModal === 'attendance') {
                  description = "Eagles enter their Phone to instantly log into the current Live Session."; 
                  shareLink = `${window.location.origin}/attendance/eagles-arena`; 
                  message = `Eagle's Arena is LIVE! Check in for today's session here: ${shareLink}`;
                } else if (showShareModal === 'prayer') {
                  description = "Appends prayer requests directly to their system profile."; 
                  shareLink = `${window.location.origin}/prayer-request`; 
                  message = `Submit your prayer requests for Eagle's Arena here: ${shareLink}`;
                }
                
                return (
                  <div className="p-5">
                    <p className="text-[11px] text-slate-600 mb-4 leading-relaxed">{description}</p>
                    <div className="flex items-center bg-slate-50 border border-slate-300 rounded p-1 mb-5">
                      <input type="text" readOnly value={shareLink} className="bg-transparent flex-1 text-[10px] text-slate-600 outline-none px-2 font-mono" />
                      <button onClick={() => handleCopy(shareLink, showShareModal)} className={`${linkCopied === showShareModal ? 'bg-emerald-500' : 'bg-slate-800'} text-white px-2 py-1.5 rounded text-[9px] font-bold hover:bg-slate-700 transition uppercase tracking-wider shadow-sm`}>
                        {linkCopied === showShareModal ? '✓ Copied' : 'Copy'}
                      </button>
                    </div>
                    <button onClick={() => handleWhatsAppShare(message)} className="w-full bg-emerald-500 hover:bg-emerald-600 text-white py-2 rounded text-[10px] font-bold uppercase tracking-widest transition flex justify-center items-center shadow-sm">
                      <span className="mr-2">💬</span> SEND TO WHATSAPP
                    </button>
                  </div>
                );
            })()}
          </div>
        </div>
      )}

      {/* --- ADD / PROFILE MODAL --- */}
      {showProfileModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[60] flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-md overflow-hidden border border-slate-200 animate-slide-in-right">
            
            <div className="bg-blue-600 p-4 flex justify-between items-center text-white">
              <div>
                <h3 className="font-bold text-xs uppercase tracking-wider">{selectedMember ? `${selectedMember.firstName} ${selectedMember.lastName}` : "Register Online Member"}</h3>
                <p className="text-blue-200 text-[9px] font-mono mt-0.5">{selectedMember ? `ID: EA-${String(selectedMember.id).substring(0,4)}` : "Generating ID..."}</p>
              </div>
              <div className="flex items-center space-x-3">
                <button onClick={() => {setShowProfileModal(false); setSelectedMember(null);}} className="text-blue-200 hover:text-white text-lg ml-1">✕</button>
              </div>
            </div>
            
            <form onSubmit={handleSaveProfile} className="p-5 overflow-y-auto max-h-[75vh]">
              
              <div className="flex items-center mb-5 border-b border-slate-100 pb-5">
                <div onClick={(e) => { e.stopPropagation(); if (previewImage) setLargePreviewSrc(previewImage); }} className={`h-14 w-14 rounded-full bg-slate-200 flex items-center justify-center text-xl font-bold text-slate-400 border-2 border-dashed border-slate-400 mr-4 overflow-hidden ${previewImage ? 'cursor-zoom-in border-solid border-indigo-400 shadow-sm' : ''}`}>
                  {previewImage ? <img src={previewImage} alt="Profile" className="h-full w-full object-cover pointer-events-none" /> : (selectedMember ? selectedMember.firstName.charAt(0) : "👤")}
                </div>
                <div>
                  <input type="file" ref={fileInputRef} onChange={handleImageUpload} className="hidden" accept="image/*" />
                  <div className="flex space-x-2 mb-1">
                    <button type="button" onClick={() => fileInputRef.current.click()} disabled={isUploading} className="px-2 py-1 bg-white border border-slate-300 rounded text-[9px] font-bold text-slate-700 hover:bg-slate-50 transition shadow-sm uppercase tracking-wider disabled:opacity-50">
                      {isUploading ? "⏳ Uploading..." : "📷 Photo"}
                    </button>
                    {previewImage && <button type="button" onClick={() => setPreviewImage(null)} className="px-2 py-1 bg-white border border-red-200 text-red-500 rounded text-[9px] font-bold hover:bg-red-50 transition shadow-sm uppercase tracking-wider">🗑️</button>}
                  </div>
                </div>
              </div>

              <div className="space-y-3 flex-1">
                
                <div className="grid grid-cols-3 gap-2">
                  <div className="col-span-1">
                    <label className="block text-[9px] font-bold text-slate-500 uppercase mb-1">Title</label>
                    <select name="title" defaultValue={selectedMember?.title || ""} className="w-full border border-slate-300 rounded p-1.5 text-[11px] text-slate-700 focus:border-blue-500 focus:outline-none bg-white">
                      <option value="">None</option>
                      {TITLES.map(t => <option key={t} value={t}>{t}</option>)}
                    </select>
                  </div>
                  <div className="col-span-1"><label className="block text-[9px] font-bold text-slate-500 uppercase mb-1">First Name</label><input required name="firstName" type="text" defaultValue={selectedMember?.firstName} className="w-full border border-slate-300 rounded p-1.5 text-[11px] text-slate-700 focus:border-blue-500 focus:outline-none" /></div>
                  <div className="col-span-1"><label className="block text-[9px] font-bold text-slate-500 uppercase mb-1">Last Name</label><input required name="lastName" type="text" defaultValue={selectedMember?.lastName} className="w-full border border-slate-300 rounded p-1.5 text-[11px] text-slate-700 focus:border-blue-500 focus:outline-none" /></div>
                </div>
                
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[9px] font-bold text-slate-500 uppercase mb-1">Gender</label>
                    <select name="gender" defaultValue={selectedMember?.gender || "Male"} className="w-full border border-slate-300 rounded p-1.5 text-[11px] text-slate-700 focus:border-blue-500 focus:outline-none bg-white">
                      <option>Male</option><option>Female</option>
                    </select>
                  </div>
                  <div><label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Email Address</label><input name="email" type="email" defaultValue={selectedMember?.email} className="w-full border border-slate-300 rounded p-1.5 text-[11px] text-slate-700 focus:border-blue-500 focus:outline-none" /></div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div><label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Phone Number</label><input required name="phone" type="text" defaultValue={selectedMember?.phone} className="w-full border border-slate-300 rounded p-1.5 text-[11px] text-slate-700 focus:border-blue-500 focus:outline-none" /></div>
                  <div><label className="block text-[10px] font-bold text-green-600 uppercase mb-1">WhatsApp</label><input name="whatsapp" type="text" defaultValue={selectedMember?.whatsapp} className="w-full border border-green-300 rounded p-1.5 text-[11px] text-slate-700 focus:border-green-500 focus:outline-none bg-green-50/30" /></div>
                </div>

                <div className="grid grid-cols-2 gap-2 bg-slate-50 p-2 rounded border border-slate-100 mt-2">
                  <div>
                    <label className="block text-[9px] font-bold text-slate-500 uppercase mb-1">Status (Optional)</label>
                    <select name="employmentStatus" defaultValue={selectedMember?.employmentStatus || ""} className="w-full border border-slate-300 rounded p-1.5 text-[11px] text-slate-700 focus:border-blue-500 focus:outline-none bg-white">
                      <option value="">Select...</option>
                      {EMPLOYMENT_STATUS.map(s => <option key={s} value={s}>{s}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[9px] font-bold text-slate-500 uppercase mb-1">Work/School Name</label>
                    <input name="workSchoolLocation" type="text" placeholder="e.g., KNUST" defaultValue={selectedMember?.workSchoolLocation || ""} className="w-full border border-slate-300 rounded p-1.5 text-[11px] text-slate-700 focus:border-blue-500 focus:outline-none" />
                  </div>
                </div>
                
                <div className="grid grid-cols-2 gap-3 pt-2">
                  <div><label className="block text-[10px] font-bold text-blue-600 uppercase mb-1">Global Location</label><input required name="location" type="text" defaultValue={selectedMember?.location} placeholder="City, Country" className="w-full border border-blue-200 bg-blue-50/30 rounded p-1.5 text-[11px] text-slate-700 focus:border-blue-500 focus:outline-none" /></div>
                  <div>
                    <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Timezone</label>
                    <select name="timezone" defaultValue={selectedMember?.timezone || "GMT"} className="w-full border border-slate-300 rounded p-1.5 text-[11px] text-slate-700 focus:border-blue-500 focus:outline-none bg-white"><option>GMT</option><option>EST</option><option>PST</option><option>CAT</option><option>WAT</option></select>
                  </div>
                </div>
                
                <div className="border-t border-slate-100 pt-4 mt-2">
                  <div className="grid grid-cols-2 gap-3 mb-3">
                    <div>
                      <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Online Role</label>
                      <select name="role" defaultValue={selectedMember?.role || "Online Member"} className="w-full border border-slate-300 rounded p-1.5 text-[11px] text-slate-700 focus:border-blue-500 focus:outline-none bg-white">
                         <option value="Online Member">Online Member</option>
                         <option value="First-Time Visitor">First-Time Visitor</option>
                         
                         {selectedCohortOption === "Both (Dual Member)" && (
                            <>
                               <option value="Head Pastor">Head Pastor</option>
                               <option value="Elder">Elder</option>
                               <option value="Deacons">Deacons</option>
                               <option value="Deaconess">Deaconess</option>
                               <option value="Staff">Staff</option>
                               <option value="Worker">Worker</option>
                               <option value="Member">Member (Physical)</option>
                            </>
                         )}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Network Cohort</label>
                      <select name="cohort" value={selectedCohortOption} onChange={(e) => setSelectedCohortOption(e.target.value)} className="w-full border border-slate-300 rounded p-1.5 text-[11px] text-slate-700 focus:border-blue-500 focus:outline-none bg-white">
                        <option value="Eagle's Arena">Eagle's Arena</option>
                        <option value="Both (Dual Member)">Both (Dual Member)</option>
                        {selectedMember && <option value="PCI-KHT Obuasi">PCI-KHT Obuasi</option>}
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block text-[9px] font-bold text-slate-500 uppercase mb-1.5">Departments (Multiple)</label>
                    <div className="grid grid-cols-2 gap-1.5 bg-slate-50 p-2 rounded border border-slate-200">
                      {DEPARTMENTS.map(dept => (
                        <label key={dept} className="flex items-center space-x-1.5 text-[10px] text-slate-700 cursor-pointer hover:bg-slate-200 p-1 rounded transition">
                          <input type="checkbox" name="departments" value={dept} defaultChecked={selectedMember?.departments?.includes(dept)} className="w-3 h-3 text-blue-600 focus:ring-blue-500 rounded border-slate-300" />
                          <span>{dept}</span>
                        </label>
                      ))}
                    </div>
                    <p className="text-[8px] text-slate-400 mt-1 uppercase tracking-wider">*Syncs with physical directory if Dual Member</p>
                  </div>

                </div>
              </div>

              <div className="pt-4 flex justify-end space-x-3 mt-4 border-t border-slate-100">
                <button type="button" onClick={() => {setShowProfileModal(false); setSelectedMember(null);}} className="px-3 py-1.5 bg-white border border-slate-300 text-slate-700 rounded-md hover:bg-slate-50 transition text-[10px] font-bold uppercase tracking-wider">Cancel</button>
                <button type="submit" disabled={isUploading} className="px-3 py-1.5 bg-blue-600 text-white rounded-md hover:bg-blue-700 transition text-[10px] font-bold uppercase tracking-wider shadow-sm disabled:opacity-50">Save Profile</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* --- NEW PRAYER REQUEST HISTORY MODAL --- */}
      {showPrayerHistory && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[70] flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-lg overflow-hidden border border-slate-200 animate-slide-in-bottom flex flex-col max-h-[85vh]">
            <div className="bg-purple-700 p-4 flex justify-between items-center text-white shrink-0">
              <div>
                <h3 className="font-bold text-sm tracking-wider flex items-center">
                  <span className="mr-2">🙏</span> Prayer Request History
                </h3>
                <p className="text-purple-200 text-[10px] mt-0.5">{showPrayerHistory.firstName} {showPrayerHistory.lastName} • ID: EA-{String(showPrayerHistory.id).substring(0,4)}</p>
              </div>
              <button onClick={() => setShowPrayerHistory(null)} className="text-purple-200 hover:text-white text-lg font-bold">✕</button>
            </div>
            
            <div className="p-5 overflow-y-auto flex-1 bg-slate-50">
               {!showPrayerHistory.prayerRequests || showPrayerHistory.prayerRequests.length === 0 ? (
                  <div className="flex flex-col items-center justify-center py-10 text-slate-400">
                     <span className="text-4xl mb-3 opacity-50">🕊️</span>
                     <p className="font-bold text-xs uppercase tracking-widest">No prayer requests filed yet.</p>
                  </div>
               ) : (
                  <div className="space-y-4">
                     {showPrayerHistory.prayerRequests.map((req, i) => (
                        <div key={i} className="bg-white p-4 rounded-lg shadow-sm border border-purple-100 relative group">
                           <div className="flex justify-between items-start mb-2 border-b border-slate-100 pb-2">
                              <span className="text-[9px] font-bold text-purple-600 uppercase tracking-widest">{req.date}</span>
                              <span className={`text-[8px] font-bold uppercase tracking-widest px-2 py-0.5 rounded ${req.status === 'Answered' ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'}`}>{req.status || 'Pending'}</span>
                           </div>
                           <p className="text-xs text-slate-700 leading-relaxed font-medium">{req.request}</p>
                           
                           {/* 🛡️ THE FIX: Admin Delete Button */}
                           {userPermissions.canDelete && (
                              <button 
                                onClick={() => handleDeletePrayerRequest(req.id)} 
                                className="absolute top-3 right-3 text-red-400 hover:text-red-600 bg-red-50 hover:bg-red-100 p-1 rounded opacity-0 group-hover:opacity-100 transition-opacity"
                                title="Delete Prayer Request"
                              >
                                🗑️
                              </button>
                           )}
                        </div>
                     ))}
                  </div>
               )}
            </div>
            <div className="p-3 bg-white border-t border-slate-200 flex justify-end shrink-0">
              <button onClick={() => setShowPrayerHistory(null)} className="px-4 py-1.5 bg-slate-800 text-white rounded text-[10px] font-bold uppercase tracking-wider hover:bg-slate-700 transition shadow-sm">Close Window</button>
            </div>
          </div>
        </div>
      )}

      {/* --- SHARE SPECIFIC PROFILE MODAL --- */}
      {showShareProfileModal && selectedMember && userPermissions.canShareQR && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[70] flex items-center justify-center p-4">
          <div className="bg-white rounded shadow-2xl w-full max-w-sm overflow-hidden border border-slate-200 animate-slide-in-bottom">
            <div className="bg-slate-900 p-3 flex justify-between items-center text-white">
              <h3 className="font-bold text-xs uppercase tracking-wider">Share Profile Links</h3>
              <button onClick={() => setShowShareProfileModal(false)} className="text-slate-400 hover:text-white">✕</button>
            </div>
            <div className="p-4 space-y-4">
              <div>
                <label className="block text-[9px] font-bold text-slate-500 uppercase mb-1">Read-Only View Link</label>
                <div className="flex items-center bg-slate-50 border border-slate-300 rounded p-1">
                  <input type="text" readOnly value={`${window.location.origin}/profile/EA-${String(selectedMember.id).substring(0,4)}?mode=view`} className="bg-transparent flex-1 text-[10px] text-slate-600 outline-none px-2 font-mono" />
                  <button onClick={() => handleCopy(`${window.location.origin}/profile/EA-${String(selectedMember.id).substring(0,4)}?mode=view`, 'readonly')} className={`${linkCopied === 'readonly' ? 'bg-green-500' : 'bg-slate-800'} text-white px-2 py-1 rounded text-[9px] font-bold hover:bg-slate-700 transition uppercase tracking-wider shadow-sm`}>{linkCopied === 'readonly' ? '✓ Copied' : 'Copy'}</button>
                </div>
              </div>
              <div className="pt-2 border-t border-slate-100">
                <label className="block text-[9px] font-bold text-blue-600 uppercase mb-1">Editable Update Link</label>
                <div className="flex items-center bg-blue-50 border border-blue-300 rounded p-1">
                  <input type="text" readOnly value={`${window.location.origin}/profile/EA-${String(selectedMember.id).substring(0,4)}?mode=edit`} className="bg-transparent flex-1 text-[10px] text-blue-700 outline-none px-2 font-mono" />
                  <button onClick={() => handleCopy(`${window.location.origin}/profile/EA-${String(selectedMember.id).substring(0,4)}?mode=edit`, 'edit')} className={`${linkCopied === 'edit' ? 'bg-green-500' : 'bg-blue-600'} text-white px-2 py-1 rounded text-[9px] font-bold hover:bg-blue-700 transition uppercase tracking-wider shadow-sm`}>{linkCopied === 'edit' ? '✓ Copied' : 'Copy'}</button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* --- PAST SERVICE ROSTER MODAL --- */}
      {showRosterModal && (
        <div className="fixed inset-0 bg-slate-900/70 backdrop-blur-sm z-[90] flex items-center justify-center p-4">
          <div className="bg-white rounded shadow-2xl w-full max-w-4xl h-[85vh] overflow-hidden border border-slate-200 flex flex-col animate-scale-in">
            <div className="bg-slate-900 p-4 flex flex-wrap gap-2 md:flex-nowrap md:gap-0 justify-between items-center text-white shrink-0">
              <div>
                 <h3 className="font-bold text-base tracking-wide flex items-center"><span className="mr-2">📅</span> {showRosterModal.event}</h3>
                 <p className="text-[10px] text-slate-400 uppercase tracking-widest mt-1">Service Date: {showRosterModal.date}</p>
              </div>
              <div className="flex items-center space-x-4">
                 <div className="bg-slate-800 border border-slate-700 px-3 py-1 rounded text-[10px] font-bold flex space-x-3">
                   <span className="text-emerald-400">Present: {showRosterModal.totalPresent}</span>
                   <span className="text-slate-500">|</span>
                   <span className="text-red-400">Absent: {showRosterModal.totalAbsent}</span>
                 </div>
                 <button onClick={() => setShowRosterModal(null)} className="text-slate-400 hover:text-white text-xl font-bold">✕</button>
              </div>
            </div>
            
            <div className="flex-1 overflow-y-auto overflow-x-auto bg-slate-50 p-3 md:p-6">
              <table className="w-full text-left border-collapse bg-white rounded shadow-sm border border-slate-200 min-w-[640px] md:min-w-0">
                <thead>
                  <tr className="bg-slate-100 border-b border-slate-200 text-[9px] uppercase tracking-widest text-slate-500">
                     <th className="p-3 font-bold border-r border-slate-200">Online Member Details</th>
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
                      
                      {userPermissions.canDelete && (
                        <td className="p-3 text-right border-r border-slate-100">
                          <button onClick={() => handleDeleteLog(a.id)} className="text-red-500 hover:text-red-700 font-bold text-[9px] uppercase tracking-wider transition-colors shadow-sm">Delete</button>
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

      {largePreviewSrc && (
        <div onClick={() => setLargePreviewSrc(null)} className="fixed inset-0 bg-black/90 z-[100] flex items-center justify-center p-8 cursor-zoom-out backdrop-blur-sm">
          <img src={largePreviewSrc} alt="Large Preview" className="max-h-full max-w-full rounded shadow-2xl border-2 border-white/10" />
        </div>
      )}
    </div>
  );
}

export default EaglesArena;