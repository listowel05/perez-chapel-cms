import { useState, useEffect, Fragment } from 'react';
import Sidebar from '../components/Sidebar';
import FloatingAI from '../components/FloatingAI';

function ChangeTracker() {
  const [currentUser, setCurrentUser] = useState(() => {
    try {
      const savedSession = localStorage.getItem('kht_active_session');
      if (savedSession) return JSON.parse(savedSession);
    } catch (e) {
      console.error("Session parse error", e);
    }
    return { name: "System User", role: "Member" };
  });

  const [selectedLogs, setSelectedLogs] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  
  // The Ghost Blacklist: Keeps track of logs the Admin has deleted
  const [deletedLogIds, setDeletedLogIds] = useState(() => {
    const saved = localStorage.getItem('kht_deleted_logs');
    return saved ? JSON.parse(saved) : [];
  });

  useEffect(() => {
    localStorage.setItem('kht_deleted_logs', JSON.stringify(deletedLogIds));
  }, [deletedLogIds]);

  // --- HIERARCHICAL FOLDER STATE ---
  const currentDate = new Date();
  const currentYear = currentDate.getFullYear().toString();
  const currentMonth = currentDate.toLocaleString('default', { month: 'long' });
  const currentMonthKey = `${currentYear}-${currentMonth}`;

  const [expandedYears, setExpandedYears] = useState({ [currentYear]: true });
  const [expandedMonths, setExpandedMonths] = useState({ [currentMonthKey]: true });

  const toggleYear = (year) => setExpandedYears(prev => ({ ...prev, [year]: !prev[year] }));
  const toggleMonth = (monthKey) => setExpandedMonths(prev => ({ ...prev, [monthKey]: !prev[monthKey] }));
  const monthOrder = { 'January':1, 'February':2, 'March':3, 'April':4, 'May':5, 'June':6, 'July':7, 'August':8, 'September':9, 'October':10, 'November':11, 'December':12 };

  // --- MASTER AGGREGATED STATE ---
  const [groupedAuditLogs, setGroupedAuditLogs] = useState({});
  const [totalLogCount, setTotalLogCount] = useState(0);

  // --- 🛡️ THE FIX: JWT SECURED AUDIT SYNC ---
  const syncDatabases = async () => {
    const token = localStorage.getItem('kht_token');
    const headers = token ? { 'Authorization': `Bearer ${token}` } : {};

    try {
      const [memRes, eaRes, soulRes, attRes, prayRes, finRes] = await Promise.all([
        fetch('https://kht-backend.onrender.com/api/v1/members', { headers }),
        fetch('https://kht-backend.onrender.com/api/v1/eagles', { headers }),
        fetch('https://kht-backend.onrender.com/api/v1/souls', { headers }),
        fetch('https://kht-backend.onrender.com/api/v1/attendance', { headers }),
        fetch('https://kht-backend.onrender.com/api/v1/prayer', { headers }),
        fetch('https://kht-backend.onrender.com/api/v1/finances', { headers })
      ]);

      let freshLogs = [];
      const twoYearsAgoMs = Date.now() - (730 * 24 * 60 * 60 * 1000); 

      if (memRes.ok) {
        (await memRes.json()).forEach(m => {
           const logId = m.id;
           freshLogs.push({ id: `DIR-${logId}`, action: "Member Profile Created", user: "System / Admin", role: "Operations", details: `Added ${m.first_name} ${m.last_name} to the main directory as ${m.role}.`, timestamp: new Date(logId).toLocaleString(), rawTime: logId });
        });
      }

      if (eaRes.ok) {
        (await eaRes.json()).forEach(e => {
           const logId = e.id;
           freshLogs.push({ id: `EA-${logId}`, action: "Online Network Joined", user: "System / Admin", role: "Operations", details: `Registered ${e.first_name} ${e.last_name} (${e.location}) to Eagle's Arena.`, timestamp: new Date(logId).toLocaleString(), rawTime: logId });
        });
      }

      if (soulRes.ok) {
        (await soulRes.json()).forEach(s => {
           const logId = s.id;
           freshLogs.push({ id: `SOUL-${logId}`, action: "Evangelism Pipeline", user: s.sponsor || "System", role: "Evangelist", details: `Logged ${s.first_name} ${s.last_name} into the system. Current Status: ${s.status}.`, timestamp: new Date(logId).toLocaleString(), rawTime: logId });
        });
      }

      if (attRes.ok) {
        (await attRes.json()).forEach(a => {
           const logId = a.id;
           freshLogs.push({ id: `ATT-${logId}`, action: a.method.includes("Reconciliation") ? "System Auto-Absence" : "Attendance Check-In", user: a.method.includes("Reconciliation") ? "Automated Script" : "System / Admin", role: "Operations", details: `Marked ${a.member_name} as ${a.status} for ${a.event_type}.`, timestamp: new Date(logId).toLocaleString(), rawTime: logId });
        });
      }

      if (prayRes.ok) {
        (await prayRes.json()).forEach(p => {
           const logId = p.id;
           freshLogs.push({ id: `PRY-${logId}`, action: "Prayer Session Logged", user: p.staff, role: p.role, details: `Completed a ${p.duration} corporate prayer session. Peak Intensity: ${p.intensity}.`, timestamp: new Date(logId).toLocaleString(), rawTime: logId });
        });
      }

      if (finRes.ok) {
        (await finRes.json()).forEach(f => {
           if (f.id.startsWith('TXN-')) {
             const simulatedTime = new Date(`${f.date}T12:00:00`).getTime();
             freshLogs.push({ id: f.id, action: "Revenue Logged", user: f.logged_by, role: "Finance Dept", details: `Secured GHS ${f.amount} for ${f.category}. Source: ${f.member_source}.`, timestamp: new Date(simulatedTime).toLocaleString(), rawTime: simulatedTime });
           }
        });
      }

      // Add Local UI Interactions
      const navs = JSON.parse(localStorage.getItem('kht_navigation_logs')) || [];
      navs.forEach(n => {
        if (n.path !== '/changes') {
          freshLogs.push({ id: `NAV-${n.id}`, action: `Nav: ${n.path}`, user: n.user, role: n.role, details: `User navigated to the ${n.name} module.`, timestamp: new Date(n.id).toLocaleString(), rawTime: n.id });
        }
      });

      const clicks = JSON.parse(localStorage.getItem('kht_interaction_logs')) || [];
      clicks.forEach(c => {
        freshLogs.push({
          id: `CLK-${c.id}`,
          action: "User Interaction", 
          user: c.user || "System User",
          role: c.role || "Unknown",
          details: `Action executed via the '${c.elementName}' button.`,
          timestamp: new Date(c.id).toLocaleString(),
          rawTime: c.id
        });
      });

      freshLogs.push({ id: "SYS-BOOT-001", action: "System Initialized", user: "Listowel Owusu", role: "Super Admin (IT)", details: "PCI Kingdom Hill Temple core operational databases launched successfully.", timestamp: "System Base Time", rawTime: 0 });

      const filteredLogs = freshLogs.filter(log => {
         const isDeleted = deletedLogIds.includes(log.id);
         const isTooOld = log.rawTime > 0 && log.rawTime < twoYearsAgoMs; 
         return !isDeleted && !isTooOld;
      });

      filteredLogs.sort((a, b) => b.rawTime - a.rawTime);
      setTotalLogCount(filteredLogs.length);

      const grouped = {};
      filteredLogs.forEach(log => {
         let d;
         if (log.rawTime === 0) d = new Date(); 
         else d = new Date(log.rawTime);

         const year = d.getFullYear().toString();
         const month = d.toLocaleString('default', { month: 'long' });

         if (!grouped[year]) grouped[year] = { year, total: 0, months: {} };
         if (!grouped[year].months[month]) grouped[year].months[month] = { month, total: 0, logs: [] };

         grouped[year].months[month].logs.push(log);
         grouped[year].total++;
         grouped[year].months[month].total++;
      });

      setGroupedAuditLogs(grouped);
    } catch (error) {
      console.error("Audit Trail Sync Failed", error);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    syncDatabases();
    const interval = setInterval(() => { syncDatabases(); }, 5000);
    return () => clearInterval(interval);
  }, [deletedLogIds]); 

  const isSuperAdmin = currentUser?.role === "Super Admin (IT)";

  const handleSelectOne = (id) => {
    if (selectedLogs.includes(id)) setSelectedLogs(selectedLogs.filter(logId => logId !== id));
    else setSelectedLogs([...selectedLogs, id]);
  };

  const handleDeleteSelected = () => {
    if (!isSuperAdmin) return alert("Security Violation: Only Super Admin can delete logs.");
    if (selectedLogs.length === 0) return;
    if (window.confirm(`Are you sure you want to delete ${selectedLogs.length} logs from the audit trail?`)) {
      setDeletedLogIds(prev => [...prev, ...selectedLogs]);
      setSelectedLogs([]);
    }
  };

  const handleSelectAll = (e) => {
    if (e.target.checked) {
       let allCurrentIds = [];
       Object.values(groupedAuditLogs).forEach(yr => {
          Object.values(yr.months).forEach(mo => {
             mo.logs.forEach(l => allCurrentIds.push(l.id));
          });
       });
       setSelectedLogs(allCurrentIds);
    } else {
       setSelectedLogs([]);
    }
  };

  const handleFlushAll = () => {
    if (!isSuperAdmin) return alert("Security Violation: Only Super Admin can flush logs.");
    if (window.confirm("CRITICAL WARNING: This will permanently erase the ENTIRE audit trail visible here. Proceed?")) {
       alert("Initiating deep database wipe...");
       let allCurrentIds = [];
       Object.values(groupedAuditLogs).forEach(yr => {
          Object.values(yr.months).forEach(mo => {
             mo.logs.forEach(l => allCurrentIds.push(l.id));
          });
       });
      setDeletedLogIds(prev => [...prev, ...allCurrentIds]);
      setSelectedLogs([]);
    }
  };

  const getActionBadge = (action) => {
    const actionLower = action.toLowerCase();
    if (actionLower.includes("interaction")) return "bg-orange-100 text-orange-700 border-orange-300";
    if (actionLower.includes("nav:")) return "bg-slate-200 text-slate-700 border-slate-300";
    if (actionLower.includes("created") || actionLower.includes("pipeline") || actionLower.includes("joined")) return "bg-blue-100 text-blue-700 border-blue-200";
    if (actionLower.includes("revenue")) return "bg-emerald-100 text-emerald-700 border-emerald-200";
    if (actionLower.includes("prayer")) return "bg-purple-100 text-purple-700 border-purple-200";
    if (actionLower.includes("attendance")) return "bg-amber-100 text-amber-700 border-amber-200";
    if (actionLower.includes("absence")) return "bg-red-100 text-red-700 border-red-200";
    if (actionLower.includes("initialized")) return "bg-slate-800 text-white border-slate-900";
    return "bg-slate-100 text-slate-700 border-slate-200";
  };

  const aiContext = {
    pageTitle: "Global Change Tracker",
    description: "System-wide audit trail recording user interactions, creations, and financial logging across all modules.",
    stats: {
      totalLogsDisplayed: totalLogCount,
      totalDeletedGhostLogs: deletedLogIds.length
    },
    recentSystemActivity: Object.values(groupedAuditLogs)
      .flatMap(yearData => Object.values(yearData.months).flatMap(monthData => monthData.logs))
      .slice(0, 150)
      .map(l => ({ timestamp: l.timestamp, user: l.user, role: l.role, action: l.action, details: l.details }))
  };

  return (
    <div className="flex min-h-screen bg-slate-50 relative font-sans text-slate-800">
      <Sidebar />

      <div className="flex-1 min-w-0 md:min-w-[auto] p-3 pb-24 md:p-6 h-screen overflow-y-auto">
        
        {/* COMPACT HEADER */}
        <div className="flex flex-col gap-3 md:gap-0 md:flex-row md:justify-between md:items-end mb-4 border-b border-slate-200 pb-3">
          <div>
            <h1 className="text-lg font-bold text-slate-800 leading-tight">Global Change Tracker</h1>
            <p className="text-[9px] text-slate-500 uppercase tracking-widest mt-0.5">Live Auto-Syncing Audit Trail & Interaction Logs</p>
          </div>
          
          <div className="flex items-center space-x-2 w-full md:w-auto">
             <div className="bg-white border border-slate-200 px-2 py-1.5 rounded shadow-sm flex items-center flex-1 md:flex-initial justify-center">
                <div className={`w-1.5 h-1.5 rounded-full mr-1.5 ${isLoading ? 'bg-amber-500 animate-pulse' : 'bg-emerald-500'}`}></div>
                <span className="text-[8px] font-bold text-slate-600 uppercase tracking-widest">{isLoading ? 'Syncing...' : 'Syslog Active'}</span>
             </div>
             
             {isSuperAdmin && (
               <button onClick={handleFlushAll} className="flex-1 md:flex-initial justify-center px-3 py-1.5 bg-red-50 text-red-600 border border-red-200 hover:bg-red-100 transition rounded text-[8px] font-bold uppercase tracking-wider shadow-sm flex items-center">
                 <span className="mr-1">🗑️</span> Flush Logs
               </button>
             )}
          </div>
        </div>

        <div className="bg-yellow-50 border border-yellow-200 p-3 rounded-lg mb-4 shadow-sm">
           <p className="text-[10px] text-yellow-800 font-medium"><strong>Automated Retention Policy:</strong> To maintain system speed, any audit log older than 2 years is permanently deleted. This action requires no manual intervention.</p>
        </div>

        {/* HIERARCHICAL LOGS TABLE */}
        <div className="bg-white rounded shadow-sm border border-slate-200 overflow-x-auto md:overflow-hidden">
          <div className="p-3 border-b border-slate-100 bg-slate-900 flex justify-between items-center text-white min-w-[720px] md:min-w-0">
             <div className="flex items-center space-x-3">
                <h3 className="font-bold text-[10px] uppercase tracking-wider">System Activity Stream</h3>
                
                {isSuperAdmin && selectedLogs.length > 0 && (
                  <button onClick={handleDeleteSelected} className="bg-red-500 hover:bg-red-600 text-white px-2 py-0.5 rounded text-[8px] font-bold uppercase tracking-wider transition">
                    Delete {selectedLogs.length} Selected
                  </button>
                )}
             </div>
             <div className="flex items-center space-x-2">
                <span className="text-[8px] font-mono text-emerald-400">SYNCING LIVE</span>
                <span className="text-[9px] font-mono bg-slate-800 px-1.5 py-0.5 rounded border border-slate-700">Entries: {totalLogCount}</span>
             </div>
          </div>

          <table className="w-full text-left border-collapse min-w-[720px] md:min-w-0">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[8px] uppercase tracking-widest text-slate-500">
                {isSuperAdmin && (
                  <th className="p-2 border-r border-slate-100 w-8 text-center">
                    <input type="checkbox" onChange={handleSelectAll} checked={selectedLogs.length === totalLogCount && totalLogCount > 0} className="w-3 h-3 rounded border-slate-300 cursor-pointer" />
                  </th>
                )}
                <th className="p-2 font-bold border-r border-slate-100">Timestamp / Reference</th>
                <th className="p-2 font-bold border-r border-slate-100">Initiated By</th>
                <th className="p-2 font-bold border-r border-slate-100">Detailed Action Log</th>
                <th className="p-2 font-bold text-center w-24">Status</th>
              </tr>
            </thead>
            <tbody className="text-[9px] divide-y divide-slate-100 font-mono">
              
              {isLoading ? (
                 <tr><td colSpan={isSuperAdmin ? 5 : 4} className="p-12 text-center text-slate-500 font-sans text-xs uppercase tracking-widest"><span className="animate-pulse">Loading Global Audit Trail...</span></td></tr>
              ) : Object.keys(groupedAuditLogs).length === 0 ? (
                 <tr><td colSpan={isSuperAdmin ? 5 : 4} className="p-8 text-center text-slate-500 font-sans text-xs">The audit trail is clean.</td></tr>
              ) : (
                 Object.keys(groupedAuditLogs).sort((a,b) => b - a).map(year => (
                    <Fragment key={year}>
                       {/* YEAR HEADER */}
                       <tr onClick={() => toggleYear(year)} className="cursor-pointer bg-slate-200 hover:bg-slate-300 transition-colors border-y border-slate-300 font-sans">
                          <td colSpan={isSuperAdmin ? 5 : 4} className="p-2.5 font-black text-slate-900 text-[11px] flex items-center">
                             <span className="mr-2 text-slate-500 text-[9px]">{expandedYears[year] ? '▼' : '▶'}</span> {year} 
                             <span className="ml-2 text-[8px] bg-slate-800 text-white px-1.5 py-0.5 rounded">{groupedAuditLogs[year].total} Actions</span>
                          </td>
                       </tr>

                       {expandedYears[year] && Object.keys(groupedAuditLogs[year].months).sort((a,b) => monthOrder[b] - monthOrder[a]).map(month => {
                          const monthKey = `${year}-${month}`;
                          const monthData = groupedAuditLogs[year].months[month];
                          
                          return (
                             <Fragment key={monthKey}>
                                {/* MONTH HEADER */}
                                <tr onClick={() => toggleMonth(monthKey)} className="cursor-pointer bg-slate-100 hover:bg-slate-200 transition-colors border-b border-slate-200 font-sans">
                                   <td colSpan={isSuperAdmin ? 5 : 4} className="p-2.5 pl-4 md:pl-6 font-bold text-indigo-900 text-[10px] flex items-center">
                                      <span className="mr-2 text-indigo-400 text-[8px]">{expandedMonths[monthKey] ? '▼' : '▶'}</span> {month} 
                                      <span className="ml-2 text-[8px] bg-indigo-200 text-indigo-800 px-1.5 py-0.5 rounded">{monthData.total} Actions</span>
                                   </td>
                                </tr>

                                {/* INDIVIDUAL LOGS */}
                                {expandedMonths[monthKey] && monthData.logs.map((log) => (
                                   <tr key={log.id} className={`transition-colors group ${selectedLogs.includes(log.id) ? 'bg-indigo-50/50' : 'hover:bg-slate-50 bg-white'}`}>
                                      {isSuperAdmin && (
                                        <td className="p-2 border-r border-slate-100 text-center">
                                          <input type="checkbox" checked={selectedLogs.includes(log.id)} onChange={() => handleSelectOne(log.id)} className="w-3 h-3 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 cursor-pointer" />
                                        </td>
                                      )}
                                      
                                      <td className="p-2 pl-3 md:pl-8 border-r border-slate-100">
                                        <div className="font-bold text-slate-800 mb-0.5 flex items-center"><span className="w-1 h-1 bg-slate-300 rounded-full mr-1.5"></span>{log.timestamp.split(',')[1] || log.timestamp}</div>
                                        <div className="text-[8px] text-slate-400 ml-2.5">REF: {log.id}</div>
                                      </td>
                                      
                                      <td className="p-2 border-r border-slate-100">
                                        <div className="font-bold text-slate-800">{log.user}</div>
                                        <div className="text-[7px] text-slate-500 uppercase tracking-widest mt-0.5">{log.role}</div>
                                      </td>
                                      <td className="p-2 border-r border-slate-100 flex items-center">
                                        <span className={`px-1.5 py-0.5 rounded text-[7px] font-bold uppercase tracking-widest border shadow-sm mr-2 shrink-0 ${getActionBadge(log.action)}`}>
                                          {log.action}
                                        </span>
                                        <span className="text-slate-700 truncate block font-sans text-[10px]">{log.details}</span>
                                      </td>
                                      <td className="p-2 text-center bg-slate-50/50">
                                        <span className="text-[8px] font-bold text-emerald-500 uppercase tracking-widest font-sans">✓ OK</span>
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
      <FloatingAI pageKey="change-tracker" aiContext={aiContext} />
    </div>
  );
}

export default ChangeTracker;