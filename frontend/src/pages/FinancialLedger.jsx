import { useState, useEffect, Fragment } from 'react';
import Sidebar from '../components/Sidebar';
import FloatingAI from '../components/FloatingAI';

function FinancialLedger() {
  const [activeTab, setActiveTab] = useState('analytics'); 
  const [showLogModal, setShowLogModal] = useState(false);
  const [showShareModal, setShowShareModal] = useState(false);
  const [showQRModal, setShowQRModal] = useState(false);
  
  const [linkCopied, setLinkCopied] = useState('');
  const givingUrl = `${window.location.origin}/give`;   
  const qrImageUrl = `https://quickchart.io/qr?text=${encodeURIComponent(givingUrl)}&size=500&margin=2`;
  
  const [perfStartDate, setPerfStartDate] = useState('');
  const [perfEndDate, setPerfEndDate] = useState('');
  const [perfCategory, setPerfCategory] = useState('All');

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedSearchMember, setSelectedSearchMember] = useState(null);
  const [allMembers, setAllMembers] = useState([]);
  
  const [userRole, setUserRole] = useState("Member");
  // --- 🔒 RBAC SECURITY ENGINE WITH AI FINANCE TOGGLE ---
  const [userPermissions, setUserPermissions] = useState({ canDelete: false, canShareQR: false, canAskAIFinance: false });
  
  useEffect(() => {
    const session = JSON.parse(localStorage.getItem('kht_active_session')) || { role: "Member" };
    setUserRole(session.role);
    const allPerms = JSON.parse(localStorage.getItem('kht_permissions_db_v5')) || {};
    
    const perms = allPerms[session.role] || { 
      canDelete: false, 
      canShareQR: false, 
      canAskAIFinance: session.role === "Super Admin (IT)" 
    };
    
    if (perms.canAskAIFinance === undefined) {
       perms.canAskAIFinance = session.role === "Super Admin (IT)";
    }
    setUserPermissions(perms);
  }, []);

  const currentDate = new Date();
  const currentYear = currentDate.getFullYear().toString();
  const currentMonth = currentDate.toLocaleString('default', { month: 'long' });
  const currentMonthKey = `${currentYear}-${currentMonth}`;

  const [expandedYears, setExpandedYears] = useState({ [currentYear]: true });
  const [expandedMonths, setExpandedMonths] = useState({ [currentMonthKey]: true });
  
  // --- 🔴 FASTAPI BACKEND INTEGRATION ---
  const [transactions, setTransactions] = useState([]);
  const [isLoading, setIsLoading] = useState(true);

  // --- 🛡️ THE FIX: JWT SECURED FETCH DATA ---
  const fetchData = async () => {
    const token = localStorage.getItem('kht_token');
    const headers = token ? { 'Authorization': `Bearer ${token}` } : {};

    try {
      // Fetch Finances
      const txnRes = await fetch('https://kht-backend.onrender.com/api/v1/finances', { headers });
      if (txnRes.ok) {
        const data = await txnRes.json();
        const formattedTxns = data.map(t => ({
           id: t.id,
           date: t.date,
           category: t.category,
           amount: t.amount,
           member: t.member_source,
           notes: t.notes,
           loggedBy: t.logged_by,
           status: t.status
        }));
        setTransactions(formattedTxns);
      }

      // Fetch Members for the Smart Search dropdown
      const memRes = await fetch('https://kht-backend.onrender.com/api/v1/members', { headers });
      if (memRes.ok) {
        const data = await memRes.json();
        setAllMembers(data.map(m => ({ ...m, firstName: m.first_name, lastName: m.last_name, displayId: `KHT-${String(m.id).substring(0,4)}` })));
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
      }).slice(0, 4)
    : [];

  const spanTransactions = transactions.filter(txn => {
     if (perfStartDate && new Date(txn.date) < new Date(perfStartDate)) return false;
     if (perfEndDate && new Date(txn.date) > new Date(perfEndDate)) return false;
     if (perfCategory !== 'All' && txn.category !== perfCategory) return false;
     return true;
  });

  spanTransactions.sort((a, b) => new Date(b.date) - new Date(a.date));

  // Only calculate verified funds for analytics
  const verifiedTxns = spanTransactions.filter(t => t.status !== "Pending Verification");

  const totalRevenue = verifiedTxns.reduce((sum, t) => sum + Number(t.amount), 0);
  const totalTithes = verifiedTxns.filter(t => t.category === 'Tithe').reduce((sum, t) => sum + Number(t.amount), 0);
  const totalSundayOfferings = verifiedTxns.filter(t => t.category === 'Sunday Offering').reduce((sum, t) => sum + Number(t.amount), 0);
  const totalMidWeek = verifiedTxns.filter(t => t.category === 'Mid-Week Offering').reduce((sum, t) => sum + Number(t.amount), 0);
  const totalProjectFund = verifiedTxns.filter(t => t.category === 'Project Fund').reduce((sum, t) => sum + Number(t.amount), 0);
  const totalWelfare = verifiedTxns.filter(t => t.category === 'Welfare').reduce((sum, t) => sum + Number(t.amount), 0);
  const totalGift = verifiedTxns.filter(t => t.category === 'Gift').reduce((sum, t) => sum + Number(t.amount), 0);
  const totalUnspecified = verifiedTxns.filter(t => t.category === 'Unspecified').reduce((sum, t) => sum + Number(t.amount), 0);
  const pendingCount = spanTransactions.filter(t => t.status === "Pending Verification").length;

  const groupedFinances = {};

  verifiedTxns.forEach(txn => {
    const d = new Date(txn.date);
    const year = d.getFullYear().toString();
    const month = d.toLocaleString('default', { month: 'long' }); 
    const dayStr = d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
    const amount = Number(txn.amount);

    if (!groupedFinances[year]) {
      groupedFinances[year] = { year, total: 0, tithes: 0, sundayOffering: 0, midWeek: 0, other: 0, months: {} };
    }
    if (!groupedFinances[year].months[month]) {
      groupedFinances[year].months[month] = { month, total: 0, tithes: 0, sundayOffering: 0, midWeek: 0, other: 0, days: {} };
    }
    if (!groupedFinances[year].months[month].days[dayStr]) {
      groupedFinances[year].months[month].days[dayStr] = { dayStr, dateObj: d.getTime(), total: 0, tithes: 0, sundayOffering: 0, midWeek: 0, other: 0 };
    }

    const targetYear = groupedFinances[year];
    const targetMonth = targetYear.months[month];
    const targetDay = targetMonth.days[dayStr];

    [targetYear, targetMonth, targetDay].forEach(target => {
      target.total += amount;
      if (txn.category === 'Tithe') target.tithes += amount;
      else if (txn.category === 'Sunday Offering') target.sundayOffering += amount;
      else if (txn.category === 'Mid-Week Offering') target.midWeek += amount;
      else target.other += amount;
    });
  });

  const monthOrder = { 'January':1, 'February':2, 'March':3, 'April':4, 'May':5, 'June':6, 'July':7, 'August':8, 'September':9, 'October':10, 'November':11, 'December':12 };

  const toggleYear = (year) => setExpandedYears(prev => ({ ...prev, [year]: !prev[year] }));
  const toggleMonth = (monthKey) => setExpandedMonths(prev => ({ ...prev, [monthKey]: !prev[monthKey] }));

  const formatCurrency = (amount) => {
    return new Intl.NumberFormat('en-GH', { style: 'currency', currency: 'GHS' }).format(amount);
  };

  // --- 🛡️ THE FIX: TRUE POSTGRES CLOUD DATABASE DELETION ENGINE ---
  const handleDelete = async (idToDelete) => {
    if (!userPermissions.canDelete) return alert("Access Denied.");
    
    if (window.confirm("CRITICAL WARNING: Are you sure you want to permanently delete this financial transaction? This action will completely erase the record from the secure ledger.")) {
      const token = localStorage.getItem('kht_token');
      try {
        const response = await fetch(`https://kht-backend.onrender.com/api/v1/finances/${idToDelete}`, {
          method: 'DELETE',
          headers: token ? { 'Authorization': `Bearer ${token}` } : {}
        });
        
        if (response.ok) {
          setTransactions(transactions.filter(txn => txn.id !== idToDelete));
        } else {
          const errorData = await response.json();
          alert(`Failed to delete: ${errorData.detail}`);
        }
      } catch (error) {
        alert("Server Offline: Could not reach the FastAPI database.");
      }
    }
  };

  // --- 🛡️ THE FIX: JWT SECURED TRANSACTION VERIFICATION ---
  const handleVerify = async (idToVerify) => {
    const token = localStorage.getItem('kht_token');
    try {
      const res = await fetch(`https://kht-backend.onrender.com/api/v1/finances/${idToVerify}/verify`, { 
        method: 'PUT',
        headers: token ? { 'Authorization': `Bearer ${token}` } : {}
      });
      if (res.ok) {
         fetchData();
      } else {
         alert("Error verifying transaction.");
      }
    } catch (e) {
      alert("Server Offline.");
    }
  };

  // --- 🛡️ THE FIX: JWT SECURED TRANSACTION LOGGING ---
  const handleLogTransaction = async (e) => {
    e.preventDefault();
    const form = new FormData(e.target);
    
    let finalMemberStr = "Anonymous Congregation";
    if (selectedSearchMember) {
       finalMemberStr = `${selectedSearchMember.firstName} ${selectedSearchMember.lastName} (${selectedSearchMember.displayId})`;
    } else {
       const typedInput = form.get("searchName");
       if (typedInput && typedInput.trim() !== "") {
          finalMemberStr = typedInput; 
       }
    }

    const payload = {
      id: `TXN-${Math.floor(Math.random() * 90000) + 10000}`,
      date: form.get("date"),
      category: form.get("category"),
      amount: Number(form.get("amount")),
      member_source: finalMemberStr,
      notes: form.get("notes") || "Manual Admin Entry",
      logged_by: userRole,
      status: "Verified"
    };
    
    const token = localStorage.getItem('kht_token');

    try {
      const res = await fetch('https://kht-backend.onrender.com/api/v1/finances', {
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
  };

  const handleCopyLink = (text, id) => { navigator.clipboard.writeText(text); setLinkCopied(id); setTimeout(() => setLinkCopied(''), 2000); };
  
  const downloadQRCode = async () => {
    try {
      const response = await fetch(qrImageUrl);
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `KHT_Give_QR.png`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } catch (err) { console.error("Error downloading QR Code", err); }
  };

  const exportToExcel = () => {
    const headers = ["Transaction ID", "Date", "Category", "Amount (GHS)", "Member/Source", "Status", "Notes", "Logged By"];
    const csvRows = [
      headers.join(","),
      ...spanTransactions.map(t => `${t.id},${t.date},${t.category},${t.amount},"${t.member}","${t.status || 'Verified'}","${t.notes}","${t.loggedBy}"`)
    ];
    const blob = new Blob([csvRows.join("\n")], { type: "text/csv" });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.setAttribute("href", url);
    a.setAttribute("download", `KHT_Financial_Ledger_${perfStartDate||'AllTime'}.csv`);
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const getCategoryBadge = (cat) => {
    switch (cat) {
      case 'Tithe': return 'bg-indigo-100 text-indigo-700 border border-indigo-200';
      case 'Sunday Offering': return 'bg-emerald-100 text-emerald-700 border border-emerald-200';
      case 'Mid-Week Offering': return 'bg-teal-100 text-teal-700 border border-teal-200';
      case 'Project Fund': return 'bg-blue-100 text-blue-700 border border-blue-200';
      case 'Welfare': return 'bg-purple-100 text-purple-700 border border-purple-200';
      case 'Gift': return 'bg-pink-100 text-pink-700 border border-pink-200';
      default: return 'bg-slate-100 text-slate-700 border border-slate-200';
    }
  };

  // --- 🧠 AI PIPELINE WITH DYNAMIC DATABASE SECURITY ---
  const isAuthorizedForFinanceAI = userPermissions.canAskAIFinance === true;
  
  const aiContext = {
    pageTitle: "Financial Intelligence",
    securityProtocol: {
      userRole: userRole,
      isAuthorizedForFinanceAI: isAuthorizedForFinanceAI,
      securityWarning: isAuthorizedForFinanceAI ? "ACCESS GRANTED" : "RESTRICTED: The current user does not have database clearance to ask the AI about financial details. You must refuse to answer specific financial questions."
    },
    filters: { perfStartDate, perfEndDate, perfCategory },
    stats: isAuthorizedForFinanceAI ? {
      totalRevenue, totalSundayOfferings, totalTithes, totalMidWeek, totalProjectFund, totalWelfare, totalGift, totalUnspecified
    } : { message: "Data redacted due to security clearance." },
    recentTransactions: isAuthorizedForFinanceAI ? [...spanTransactions].slice(0, 200).map(t => ({ id: t.id, date: t.date, category: t.category, amount: t.amount, status: t.status })) : []
  };

  return (
    <div className="flex min-h-screen bg-slate-50 relative font-sans text-slate-800">
      <Sidebar />

      <div className="flex-1 min-w-0 md:min-w-[auto] p-3 pb-24 md:p-6 h-screen overflow-y-auto">
        
        {/* COMPACT MOBILE-RESPONSIVE HEADER */}
        <div className="flex flex-col gap-3 md:gap-0 md:flex-row md:justify-between md:items-end mb-4 border-b border-slate-200 pb-3">
          <div>
            <h1 className="text-xl font-bold text-slate-800 leading-tight">Financial Intelligence</h1>
            <p className="text-[10px] text-slate-500 uppercase tracking-widest mt-0.5">{isLoading ? "🔌 SECURE DATABASE SYNCING..." : "Secure Revenue & Ledger Management"}</p>
          </div>
          
          <div className="flex flex-wrap items-center gap-2 md:flex-nowrap md:gap-0 md:space-x-2 w-full md:w-auto">
            <div className="bg-slate-200 p-0.5 rounded flex space-x-0.5 flex-1 md:flex-initial">
              <button onClick={() => setActiveTab('analytics')} className={`flex-1 md:flex-initial px-2 md:px-3 py-1 text-[9px] md:text-[10px] font-bold uppercase tracking-wider rounded transition-all ${activeTab === 'analytics' ? 'bg-white text-emerald-700 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}>📊 Analytics</button>
              <button onClick={() => setActiveTab('ledger')} className={`flex-1 md:flex-initial px-2 md:px-3 py-1 text-[9px] md:text-[10px] font-bold uppercase tracking-wider rounded transition-all ${activeTab === 'ledger' ? 'bg-white text-emerald-700 shadow-sm relative' : 'text-slate-500 hover:text-slate-700'}`}>
                📝 Ledger
                {pendingCount > 0 && <span className="absolute -top-1 -right-1 bg-red-500 text-white text-[7px] px-1 rounded-full">{pendingCount}</span>}
              </button>
            </div>
            
            <>
              <button onClick={() => setShowShareModal(true)} className="px-2 md:px-3 py-1.5 bg-white border border-slate-300 text-slate-700 rounded hover:bg-slate-50 transition-colors text-[9px] md:text-[10px] font-bold uppercase tracking-wider shadow-sm flex items-center">
                <span className="mr-1">🔗</span> Link
              </button>
              <button onClick={() => setShowQRModal(true)} className="px-2 md:px-3 py-1.5 bg-white border border-slate-300 text-slate-700 rounded hover:bg-slate-50 transition-colors text-[9px] md:text-[10px] font-bold uppercase tracking-wider shadow-sm flex items-center">
                <span className="mr-1">📱</span> QR
              </button>
            </>

            <button onClick={() => setShowLogModal(true)} className="px-3 md:px-4 py-1.5 bg-slate-900 text-white rounded hover:bg-slate-800 transition-colors text-[9px] md:text-[10px] font-bold uppercase tracking-wider shadow-sm flex items-center">
              <span className="mr-1">💰</span> Log Revenue
            </button>
          </div>
        </div>

        {/* --- GLOBAL CROSS-FILTER BLOCK --- */}
        <div className="flex justify-between items-center mb-4">
           <div className="flex items-center space-x-3 bg-white p-2 rounded shadow-sm border border-slate-200 inline-flex flex-wrap gap-y-2 w-full md:w-auto">
              <div className="flex items-center space-x-2 flex-1 md:flex-initial">
                 <span className="text-[9px] font-bold text-slate-500 uppercase tracking-widest hidden md:inline">From:</span>
                 <input type="date" value={perfStartDate} onChange={(e) => setPerfStartDate(e.target.value)} className="w-full md:w-auto px-2 py-1 border border-slate-300 text-slate-700 rounded outline-none focus:border-emerald-500 text-[10px] bg-slate-50 cursor-pointer" />
              </div>
              <div className="flex items-center space-x-2 flex-1 md:flex-initial">
                 <span className="text-[9px] font-bold text-slate-500 uppercase tracking-widest hidden md:inline">To:</span>
                 <input type="date" value={perfEndDate} onChange={(e) => setPerfEndDate(e.target.value)} className="w-full md:w-auto px-2 py-1 border border-slate-300 text-slate-700 rounded outline-none focus:border-emerald-500 text-[10px] bg-slate-50 cursor-pointer" />
              </div>
              <div className="flex items-center space-x-2 md:border-l md:border-slate-200 md:pl-3 w-full md:w-auto">
                 <span className="text-[9px] font-bold text-slate-500 uppercase tracking-widest hidden md:inline">Type:</span>
                 <select value={perfCategory} onChange={(e) => setPerfCategory(e.target.value)} className="w-full md:w-auto px-2 py-1 border border-slate-300 text-slate-700 rounded outline-none focus:border-emerald-500 text-[10px] bg-slate-50 cursor-pointer font-bold">
                    <option value="All">All Categories</option>
                    <option value="Sunday Offering">Sunday Offering</option>
                    <option value="Mid-Week Offering">Mid-Week Offering</option>
                    <option value="Tithe">Tithes</option>
                    <option value="Project Fund">Project Fund</option>
                    <option value="Welfare">Welfare</option>
                    <option value="Gift">Gift</option>
                    <option value="Unspecified">Unspecified</option>
                 </select>
              </div>
              {(perfStartDate || perfEndDate || perfCategory !== 'All') && (
                 <button onClick={() => {setPerfStartDate(''); setPerfEndDate(''); setPerfCategory('All');}} className="w-full md:w-auto px-2 py-1 bg-red-50 text-red-600 font-bold text-[9px] uppercase tracking-wider rounded hover:bg-red-100 transition shadow-sm md:ml-2">Clear</button>
              )}
           </div>
        </div>

        {/* --- FULL 8-CARD METRIC GRID --- */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-5">
          <div className="bg-gradient-to-br from-slate-800 to-slate-900 text-white p-3 rounded shadow-sm border border-slate-700 flex flex-col justify-center relative overflow-hidden col-span-2 md:col-span-1">
            {(perfStartDate || perfEndDate || perfCategory !== 'All') && <div className="absolute inset-0 bg-white opacity-10 animate-pulse"></div>}
            <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest mb-1 relative z-10">Verified Revenue ({(perfStartDate || perfEndDate || perfCategory !== 'All') ? 'Filtered' : 'All Time'})</p>
            <h3 className="text-lg font-bold relative z-10">{formatCurrency(totalRevenue)}</h3>
          </div>
          <div className="bg-white p-3 rounded shadow-sm border border-slate-200 border-b-4 border-b-emerald-500 flex flex-col justify-center">
            <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest mb-1">Sunday Offerings</p>
            <h3 className="text-lg font-bold text-slate-800">{formatCurrency(totalSundayOfferings)}</h3>
          </div>
          <div className="bg-white p-3 rounded shadow-sm border border-slate-200 border-b-4 border-b-indigo-500 flex flex-col justify-center">
            <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest mb-1">Tithes Collected</p>
            <h3 className="text-lg font-bold text-slate-800">{formatCurrency(totalTithes)}</h3>
          </div>
          <div className="bg-white p-3 rounded shadow-sm border border-slate-200 border-b-4 border-b-teal-500 flex flex-col justify-center">
            <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest mb-1">Mid-Week Offering</p>
            <h3 className="text-lg font-bold text-slate-800">{formatCurrency(totalMidWeek)}</h3>
          </div>
          <div className="bg-white p-3 rounded shadow-sm border border-slate-200 border-b-4 border-b-blue-500 flex flex-col justify-center">
            <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest mb-1">Project Fund</p>
            <h3 className="text-lg font-bold text-slate-800">{formatCurrency(totalProjectFund)}</h3>
          </div>
          <div className="bg-white p-3 rounded shadow-sm border border-slate-200 border-b-4 border-b-purple-500 flex flex-col justify-center">
            <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest mb-1">Welfare</p>
            <h3 className="text-lg font-bold text-slate-800">{formatCurrency(totalWelfare)}</h3>
          </div>
          <div className="bg-white p-3 rounded shadow-sm border border-slate-200 border-b-4 border-b-pink-500 flex flex-col justify-center">
            <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest mb-1">Gifts</p>
            <h3 className="text-lg font-bold text-slate-800">{formatCurrency(totalGift)}</h3>
          </div>
          <div className="bg-white p-3 rounded shadow-sm border border-slate-200 border-b-4 border-b-slate-400 flex flex-col justify-center">
            <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest mb-1">Unspecified</p>
            <h3 className="text-lg font-bold text-slate-800">{formatCurrency(totalUnspecified)}</h3>
          </div>
        </div>

        {activeTab === 'analytics' && (
          <div className="animate-fade-in">
            <div className="mb-3 flex justify-between items-end">
              <div>
                <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider">Hierarchical Revenue Breakdown</h3>
                <p className="text-[9px] text-slate-500 mt-0.5">Click rows to expand to exact transaction dates.</p>
              </div>
            </div>
            
            <div className="bg-white rounded shadow-sm border border-slate-200 overflow-x-auto md:overflow-hidden">
              <table className="w-full text-left border-collapse min-w-[760px] md:min-w-0">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-[9px] uppercase tracking-widest text-slate-500">
                    <th className="p-3 font-bold w-1/4">Timeline Hierarchy</th>
                    <th className="p-3 font-bold text-right">Sunday Offerings</th>
                    <th className="p-3 font-bold text-right">Tithes</th>
                    <th className="p-3 font-bold text-right">Mid-Week</th>
                    <th className="p-3 font-bold text-right">Other Funds</th>
                    <th className="p-3 font-bold text-right border-l border-slate-200 bg-slate-50/50">Total Revenue</th>
                  </tr>
                </thead>
                <tbody className="text-[11px] divide-y divide-slate-100">
                  {isLoading ? (
                    <tr><td colSpan="6" className="p-12 text-center text-slate-500 text-xs font-bold uppercase tracking-widest"><span className="animate-pulse">Loading Live Ledger Data...</span></td></tr>
                  ) : Object.keys(groupedFinances).length === 0 ? (
                    <tr><td colSpan="6" className="p-6 text-center text-slate-500 text-xs">No verified financial history available for the selected filters.</td></tr>
                  ) : (
                    Object.keys(groupedFinances).sort((a, b) => b - a).map(year => (
                      <Fragment key={year}>
                        
                        <tr onClick={() => toggleYear(year)} className="cursor-pointer bg-slate-100 hover:bg-slate-200 transition-colors border-y border-slate-300">
                          <td className="p-3 font-black text-slate-900 text-xs flex items-center">
                            <span className="mr-2 text-slate-400 text-[10px]">{expandedYears[year] ? '▼' : '▶'}</span> {year}
                          </td>
                          <td className="p-3 text-right font-bold text-emerald-700">{groupedFinances[year].sundayOffering > 0 ? formatCurrency(groupedFinances[year].sundayOffering) : '-'}</td>
                          <td className="p-3 text-right font-bold text-indigo-700">{groupedFinances[year].tithes > 0 ? formatCurrency(groupedFinances[year].tithes) : '-'}</td>
                          <td className="p-3 text-right font-bold text-teal-700">{groupedFinances[year].midWeek > 0 ? formatCurrency(groupedFinances[year].midWeek) : '-'}</td>
                          <td className="p-3 text-right font-bold text-slate-600">{groupedFinances[year].other > 0 ? formatCurrency(groupedFinances[year].other) : '-'}</td>
                          <td className="p-3 text-right font-black text-slate-900 border-l border-slate-300 bg-slate-200/50">{formatCurrency(groupedFinances[year].total)}</td>
                        </tr>

                        {expandedYears[year] && Object.keys(groupedFinances[year].months).sort((a, b) => monthOrder[b] - monthOrder[a]).map(month => {
                          const monthKey = `${year}-${month}`;
                          const monthData = groupedFinances[year].months[month];
                          
                          return (
                            <Fragment key={monthKey}>
                              <tr onClick={() => toggleMonth(monthKey)} className="cursor-pointer bg-slate-50 hover:bg-indigo-50 transition-colors border-b border-slate-200">
                                <td className="p-2.5 pl-6 font-bold text-indigo-900 text-[11px] flex items-center">
                                  <span className="mr-2 text-indigo-400 text-[9px]">{expandedMonths[monthKey] ? '▼' : '▶'}</span> {month}
                                </td>
                                <td className="p-2.5 text-right font-medium text-emerald-600">{monthData.sundayOffering > 0 ? formatCurrency(monthData.sundayOffering) : '-'}</td>
                                <td className="p-2.5 text-right font-medium text-indigo-600">{monthData.tithes > 0 ? formatCurrency(monthData.tithes) : '-'}</td>
                                <td className="p-2.5 text-right font-medium text-teal-600">{monthData.midWeek > 0 ? formatCurrency(monthData.midWeek) : '-'}</td>
                                <td className="p-2.5 text-right font-medium text-slate-500">{monthData.other > 0 ? formatCurrency(monthData.other) : '-'}</td>
                                <td className="p-2.5 text-right font-bold text-slate-800 border-l border-slate-200 bg-slate-100/50">{formatCurrency(monthData.total)}</td>
                              </tr>

                              {/* THE EXACT DATE ROWS */}
                              {expandedMonths[monthKey] && Object.values(monthData.days).sort((a, b) => b.dateObj - a.dateObj).map(dayData => {
                                return (
                                  <tr key={`${monthKey}-${dayData.dayStr}`} className="bg-white hover:bg-slate-50 transition-colors border-b border-slate-100">
                                    <td className="p-2 pl-12 text-[10px] font-bold text-slate-600 flex items-center">
                                      <span className="h-1 w-1 rounded-full bg-slate-300 mr-2"></span> {dayData.dayStr}
                                    </td>
                                    <td className="p-2 text-right text-[10px] text-emerald-600/80">{dayData.sundayOffering > 0 ? formatCurrency(dayData.sundayOffering) : '-'}</td>
                                    <td className="p-2 text-right text-[10px] text-indigo-600/80">{dayData.tithes > 0 ? formatCurrency(dayData.tithes) : '-'}</td>
                                    <td className="p-2 text-right text-[10px] text-teal-600/80">{dayData.midWeek > 0 ? formatCurrency(dayData.midWeek) : '-'}</td>
                                    <td className="p-2 text-right text-[10px] text-slate-400">{dayData.other > 0 ? formatCurrency(dayData.other) : '-'}</td>
                                    <td className="p-2 text-right text-[10px] font-semibold text-slate-600 border-l border-slate-100">{formatCurrency(dayData.total)}</td>
                                  </tr>
                                );
                              })}
                            </Fragment>
                          );
                        })}
                      </Fragment>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {activeTab === 'ledger' && (
          <div className="animate-fade-in">
            <div className="flex justify-end items-center mb-3">
              <button onClick={exportToExcel} className="px-3 py-1 bg-white border border-slate-300 text-slate-700 rounded hover:bg-slate-50 transition-colors text-[10px] font-bold uppercase tracking-wider shadow-sm flex items-center">
                <span className="mr-1">📥</span> Export Filtered
              </button>
            </div>

            <div className="bg-white rounded shadow-sm border border-slate-200 overflow-x-auto md:overflow-hidden">
              <table className="w-full text-left border-collapse min-w-[760px] md:min-w-0">
                <thead>
                  <tr className="bg-slate-900 text-white text-[9px] uppercase tracking-widest">
                    <th className="p-2.5 font-bold border-r border-slate-700">Transaction Info</th>
                    <th className="p-2.5 font-bold text-center border-r border-slate-700">Category</th>
                    <th className="p-2.5 font-bold border-r border-slate-700">Member / Source</th>
                    <th className="p-2.5 font-bold text-right border-r border-slate-700">Amount</th>
                    <th className="p-2.5 font-bold text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="text-[11px] divide-y divide-slate-100">
                  {isLoading ? (
                    <tr><td colSpan="5" className="p-12 text-center text-slate-500 text-xs font-bold uppercase tracking-widest"><span className="animate-pulse">Loading Live Database Logs...</span></td></tr>
                  ) : spanTransactions.map((txn) => (
                    <tr key={txn.id} className={`transition-colors group ${txn.status === 'Pending Verification' ? 'bg-orange-50 hover:bg-orange-100' : 'hover:bg-slate-50'}`}>
                      <td className="p-2.5 border-r border-slate-100">
                        <div className="font-bold text-slate-800 flex items-center">
                          {txn.id} 
                          {txn.status === 'Pending Verification' && <span className="ml-2 bg-orange-500 text-white px-1.5 py-0.5 rounded text-[7px] uppercase tracking-widest animate-pulse">Pending</span>}
                        </div>
                        <div className="text-[9px] text-slate-500 font-mono mt-0.5">{txn.date} • {txn.notes}</div>
                      </td>
                      <td className="p-2.5 text-center border-r border-slate-100">
                        <span className={`px-2 py-0.5 rounded text-[8px] font-bold uppercase tracking-widest shadow-sm ${getCategoryBadge(txn.category)}`}>
                          {txn.category}
                        </span>
                      </td>
                      <td className="p-2.5 border-r border-slate-100">
                        <div className="font-bold text-slate-700">{txn.member}</div>
                        <div className="text-[8px] text-slate-400 uppercase tracking-wider mt-0.5">Logged By: {txn.loggedBy}</div>
                      </td>
                      <td className="p-2.5 text-right border-r border-slate-100 bg-white/50">
                        <span className="text-xs font-bold text-slate-800">{formatCurrency(txn.amount)}</span>
                      </td>
                      <td className="p-2.5 text-right flex items-center justify-end space-x-2">
                        {txn.status === 'Pending Verification' && userPermissions.canDelete && (
                           <button onClick={() => handleVerify(txn.id)} className="px-2 py-1 bg-emerald-600 text-white rounded text-[8px] font-bold uppercase tracking-widest hover:bg-emerald-700 shadow-sm">Verify</button>
                        )}
                        {userPermissions.canDelete && (
                          <button onClick={() => handleDelete(txn.id)} className="text-red-400 hover:text-red-600 font-bold text-[9px] uppercase tracking-wider transition-colors opacity-0 group-hover:opacity-100">
                            Delete
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                  {!isLoading && spanTransactions.length === 0 && (
                    <tr><td colSpan="5" className="p-6 text-center text-slate-500 text-xs">No financial records found for the selected dates/category.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

      </div>

      <FloatingAI pageKey="financial-ledger" aiContext={aiContext} />

      {/* --- SHARE GIVING PORTAL MODAL --- */}
      {showShareModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-sm overflow-hidden border border-slate-200 animate-slide-in-right">
            <div className="bg-slate-900 p-4 flex justify-between items-center text-white">
              <h3 className="font-bold text-xs uppercase tracking-wider flex items-center">
                <span className="mr-2">🔗</span> Share Giving Portal
              </h3>
              <button onClick={() => setShowShareModal(false)} className="text-slate-400 hover:text-white text-lg">✕</button>
            </div>
            <div className="p-5">
              <p className="text-[11px] text-slate-600 mb-4 leading-relaxed">Send this secure link to anyone. They can select a category (Tithes, Offerings, Gifts) and send funds directly to the church accounts.</p>
              <div className="flex items-center bg-slate-50 border border-slate-300 rounded p-1 mb-5">
                <input type="text" readOnly value={givingUrl} className="bg-transparent flex-1 text-[10px] text-slate-600 outline-none px-2 font-mono" />
                <button onClick={() => handleCopyLink(givingUrl, 'giveLink')} className={`${linkCopied === 'giveLink' ? 'bg-emerald-500' : 'bg-slate-800'} text-white px-2 py-1.5 rounded text-[9px] font-bold hover:bg-slate-700 transition uppercase tracking-wider shadow-sm`}>
                  {linkCopied === 'giveLink' ? '✓ Copied' : 'Copy'}
                </button>
              </div>
              <button onClick={() => window.open(`https://wa.me/?text=${encodeURIComponent(`Support Kingdom Hill Temple securely online! Submit your tithes, offerings, or gifts here: ${givingUrl}`)}`, '_blank')} className="w-full bg-emerald-500 hover:bg-emerald-600 text-white py-2 rounded text-[10px] font-bold uppercase tracking-widest transition flex justify-center items-center shadow-sm">
                <span className="mr-2">💬</span> FORWARD VIA WHATSAPP
              </button>
            </div>
          </div>
        </div>
      )}

      {/* --- 🛡️ PREMIUM REDESIGN: PROJECTABLE QR GIVING KIOSK MODAL --- */}
      {showQRModal && (
        <div className="fixed inset-0 bg-slate-900/90 backdrop-blur-md z-[80] flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-4xl overflow-hidden border border-slate-200 flex flex-col md:flex-row max-h-[90vh] animate-scale-in relative">
            
            {/* Close Button overlay for full-screen mode */}
            <button onClick={() => setShowQRModal(false)} className="absolute top-4 right-4 z-10 bg-slate-900/50 hover:bg-slate-900 text-white h-8 w-8 rounded-full flex items-center justify-center transition-colors">✕</button>

            {/* Left Side: Logo & QR Code */}
            <div className="md:w-1/2 bg-slate-50 p-8 flex flex-col items-center justify-center border-b md:border-b-0 md:border-r border-slate-200">
               <img src="/pcikhtobuasi.png" alt="Perez Chapel Logo" className="h-20 w-20 object-contain mb-4" />
               <h2 className="text-2xl font-black text-slate-800 tracking-tight text-center">Perez Chapel International</h2>
               <p className="text-[11px] font-bold text-slate-500 uppercase tracking-widest mt-1 mb-8 text-center">Kingdom Hill Temple</p>
               
               <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm relative group w-64 h-64">
                 <img src={qrImageUrl} alt="Giving QR Code" className="w-full h-full" crossOrigin="anonymous" />
                 <div className="absolute inset-0 bg-black/60 rounded-xl opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center backdrop-blur-sm">
                   <button onClick={downloadQRCode} className="bg-indigo-600 hover:bg-indigo-500 text-white px-5 py-2.5 rounded-lg font-bold text-xs uppercase tracking-wider flex items-center shadow-lg transform transition hover:scale-105">
                     <span className="mr-2">📥</span> Download Print File
                   </button>
                 </div>
               </div>
               
               <p className="text-xs text-slate-500 font-medium mt-6 text-center max-w-xs leading-relaxed">
                 Scan this code with your phone camera to securely verify your identity and give online.
               </p>
            </div>
            
            {/* Right Side: Account Details Projection */}
            <div className="md:w-1/2 p-8 md:p-12 flex flex-col justify-center bg-white">
               <h3 className="text-[10px] font-black text-emerald-600 uppercase tracking-widest mb-2 border-b border-emerald-100 pb-2 inline-block">Direct Transfer Details</h3>
               <p className="text-sm text-slate-600 mb-8 font-medium">You can also transfer your gifts directly to our secure official accounts below.</p>
               
               <div className="space-y-6">
                 {/* Bank Detail Box */}
                 <div className="bg-slate-50 border border-slate-200 rounded-xl p-5 shadow-sm hover:shadow-md transition-shadow">
                    <div className="flex items-center mb-3">
                       <span className="h-8 w-8 rounded bg-blue-100 text-blue-700 flex items-center justify-center text-lg mr-3">🏦</span>
                       <h4 className="font-black text-slate-800 text-lg">GCB Bank - Obuasi</h4>
                    </div>
                    <div className="ml-11">
                       <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">Account Number</p>
                       <p className="text-xl font-mono font-black text-slate-900 mb-3 tracking-wider">6011010050949</p>
                       <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">Account Name</p>
                       <p className="text-sm font-bold text-slate-700">Perez Chapel International - Kingdom Hill Temple</p>
                    </div>
                 </div>

                 {/* MoMo Detail Box */}
                 <div className="bg-yellow-50/50 border border-yellow-200/60 rounded-xl p-5 shadow-sm hover:shadow-md transition-shadow relative overflow-hidden">
                    <div className="absolute top-0 right-0 w-24 h-24 bg-yellow-400 rounded-full blur-3xl opacity-20 pointer-events-none"></div>
                    <div className="flex items-center mb-3 relative z-10">
                       <span className="h-8 w-8 rounded bg-yellow-400 text-slate-900 flex items-center justify-center text-lg mr-3 font-black">M</span>
                       <h4 className="font-black text-slate-800 text-lg">MTN Mobile Money</h4>
                    </div>
                    <div className="ml-11 relative z-10">
                       <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">MoMo Number</p>
                       <p className="text-xl font-mono font-black text-slate-900 mb-3 tracking-wider">0595819404</p>
                       <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">Registered Name</p>
                       <p className="text-sm font-bold text-slate-700">PEREZ CHAPEL INTERNATIONAL KINGDOM HILL TEMPLE</p>
                    </div>
                 </div>
               </div>

            </div>
          </div>
        </div>
      )}

      {/* --- SECURE LOG REVENUE MODAL (MANUAL ADMIN ENTRY) --- */}
      {showLogModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-md overflow-hidden border border-slate-200 animate-slide-in-right">
            <div className="bg-slate-900 p-4 flex justify-between items-center text-white">
              <div>
                <h3 className="font-bold text-xs uppercase tracking-wider">Log Revenue</h3>
                <p className="text-[9px] text-slate-400 uppercase tracking-widest mt-0.5">Secure Financial Entry System</p>
              </div>
              <button onClick={() => setShowLogModal(false)} className="text-slate-400 hover:text-white text-lg">✕</button>
            </div>
            
            <form onSubmit={handleLogTransaction} className="p-5 overflow-y-auto max-h-[75vh]">
              <div className="mb-4">
                <label className="block text-[9px] font-bold text-slate-500 uppercase tracking-widest mb-1.5">Amount (GHS)</label>
                <div className="relative shadow-sm">
                  <span className="absolute left-3 top-2.5 text-slate-400 font-bold text-sm">GH₵</span>
                  <input required name="amount" type="number" step="0.01" min="0" placeholder="0.00" className="w-full border border-slate-300 rounded p-2 pl-10 text-base font-bold text-slate-800 focus:border-emerald-500 focus:outline-none transition-colors" />
                </div>
              </div>
              
              <div className="grid grid-cols-2 gap-3 mb-4">
                <div>
                  <label className="block text-[9px] font-bold text-slate-500 uppercase tracking-wider mb-1">Category</label>
                  <select name="category" className="w-full border border-slate-300 rounded p-1.5 text-[11px] font-medium text-slate-700 focus:border-emerald-500 focus:outline-none bg-white">
                    <option>Sunday Offering</option>
                    <option>Mid-Week Offering</option>
                    <option>Tithe</option>
                    <option>Project Fund</option>
                    <option>Welfare</option>
                    <option>Gift</option>
                    <option>Unspecified</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[9px] font-bold text-slate-500 uppercase tracking-wider mb-1">Date Received</label>
                  <input required name="date" type="date" defaultValue={new Date().toISOString().split('T')[0]} className="w-full border border-slate-300 rounded p-1.5 text-[11px] font-medium text-slate-700 focus:border-emerald-500 focus:outline-none" />
                </div>
              </div>

              {/* SMART SEARCH IMPLEMENTATION FOR TITHES */}
              <div className="mb-4 relative">
                <label className="block text-[9px] font-bold text-slate-500 uppercase tracking-wider mb-1">Member / Source (Important for Tithes)</label>
                {selectedSearchMember ? (
                  <div className="flex items-center justify-between border border-emerald-300 bg-emerald-50 rounded p-1.5 shadow-sm">
                    <div>
                       <div className="text-[11px] font-bold text-emerald-800">✅ {selectedSearchMember.firstName} {selectedSearchMember.lastName}</div>
                       <div className="text-[9px] text-emerald-600 font-mono mt-0.5">{selectedSearchMember.displayId}</div>
                    </div>
                    <button type="button" onClick={() => {setSelectedSearchMember(null); setSearchQuery('');}} className="text-emerald-500 hover:text-emerald-700 text-[9px] font-bold uppercase bg-emerald-100 px-2 py-1 rounded">Change</button>
                  </div>
                ) : (
                  <div>
                    <input name="searchName" type="text" placeholder="Type member phone, name, or leave blank for congregation" value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} className="w-full border border-slate-300 rounded p-1.5 text-[11px] text-slate-700 focus:border-emerald-500 focus:outline-none" autoComplete="off" />
                    {searchResults.length > 0 && (
                      <div className="absolute z-10 w-full mt-1 bg-white border border-emerald-200 rounded shadow-xl overflow-hidden">
                        {searchResults.map(member => (
                          <div key={member.id} onClick={() => setSelectedSearchMember(member)} className="p-2.5 hover:bg-emerald-50 cursor-pointer border-b border-slate-100 last:border-0 flex justify-between items-center">
                            <div>
                               <div className="text-[11px] font-bold text-slate-800">{member.firstName} {member.lastName}</div>
                               <div className="text-[9px] text-slate-500 mt-0.5">{member.phone}</div>
                            </div>
                            <div className="text-[9px] font-mono text-emerald-600 bg-emerald-50 px-2 py-1 rounded border border-emerald-100">{member.displayId}</div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
                <p className="text-[8px] text-slate-400 mt-1 uppercase tracking-wider">Tithes must be linked to a verified profile for year-end statements.</p>
              </div>

              <div className="mb-5">
                <label className="block text-[9px] font-bold text-slate-500 uppercase tracking-wider mb-1">Description / Notes</label>
                <input name="notes" type="text" placeholder="E.g. Women's Fellowship Contribution" className="w-full border border-slate-300 rounded p-1.5 text-[11px] text-slate-700 focus:border-emerald-500 focus:outline-none placeholder-slate-300" />
              </div>
              <div className="flex justify-end space-x-3">
                <button type="button" onClick={() => setShowLogModal(false)} className="px-4 py-2 bg-white border border-slate-300 text-slate-700 rounded font-bold text-[10px] uppercase tracking-widest hover:bg-slate-50 transition shadow-sm">Cancel</button>
                <button type="submit" className="px-4 py-2 bg-slate-900 text-white rounded font-bold text-[10px] uppercase tracking-widest hover:bg-slate-800 transition shadow-sm">
                  Securely Save
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
}

export default FinancialLedger;