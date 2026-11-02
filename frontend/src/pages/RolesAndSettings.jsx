import { useState, useEffect } from 'react';
import Sidebar from '../components/Sidebar';
import FloatingAI from '../components/FloatingAI';
import { DEFAULT_MODULES } from '../components/Sidebar'; 

const DEFAULT_PERMISSIONS = {
  "Super Admin (IT)": { canDelete: true, canShareQR: true, canAskAIFinance: true, canViewPrayerRequests: true },
  "Head Pastor": { canDelete: false, canShareQR: true, canAskAIFinance: true, canViewPrayerRequests: true },
  "Elder": { canDelete: false, canShareQR: true, canAskAIFinance: false, canViewPrayerRequests: false },
  "Deacons": { canDelete: false, canShareQR: true, canAskAIFinance: false, canViewPrayerRequests: false },
  "Deaconess": { canDelete: false, canShareQR: true, canAskAIFinance: false, canViewPrayerRequests: false },
  "Staff": { canDelete: false, canShareQR: true, canAskAIFinance: false, canViewPrayerRequests: false },
  "Worker": { canDelete: false, canShareQR: true, canAskAIFinance: false, canViewPrayerRequests: false },
  "Media": { canDelete: false, canShareQR: true, canAskAIFinance: false, canViewPrayerRequests: false },
  "Usher": { canDelete: false, canShareQR: true, canAskAIFinance: false, canViewPrayerRequests: false },
  "Instrumentalist": { canDelete: false, canShareQR: false, canAskAIFinance: false, canViewPrayerRequests: false },
  "KHT Choir": { canDelete: false, canShareQR: false, canAskAIFinance: false, canViewPrayerRequests: false },
  "Prayer Warrior": { canDelete: false, canShareQR: true, canAskAIFinance: false, canViewPrayerRequests: false },
  "Member": { canDelete: false, canShareQR: false, canAskAIFinance: false, canViewPrayerRequests: false },
  "Youths": { canDelete: false, canShareQR: false, canAskAIFinance: false, canViewPrayerRequests: false },
  "Women Fellowship": { canDelete: false, canShareQR: false, canAskAIFinance: false, canViewPrayerRequests: false },
  "Men Fellowship": { canDelete: false, canShareQR: false, canAskAIFinance: false, canViewPrayerRequests: false },
  "New Soul": { canDelete: false, canShareQR: false, canAskAIFinance: false, canViewPrayerRequests: false },
  "First-Time Visitor": { canDelete: false, canShareQR: false, canAskAIFinance: false, canViewPrayerRequests: false }
};

const ROLES_LIST = Object.keys(DEFAULT_PERMISSIONS);

// 💸 Money-out rights. Saved permissions from before this update have no expense keys, so fill them in:
// Super Admin always has both; any other role keeps access only if it already held the Delete right.
// "Log Expenses" always implies "View Expenses".
const withExpenseDefaults = (perms) => {
  const out = JSON.parse(JSON.stringify(perms || {}));
  Object.keys(out).forEach(role => {
    const isSuper = role === "Super Admin (IT)";
    if (out[role].canManageExpenses === undefined) out[role].canManageExpenses = isSuper || out[role].canDelete === true;
    if (out[role].canViewExpenses === undefined) out[role].canViewExpenses = isSuper || out[role].canManageExpenses === true;
  });
  return out;
};

function RolesAndSettings() {
  const [currentUser, setCurrentUser] = useState(() => {
    const savedSession = localStorage.getItem('kht_active_session');
    if (savedSession) return JSON.parse(savedSession);
    return { name: "Listowel Owusu", role: "Super Admin (IT)", phone: "+233204112272" };
  });

  const dynamicColumns = [...new Set(DEFAULT_MODULES.map(m => m.permKey))];

  // --- 🔴 FASTAPI BACKEND INTEGRATION ---
  const [permissions, setPermissions] = useState(() => {
    let masterPerms = JSON.parse(JSON.stringify(DEFAULT_PERMISSIONS));
    ROLES_LIST.forEach(role => {
      masterPerms[role].canViewExpenses = role === "Super Admin (IT)";
      masterPerms[role].canManageExpenses = role === "Super Admin (IT)";
      DEFAULT_MODULES.forEach(mod => {
        masterPerms[role][mod.permKey] = !["Member", "Youths", "Women Fellowship", "Men Fellowship", "New Soul", "First-Time Visitor"].includes(role);
      });
      if (!["Super Admin (IT)", "Head Pastor", "Staff"].includes(role)) {
        masterPerms[role].viewFinance = false;
      }
      if (role !== "Super Admin (IT)") {
        masterPerms[role].manageRoles = false; 
        masterPerms[role].viewTracker = false;
      }
    });
    return masterPerms;
  });

  const [accounts, setAccounts] = useState([]);
  const [isLoading, setIsLoading] = useState(true);

  // 🛡️ THE FIX: Inject JWT Auth headers into Fetch
  const fetchData = async () => {
    const token = localStorage.getItem('kht_token');
    const headers = token ? { 'Authorization': `Bearer ${token}` } : {};

    try {
      const [accRes, permRes] = await Promise.all([
        fetch('https://kht-backend.onrender.com/api/v1/accounts', { headers }),
        fetch('https://kht-backend.onrender.com/api/v1/permissions', { headers })
      ]);

      if (accRes.ok) {
        const accData = await accRes.json();
        let formattedAccs = accData;
        setAccounts(formattedAccs);
      }

      if (permRes.ok) {
        const permData = await permRes.json();
        if (permData.permissions_json) {
           setPermissions(withExpenseDefaults(JSON.parse(permData.permissions_json)));
           localStorage.setItem('kht_permissions_db_v5', permData.permissions_json);
        }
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

  const [showAccountModal, setShowAccountModal] = useState(false);
  const [editingAccount, setEditingAccount] = useState(null);
  const [showLinkModal, setShowLinkModal] = useState(false);
  const [linkCopied, setLinkCopied] = useState('');

  const accountCreationLink = `${window.location.origin}/secure-invite/setup`;

  // Force Save Permissions to Cloud whenever they change
  useEffect(() => {
    if (isLoading) return; 
    
    const securePermissionsToSave = JSON.parse(JSON.stringify(permissions));
    securePermissionsToSave["Super Admin (IT)"] = { canDelete: true, canShareQR: true, canAskAIFinance: true, canViewPrayerRequests: true, canViewExpenses: true, canManageExpenses: true };
    dynamicColumns.forEach(col => securePermissionsToSave["Super Admin (IT)"][col] = true);

    const syncPermissions = async () => {
       const token = localStorage.getItem('kht_token');
       try {
          await fetch('https://kht-backend.onrender.com/api/v1/permissions', {
             method: 'POST', 
             headers: { 
               'Content-Type': 'application/json',
               'Authorization': `Bearer ${token}` // 🛡️ JWT Hook
             }, 
             body: JSON.stringify({ permissions_json: JSON.stringify(securePermissionsToSave) })
          });
       } catch (err) { console.error("Failed to sync permissions to cloud"); }
    };

    syncPermissions();
    localStorage.setItem('kht_permissions_db_v5', JSON.stringify(securePermissionsToSave));
    localStorage.setItem('kht_active_session', JSON.stringify(currentUser));
    
    window.dispatchEvent(new Event('kht_auth_changed'));
  }, [permissions, currentUser, dynamicColumns, isLoading]);

  const handleTogglePermission = (role, feature) => {
    if ((feature === 'canDelete' || feature === 'canAskAIFinance' || feature === 'canViewPrayerRequests' || feature === 'canViewExpenses' || feature === 'canManageExpenses') && currentUser.role !== "Super Admin (IT)") {
      alert(`Access Denied: Only the IT Administrator can grant or revoke this advanced security right.`);
      return;
    }
    // 💸 Ticking "Log Expenses" also ticks "View Expenses"; unticking "View Expenses" also unticks "Log Expenses"
    if (feature === 'canViewExpenses' || feature === 'canManageExpenses') {
      setPermissions(prev => {
        const current = prev[role] || {};
        const next = !current[feature];
        const updated = { ...current, [feature]: next };
        if (feature === 'canManageExpenses' && next) updated.canViewExpenses = true;
        if (feature === 'canViewExpenses' && !next) updated.canManageExpenses = false;
        return { ...prev, [role]: updated };
      });
      return;
    }
    setPermissions(prev => ({ ...prev, [role]: { ...prev[role], [feature]: !prev[role][feature] } }));
  };

  const simulateLogin = (e) => {
    const selectedRole = e.target.value;
    let name = "System User";
    let phone = "";
    if (selectedRole === "Super Admin (IT)") { name = "Listowel Owusu"; phone = "+233204112272"; }
    else if (selectedRole === "Head Pastor") { name = "Head Pastor"; phone = "+233240000000"; }
    else if (selectedRole === "Member") { name = "Emmanuel Mensah"; phone = "+233241234567"; }
    setCurrentUser({ name, role: selectedRole, phone });
  };

  // --- 🛡️ JWT SECURED EDIT & CREATE ENGINE ---
  const handleSaveAccount = async (e) => {
    e.preventDefault();
    const form = new FormData(e.target);
    const newAcc = {
      name: form.get("name"),
      phone: form.get("phone"),
      role: form.get("role"),
      password: form.get("password"),
      status: form.get("status") || "Active"
    };

    const token = localStorage.getItem('kht_token');

    if (editingAccount) {
      try {
        const response = await fetch(`https://kht-backend.onrender.com/api/v1/accounts/${editingAccount.id}`, {
           method: 'PUT', 
           headers: { 
             'Content-Type': 'application/json',
             'Authorization': `Bearer ${token}` 
           }, 
           body: JSON.stringify(newAcc)
        });
        if (response.ok) {
           fetchData();
        } else {
           const err = await response.json();
           alert(`Failed to update account: ${err.detail}`);
        }
      } catch (err) { alert("Server Offline"); }
    } else {
      try {
        const response = await fetch('https://kht-backend.onrender.com/api/v1/accounts', {
           method: 'POST', 
           headers: { 
             'Content-Type': 'application/json',
             'Authorization': `Bearer ${token}`
           }, 
           body: JSON.stringify(newAcc)
        });
        if (response.ok) {
           fetchData();
        } else {
           const err = await response.json();
           alert(`Failed to save account: ${err.detail}`);
        }
      } catch (err) { alert("Server Offline"); }
    }
    setShowAccountModal(false);
  };

  const toggleAccountStatus = async (id, currentStatus) => {
    if (id === 1) return alert("Security Protocol: You cannot disable the primary Super Admin account.");
    
    const newStatus = currentStatus === 'Active' ? 'Disabled' : 'Active';
    const token = localStorage.getItem('kht_token');
    
    try {
      await fetch(`https://kht-backend.onrender.com/api/v1/accounts/${id}/status?status=${newStatus}`, { 
        method: 'PUT',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      fetchData();
    } catch (err) {
      alert("Server Offline.");
    }
  };

  // --- 🛡️ JWT SECURED DELETE ENGINE ---
  const deleteAccount = async (id, name) => {
    if (window.confirm(`SECURITY WARNING: Are you sure you want to permanently delete the account for ${name}? This action will wipe their login credentials from the database and cannot be undone.`)) {
      const token = localStorage.getItem('kht_token');
      try {
        const response = await fetch(`https://kht-backend.onrender.com/api/v1/accounts/${id}`, { 
          method: 'DELETE',
          headers: { 'Authorization': `Bearer ${token}` }
        });
        if (response.ok) {
           fetchData();
        } else {
           const err = await response.json();
           alert(`Failed to delete: ${err.detail}`);
        }
      } catch (err) {
        alert("Server Offline.");
      }
    }
  };

  const handleCopy = (text) => {
    navigator.clipboard.writeText(text);
    setLinkCopied(true);
    setTimeout(() => setLinkCopied(false), 2000);
  };

  const isITAdmin = currentUser.role === "Super Admin (IT)";

  const chunkArray = (arr, size) => {
    return Array.from({ length: Math.ceil(arr.length / size) }, (v, i) =>
      arr.slice(i * size, i * size + size)
    );
  };
  const tableChunks = chunkArray(dynamicColumns, 14);

  return (
    <div className="flex min-h-screen bg-slate-50 relative font-sans text-slate-800">
      <Sidebar />

      <div className="flex-1 min-w-0 md:min-w-[auto] h-screen overflow-y-auto">
        
        {/* COMPRESSED TOP HEADER - RESPONSIVE STACKING */}
        <div className="sticky top-0 z-40 bg-slate-50/90 backdrop-blur-md px-3 md:px-6 py-4 border-b border-slate-200 flex flex-col gap-3 md:gap-0 md:flex-row md:justify-between items-start md:items-center shadow-sm">
          <div>
            <div className="flex items-center mb-0.5">
              <span className="w-1.5 h-1.5 bg-red-600 mr-2 animate-pulse rounded-full"></span>
              <p className="text-[8px] font-bold text-slate-500 uppercase tracking-widest">{isLoading ? "SYNCING DATABASES..." : "Security & Authorization Matrix"}</p>
            </div>
            <h1 className="text-lg font-black text-slate-900 tracking-tight">System Roles & Settings</h1>
          </div>
          
          <div className="bg-white p-2 rounded border border-slate-200 shadow-sm flex items-center space-x-2 w-full md:w-auto">
             <p className="text-[8px] font-bold text-slate-400 uppercase tracking-widest whitespace-nowrap">Simulate Login:</p>
             <select value={currentUser.role} onChange={simulateLogin} className="w-full md:w-auto bg-slate-50 border border-slate-200 text-[10px] font-bold text-indigo-700 py-1 px-2 rounded outline-none focus:border-indigo-500 cursor-pointer">
               {ROLES_LIST.map(role => (<option key={role} value={role}>{role}</option>))}
             </select>
          </div>
        </div>

        {/* TIGHTER MAIN CONTAINER */}
        <div className="p-3 md:p-6 max-w-[1400px] mx-auto space-y-6 pb-24">

          {/* COMPACT ACTIVE USER PROFILE */}
          <div className={`rounded-lg p-3 border shadow-sm flex items-center justify-between ${isITAdmin ? 'bg-slate-900 border-slate-800 text-white' : 'bg-white border-slate-200 text-slate-800'}`}>
            <div className="flex items-center space-x-3">
              <div className={`h-8 w-8 rounded-full flex items-center justify-center text-sm font-bold border shrink-0 ${isITAdmin ? 'bg-slate-800 border-indigo-500 text-indigo-400' : 'bg-slate-100 border-slate-300 text-slate-500'}`}>
                {isITAdmin ? '🛡️' : '👤'}
              </div>
              <div>
                <h2 className="text-sm font-bold leading-tight">{currentUser.name}</h2>
                <p className={`text-[9px] uppercase tracking-widest mt-0.5 ${isITAdmin ? 'text-slate-400' : 'text-slate-500'}`}>{currentUser.role}</p>
              </div>
            </div>
          </div>

          {!permissions[currentUser.role]?.manageRoles && !isITAdmin ? (
            <div className="bg-red-50 border border-red-200 rounded-lg p-6 text-center shadow-sm">
               <div className="text-3xl mb-2 opacity-50">🛑</div>
               <h2 className="text-sm font-black text-red-800 tracking-tight mb-1">Access Restricted</h2>
               <p className="text-xs text-red-600/80">You do not have the required clearance to view or modify System Roles.</p>
            </div>
          ) : (
            <div className="space-y-6">
              
              {/* --- SMART PERMISSIONS MATRIX --- */}
              {tableChunks.map((chunk, index) => {
                const isLastTable = index === tableChunks.length - 1;
                return (
                  <div key={index} className="bg-white rounded shadow-sm border border-slate-200 overflow-hidden mb-6">
                    
                    {index === 0 && (
                      <div className="p-4 border-b border-slate-100 bg-slate-50 flex justify-between items-center">
                        <div>
                          <h2 className="text-slate-900 font-bold text-xs uppercase tracking-wider mb-0.5">Sidebar Permissions Map</h2>
                          <p className="text-slate-500 text-[9px] uppercase tracking-widest">Individual toggles for every system module.</p>
                        </div>
                      </div>
                    )}

                    {/* HORIZONTAL SWIPE TABLE */}
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse min-w-[760px] md:min-w-0">
                        <thead>
                          <tr className="bg-slate-900 text-white text-[8px] uppercase tracking-widest">
                            <th className="p-2 font-bold border-r border-slate-700 min-w-[120px]">System Role</th>
                            
                            {chunk.map(col => (
                              <th key={col} className={`p-2 font-bold text-center border-r border-slate-700 ${col === 'viewFinance' ? 'bg-emerald-900/50 text-emerald-400' : col === 'manageRoles' ? 'text-orange-400' : 'text-indigo-300'}`}>
                                {col.replace('view', '')}
                              </th>
                            ))}

                            {isLastTable && (
                              <>
                                {/* 🛡️ THE FIX: New Toggle Column for View Prayers */}
                                <th className="p-2 font-bold text-center border-r border-slate-700 text-purple-300">View Prayers</th>
                                
                                <th className="p-2 font-bold text-center border-r border-slate-700 text-indigo-300">Share QR</th>
                                <th className="p-2 font-bold text-center border-r border-slate-700 text-emerald-300">AI Finance</th>

                                {/* 💸 Money-out rights */}
                                <th className="p-2 font-bold text-center border-r border-slate-700 text-rose-300">View Expenses</th>
                                <th className="p-2 font-bold text-center border-r border-slate-700 text-rose-300">Log Expenses</th>
                                <th className="p-2 font-bold text-center bg-red-900/50 text-red-400">Delete</th>
                              </>
                            )}
                          </tr>
                        </thead>
                        <tbody className="text-[10px] divide-y divide-slate-100">
                          {ROLES_LIST.map(role => (
                            <tr key={role} className={`hover:bg-slate-50 transition-colors ${role === "Super Admin (IT)" ? 'bg-indigo-50/30' : ''}`}>
                              <td className="p-2 border-r border-slate-100 font-bold text-slate-800 whitespace-nowrap">{role}</td>
                              
                              {chunk.map((feature) => (
                                <td key={feature} className={`p-2 text-center border-r border-slate-100 ${feature === 'viewFinance' ? 'bg-emerald-50/30' : ''}`}>
                                  <button onClick={() => handleTogglePermission(role, feature)} className={`w-4 h-4 rounded border flex items-center justify-center mx-auto transition-colors text-[8px] ${permissions[role]?.[feature] ? (feature === 'manageRoles' ? 'bg-orange-500 border-orange-500 text-white' : feature === 'viewFinance' ? 'bg-emerald-500 border-emerald-500 text-white' : 'bg-indigo-600 border-indigo-600 text-white') : 'bg-slate-100 border-slate-300 text-transparent hover:bg-slate-200'}`}>✓</button>
                                </td>
                              ))}

                              {isLastTable && (
                                <>
                                  {/* 🛡️ THE FIX: New Toggle Button for View Prayers */}
                                  <td className="p-2 text-center border-r border-slate-100 bg-purple-50/30">
                                    <button onClick={() => handleTogglePermission(role, 'canViewPrayerRequests')} className={`w-4 h-4 rounded border flex items-center justify-center mx-auto transition-colors text-[8px] ${permissions[role]?.canViewPrayerRequests ? 'bg-purple-500 border-purple-500 text-white' : 'bg-slate-100 border-slate-300 text-transparent hover:bg-slate-200'}`}>✓</button>
                                  </td>
                                  
                                  <td className="p-2 text-center border-r border-slate-100">
                                    <button onClick={() => handleTogglePermission(role, 'canShareQR')} className={`w-4 h-4 rounded border flex items-center justify-center mx-auto transition-colors text-[8px] ${permissions[role]?.canShareQR ? 'bg-indigo-600 border-indigo-600 text-white' : 'bg-slate-100 border-slate-300 text-transparent hover:bg-slate-200'}`}>✓</button>
                                  </td>
                                  
                                  <td className="p-2 text-center border-r border-slate-100 bg-emerald-50/30">
                                    <button onClick={() => handleTogglePermission(role, 'canAskAIFinance')} className={`w-4 h-4 rounded border flex items-center justify-center mx-auto transition-colors text-[8px] ${permissions[role]?.canAskAIFinance ? 'bg-emerald-500 border-emerald-500 text-white' : 'bg-slate-100 border-slate-300 text-transparent hover:bg-slate-200'}`}>✓</button>
                                  </td>

                                  {/* 💸 Money-out toggles */}
                                  <td className="p-2 text-center border-r border-slate-100 bg-rose-50/30">
                                    <button onClick={() => handleTogglePermission(role, 'canViewExpenses')} className={`w-4 h-4 rounded border flex items-center justify-center mx-auto transition-colors text-[8px] ${permissions[role]?.canViewExpenses ? 'bg-rose-500 border-rose-500 text-white' : 'bg-slate-100 border-slate-300 text-transparent hover:bg-slate-200'}`}>✓</button>
                                  </td>

                                  <td className="p-2 text-center border-r border-slate-100 bg-rose-50/30">
                                    <button onClick={() => handleTogglePermission(role, 'canManageExpenses')} className={`w-4 h-4 rounded border flex items-center justify-center mx-auto transition-colors text-[8px] ${permissions[role]?.canManageExpenses ? 'bg-rose-500 border-rose-500 text-white' : 'bg-slate-100 border-slate-300 text-transparent hover:bg-slate-200'}`}>✓</button>
                                  </td>

                                  <td className="p-2 text-center border-r border-slate-100 bg-red-50/30">
                                    <button onClick={() => handleTogglePermission(role, 'canDelete')} className={`w-4 h-4 rounded border flex items-center justify-center mx-auto transition-colors text-[8px] ${permissions[role]?.canDelete ? 'bg-red-500 border-red-500 text-white' : 'bg-slate-100 border-slate-300 text-transparent hover:bg-slate-200'}`}>✓</button>
                                  </td>
                                </>
                              )}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                );
              })}

              {/* --- COMPACT SUPER ADMIN TOOLS --- */}
              {isITAdmin && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  
                  {/* LEFT: ACCOUNTS MANAGER */}
                  <div className="bg-white rounded shadow-sm border border-slate-200 overflow-hidden flex flex-col h-[400px]">
                    <div className="p-4 border-b border-slate-100 bg-slate-900 text-white flex justify-between items-center shrink-0">
                      <div>
                        <h2 className="font-bold text-xs uppercase tracking-wider">Accounts Manager</h2>
                      </div>
                      <button onClick={() => {setEditingAccount(null); setShowAccountModal(true);}} className="px-2 py-1 bg-indigo-600 hover:bg-indigo-500 transition text-[9px] font-bold uppercase tracking-wider rounded shadow-sm">➕ New User</button>
                    </div>

                    <div className="p-4 flex-1 overflow-y-auto space-y-2">
                      {accounts.map(acc => (
                        <div key={acc.id} className={`p-2.5 border rounded flex items-center justify-between transition-colors ${acc.status === 'Disabled' ? 'bg-slate-50 opacity-60 border-slate-200' : 'bg-white border-slate-200 shadow-sm hover:border-indigo-200'}`}>
                          <div>
                            <div className="font-bold text-slate-800 text-xs flex items-center">{acc.id === 1 && <span className="mr-1 text-indigo-500 text-[10px]">🛡️</span>}{acc.name}</div>
                            <div className="text-[9px] text-slate-500 font-mono mt-0.5">{acc.phone} • {acc.role}</div>
                            <div className="text-[9px] text-indigo-600 font-mono mt-0.5 font-bold">PW: {acc.password}</div>
                          </div>
                          {acc.id !== 1 && (
                            <div className="flex flex-col items-end space-y-1">
                              <button onClick={() => toggleAccountStatus(acc.id, acc.status)} className={`px-2 py-0.5 text-[8px] font-bold uppercase tracking-widest rounded transition-colors ${acc.status === 'Active' ? 'bg-red-50 text-red-600 hover:bg-red-100' : 'bg-emerald-50 text-emerald-600 hover:bg-emerald-100'}`}>{acc.status === 'Active' ? 'Disable' : 'Enable'}</button>
                              
                              <div className="flex space-x-2">
                                 <button onClick={() => {setEditingAccount(acc); setShowAccountModal(true);}} className="text-indigo-600 hover:text-indigo-800 text-[8px] font-bold uppercase tracking-widest transition-colors">Edit</button>
                                 <button onClick={() => deleteAccount(acc.id, acc.name)} className="text-red-400 hover:text-red-600 text-[8px] font-bold uppercase tracking-widest transition-colors">Delete</button>
                              </div>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                    
                    <div className="p-3 border-t border-slate-100 bg-slate-50 text-center shrink-0">
                      <button onClick={() => setShowLinkModal(true)} className="text-[9px] font-bold uppercase tracking-widest text-indigo-600 hover:text-indigo-800 transition-colors">🔗 Distribute Setup Link</button>
                    </div>
                  </div>

                  {/* RIGHT: SYSTEM SECURITY CENTER (Fills the empty space) */}
                  <div className="bg-gradient-to-br from-slate-900 to-indigo-950 rounded shadow-lg border border-indigo-900/50 overflow-hidden flex flex-col h-[400px]">
                     <div className="p-4 border-b border-white/10 flex justify-between items-center shrink-0">
                        <h2 className="font-bold text-xs uppercase tracking-wider text-white flex items-center">
                           <span className="w-1.5 h-1.5 bg-emerald-400 rounded-full mr-2 shadow-[0_0_8px_rgba(52,211,153,0.8)]"></span>
                           System Security Center
                        </h2>
                     </div>
                     
                     <div className="p-5 flex-1 flex flex-col justify-center space-y-6">
                        
                        <div className="bg-white/5 border border-white/10 p-4 rounded-lg">
                           <div className="flex items-center mb-2">
                              <span className="text-lg mr-2 opacity-80">🔑</span>
                              <h3 className="text-[10px] font-bold text-indigo-300 uppercase tracking-widest">Master Recovery Protocol</h3>
                           </div>
                           <p className="text-[10px] text-slate-300 leading-relaxed">
                              In the event of a forgotten password, rapidly clicking the Church Logo 5 times on the login screen automatically generates a secure, 12-character temporary override password. This password is safely printed to the Python terminal and will function alongside your original credentials.
                           </p>
                        </div>

                        <div className="grid grid-cols-2 gap-3">
                           <div className="bg-white/5 border border-white/10 p-3 rounded-lg text-center">
                              <span className="block text-xl mb-1">🤖</span>
                              <p className="text-[8px] font-bold text-slate-400 uppercase tracking-widest">AI Engine</p>
                              <p className="text-[10px] font-mono text-emerald-400 mt-1">ONLINE</p>
                           </div>
                           <div className="bg-white/5 border border-white/10 p-3 rounded-lg text-center">
                              <span className="block text-xl mb-1">🗄️</span>
                              <p className="text-[8px] font-bold text-slate-400 uppercase tracking-widest">PostgreSQL Base</p>
                              <p className="text-[10px] font-mono text-emerald-400 mt-1">CONNECTED</p>
                           </div>
                        </div>

                     </div>
                     <div className="p-3 border-t border-white/10 bg-black/20 text-center shrink-0">
                        <p className="text-[8px] font-bold uppercase tracking-widest text-slate-500">Delords Workspace IT Operations</p>
                     </div>
                  </div>

                </div>
              )}
            </div>
          )}
        </div>
      </div>

      <FloatingAI />

      {/* --- CREATE ACCOUNT MODAL --- */}
      {showAccountModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded shadow-2xl w-full max-w-sm overflow-hidden border border-slate-200 animate-slide-in-right">
            <div className="bg-slate-900 p-4 flex justify-between items-center text-white">
              <div><h3 className="font-bold text-xs uppercase tracking-wider">{editingAccount ? "Edit Login" : "Create New Login"}</h3></div>
              <button onClick={() => setShowAccountModal(false)} className="text-slate-400 hover:text-white text-lg transition-colors">✕</button>
            </div>
            <form onSubmit={handleSaveAccount} className="p-5 space-y-3">
              <div><label className="block text-[9px] font-bold text-slate-500 uppercase mb-1">Full Name</label><input required name="name" type="text" defaultValue={editingAccount?.name} className="w-full border border-slate-300 rounded p-1.5 text-xs text-slate-700 outline-none focus:border-indigo-500" /></div>
              <div><label className="block text-[9px] font-bold text-slate-500 uppercase mb-1">Phone Number (Login ID)</label><input required name="phone" type="tel" defaultValue={editingAccount?.phone} className="w-full border border-slate-300 rounded p-1.5 text-xs text-slate-700 outline-none focus:border-indigo-500" /></div>
              <div>
                <label className="block text-[9px] font-bold text-slate-500 uppercase mb-1">Assign Role</label>
                <select name="role" defaultValue={editingAccount?.role || "Member"} className="w-full border border-slate-300 rounded p-1.5 text-xs text-slate-700 bg-white outline-none focus:border-indigo-500 cursor-pointer">
                  {ROLES_LIST.map(role => (<option key={role} value={role}>{role}</option>))}
                </select>
              </div>
              <div>
                <label className="block text-[9px] font-bold text-slate-500 uppercase mb-1">Set Password</label>
                <input required name="password" type="text" defaultValue={editingAccount?.password} className="w-full border border-slate-300 rounded p-1.5 text-xs text-slate-700 font-mono outline-none focus:border-indigo-500" />
                {editingAccount && <p className="text-[7px] text-slate-400 mt-1">If you type a new password, it will be securely encrypted.</p>}
              </div>
              {editingAccount && (
                <div>
                  <label className="block text-[9px] font-bold text-slate-500 uppercase mb-1">Account Status</label>
                  <select name="status" defaultValue={editingAccount.status} className="w-full border border-slate-300 rounded p-1.5 text-xs text-slate-700 bg-white outline-none focus:border-indigo-500 cursor-pointer">
                    <option value="Active">Active</option>
                    <option value="Disabled">Disabled</option>
                  </select>
                </div>
              )}
              <button type="submit" className="w-full bg-indigo-600 hover:bg-indigo-500 transition-colors text-white py-2.5 rounded font-bold text-xs uppercase tracking-widest shadow-md mt-2">Save Credentials</button>
            </form>
          </div>
        </div>
      )}

      {/* --- GENERATE SETUP LINK MODAL --- */}
      {showLinkModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded shadow-2xl w-full max-w-sm overflow-hidden border border-slate-200 animate-scale-in">
             <div className="bg-slate-50 p-4 border-b border-slate-100 flex justify-between items-center">
              <h3 className="font-bold text-slate-800 text-xs flex items-center"><span className="mr-2">🔗</span> Distribute Secure Setup Link</h3>
              <button onClick={() => setShowLinkModal(false)} className="text-slate-400 hover:text-slate-600 transition-colors text-lg">✕</button>
            </div>
            <div className="p-4">
              <p className="text-[10px] text-slate-600 mb-3 leading-relaxed">Send this private link to staff members so they can set up their login. Their account will appear in the table for you to assign a role.</p>
              <div className="flex items-center bg-slate-50 border border-slate-300 rounded p-1 mb-4 shadow-inner">
                <input type="text" readOnly value={accountCreationLink} className="bg-transparent flex-1 text-[10px] text-slate-600 outline-none px-2 font-medium" />
                <button onClick={() => handleCopy(accountCreationLink)} className={`${linkCopied ? 'bg-emerald-500' : 'bg-slate-800'} text-white px-3 py-1.5 rounded text-[9px] font-bold hover:bg-slate-700 transition-colors uppercase tracking-wider shadow-sm`}>
                  {linkCopied ? '✓ Copied' : 'Copy'}
                </button>
              </div>
              <button onClick={() => window.open(`https://wa.me/?text=${encodeURIComponent(`Secure System Access: Please use this link to set up your login credentials: ${accountCreationLink}`)}`, '_blank')} className="w-full bg-emerald-500 hover:bg-emerald-600 text-white py-2.5 rounded text-[10px] font-bold uppercase tracking-wider shadow-sm transition-colors">
                Send via WhatsApp
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default RolesAndSettings;