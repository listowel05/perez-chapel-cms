import { useState, useEffect, Fragment } from 'react';
import Sidebar from '../components/Sidebar';
import FloatingAI from '../components/FloatingAI';

// --- 💸 MONEY-OUT CONSTANTS & HELPERS ---
const EXPENSE_CATEGORIES = [
  'Logistics & Transport',
  'Utilities (Power, Water, Internet)',
  'Salaries & Allowances',
  'Honorarium & Appreciation',
  'Welfare & Benevolence',
  'Equipment & Supplies',
  'Building & Maintenance',
  'Media & Technology',
  'Outreach & Missions',
  'Events & Programs',
  'Hospitality & Catering',
  'Admin & Office',
  'Project Expense',
  'Other'
];

const PAYMENT_SOURCES = ['GCB Bank - Obuasi', 'MTN Mobile Money', 'Cash on Hand', 'Other'];

const BAR_COLORS = ['bg-rose-500', 'bg-orange-500', 'bg-amber-500', 'bg-lime-500', 'bg-teal-500', 'bg-sky-500', 'bg-indigo-500', 'bg-fuchsia-500'];

const TONE_CLASSES = {
  slate: 'bg-slate-50 border-slate-200 text-slate-700',
  indigo: 'bg-indigo-50 border-indigo-200 text-indigo-800',
  emerald: 'bg-emerald-50 border-emerald-200 text-emerald-800',
  amber: 'bg-amber-50 border-amber-200 text-amber-800',
  red: 'bg-red-50 border-red-200 text-red-800'
};

const getExpenseBadge = (cat) => {
  switch (cat) {
    case 'Logistics & Transport': return 'bg-orange-100 text-orange-700 border border-orange-200';
    case 'Utilities (Power, Water, Internet)': return 'bg-sky-100 text-sky-700 border border-sky-200';
    case 'Salaries & Allowances': return 'bg-indigo-100 text-indigo-700 border border-indigo-200';
    case 'Honorarium & Appreciation': return 'bg-purple-100 text-purple-700 border border-purple-200';
    case 'Welfare & Benevolence': return 'bg-pink-100 text-pink-700 border border-pink-200';
    case 'Equipment & Supplies': return 'bg-amber-100 text-amber-700 border border-amber-200';
    case 'Building & Maintenance': return 'bg-stone-100 text-stone-700 border border-stone-200';
    case 'Media & Technology': return 'bg-blue-100 text-blue-700 border border-blue-200';
    case 'Outreach & Missions': return 'bg-emerald-100 text-emerald-700 border border-emerald-200';
    case 'Events & Programs': return 'bg-teal-100 text-teal-700 border border-teal-200';
    case 'Hospitality & Catering': return 'bg-rose-100 text-rose-700 border border-rose-200';
    default: return 'bg-slate-100 text-slate-700 border border-slate-200';
  }
};

const parseExpenseItems = (raw) => {
  try {
    const arr = JSON.parse(raw);
    return Array.isArray(arr) ? arr : [];
  } catch (e) {
    return [];
  }
};

// "2026-11-02" -> "2026-10" (year-zeroBasedMonth), same key shape used for the 6-month cash-flow chart
const monthKeyOf = (dateStr) => {
  const m = /^(\d{4})-(\d{2})/.exec(String(dateStr || ''));
  if (m) return `${m[1]}-${Number(m[2]) - 1}`;
  const d = new Date(dateStr);
  return isNaN(d) ? '' : `${d.getFullYear()}-${d.getMonth()}`;
};

const csvCell = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

function FinancialLedger() {
  const [activeTab, setActiveTab] = useState('analytics'); 
  const [showLogModal, setShowLogModal] = useState(false);
  const [showShareModal, setShowShareModal] = useState(false);
  const [showQRModal, setShowQRModal] = useState(false);

  // --- 💸 MONEY-OUT STATE ---
  const [showExpenseModal, setShowExpenseModal] = useState(false);
  const [expenses, setExpenses] = useState([]);
  const [isLoadingExpenses, setIsLoadingExpenses] = useState(true);
  const [isSavingExpense, setIsSavingExpense] = useState(false);
  const [expCategory, setExpCategory] = useState('All');
  const [expandedExpense, setExpandedExpense] = useState(null);
  const [expAmount, setExpAmount] = useState('');
  const [expItems, setExpItems] = useState([]);
  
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
  const [userPermissions, setUserPermissions] = useState({ canDelete: false, canShareQR: false, canAskAIFinance: false, canManageExpenses: false, canViewExpenses: false });
  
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

    // 💸 Money-out permissions: Super Admin always; other roles follow their saved flags,
    // falling back to the existing "canDelete" right until Roles & Settings gets dedicated toggles.
    const isSuperAdmin = session.role === "Super Admin (IT)";
    if (perms.canManageExpenses === undefined) {
       perms.canManageExpenses = isSuperAdmin || perms.canDelete === true;
    }
    if (perms.canViewExpenses === undefined) {
       perms.canViewExpenses = isSuperAdmin || perms.canManageExpenses === true;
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

  // --- 💸 JWT SECURED EXPENSE FETCH ---
  const fetchExpenses = async () => {
    const token = localStorage.getItem('kht_token');
    try {
      const res = await fetch('https://kht-backend.onrender.com/api/v1/expenses', {
        headers: token ? { 'Authorization': `Bearer ${token}` } : {}
      });
      if (res.ok) {
        const data = await res.json();
        setExpenses(data.map(x => ({
          id: x.id,
          date: x.date,
          category: x.category,
          amount: Number(x.amount) || 0,
          purpose: x.purpose,
          paidTo: x.paid_to,
          requestedBy: x.requested_by,
          authorizedBy: x.authorized_by,
          paymentMethod: x.payment_method || 'Cash on Hand',
          receiptRef: x.receipt_ref,
          description: x.description,
          items: parseExpenseItems(x.items_json),
          loggedBy: x.logged_by,
          status: x.status
        })));
      }
    } catch (error) {
      console.error("Expense Sync Failed", error);
    } finally {
      setIsLoadingExpenses(false);
    }
  };

  useEffect(() => {
    if (userPermissions.canViewExpenses) fetchExpenses();
  }, [userPermissions.canViewExpenses]);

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

  // --- 💸 MONEY-OUT ENGINE: EXPENSES, BALANCE & INSIGHTS ---
  const inDateRange = (dateStr) => {
    if (perfStartDate && new Date(dateStr) < new Date(perfStartDate)) return false;
    if (perfEndDate && new Date(dateStr) > new Date(perfEndDate)) return false;
    return true;
  };
  const sumAmounts = (list) => list.reduce((s, x) => s + Number(x.amount || 0), 0);
  const isDateFiltered = Boolean(perfStartDate || perfEndDate);

  // All-time position (never affected by filters) = what is actually left in hand
  const verifiedIncomeAllTime = sumAmounts(transactions.filter(t => t.status !== "Pending Verification"));
  const pendingIncomeList = transactions.filter(t => t.status === "Pending Verification");
  const pendingIncomeAmount = sumAmounts(pendingIncomeList);
  const expensesAllTime = sumAmounts(expenses);
  const balanceInHand = verifiedIncomeAllTime - expensesAllTime;

  // Period position (date range filter only)
  const periodIncome = sumAmounts(transactions.filter(t => t.status !== "Pending Verification" && inDateRange(t.date)));
  const dashExpenses = expenses.filter(e => inDateRange(e.date));
  const periodExpenseTotal = sumAmounts(dashExpenses);
  const periodNet = periodIncome - periodExpenseTotal;
  const spendRatio = periodIncome > 0 ? (periodExpenseTotal / periodIncome) * 100 : null;

  // Expenses tab list (date range + expense category)
  const filteredExpenses = dashExpenses
    .filter(e => expCategory === 'All' || e.category === expCategory)
    .sort((a, b) => new Date(b.date) - new Date(a.date));
  const filteredExpensesTotal = sumAmounts(filteredExpenses);
  const recentExpenses = [...dashExpenses].sort((a, b) => new Date(b.date) - new Date(a.date)).slice(0, 5);

  // Group by any text field (case-insensitive, so "Pastor John" and "pastor john" merge)
  const groupTotals = (list, keyFn) => {
    const map = {};
    list.forEach(item => {
      const raw = String(keyFn(item) || '').trim();
      if (!raw) return;
      const key = raw.toLowerCase();
      if (!map[key]) map[key] = { name: raw, total: 0, count: 0 };
      map[key].total += item.amount;
      map[key].count += 1;
    });
    return Object.values(map).sort((a, b) => b.total - a.total);
  };

  const expenseByCategory = groupTotals(dashExpenses, e => e.category);
  const expenseBySource = groupTotals(dashExpenses, e => e.paymentMethod);
  const topRecipients = groupTotals(dashExpenses, e => e.paidTo).slice(0, 5);
  const topAuthorizers = groupTotals(dashExpenses, e => e.authorizedBy).slice(0, 5);
  const largestExpense = dashExpenses.reduce((max, e) => (!max || e.amount > max.amount ? e : max), null);
  const avgExpense = dashExpenses.length ? periodExpenseTotal / dashExpenses.length : 0;

  // Last 6 calendar months (always all-time data, independent of the filters)
  const cashFlowMonths = Array.from({ length: 6 }, (_, i) => {
    const d = new Date(currentDate.getFullYear(), currentDate.getMonth() - (5 - i), 1);
    return { key: `${d.getFullYear()}-${d.getMonth()}`, label: d.toLocaleString('default', { month: 'short' }), income: 0, expense: 0 };
  });
  transactions.filter(t => t.status !== "Pending Verification").forEach(t => {
    const m = cashFlowMonths.find(x => x.key === monthKeyOf(t.date));
    if (m) m.income += Number(t.amount || 0);
  });
  expenses.forEach(e => {
    const m = cashFlowMonths.find(x => x.key === monthKeyOf(e.date));
    if (m) m.expense += e.amount;
  });
  const maxFlow = Math.max(1, ...cashFlowMonths.flatMap(m => [m.income, m.expense]));

  // Plain-language insights
  const insights = [];
  if (balanceInHand < 0) {
    insights.push({ icon: '🚨', tone: 'red', text: `Money out has gone above verified money in by ${formatCurrency(Math.abs(balanceInHand))}. Check for income that was never logged, or review recent spending.` });
  }
  if (pendingIncomeList.length > 0) {
    insights.push({ icon: '⏳', tone: 'amber', text: `${plural(pendingIncomeList.length, 'incoming gift')} (${formatCurrency(pendingIncomeAmount)}) still waiting for verification, so not yet counted in the balance.` });
  }
  if (dashExpenses.length === 0) {
    insights.push({ icon: 'ℹ️', tone: 'slate', text: isDateFiltered ? 'No expenditure was recorded in this date range.' : 'No expenditure has been recorded yet. Use "Log Expense" to start tracking where the money goes.' });
  } else {
    const topCat = expenseByCategory[0];
    insights.push({ icon: '🏷️', tone: 'indigo', text: `${topCat.name} is the biggest spending area: ${formatCurrency(topCat.total)} (${((topCat.total / periodExpenseTotal) * 100).toFixed(0)}% of all money out).` });
    if (spendRatio !== null) {
      insights.push({
        icon: '📉',
        tone: spendRatio >= 100 ? 'red' : spendRatio >= 80 ? 'amber' : 'emerald',
        text: `Spending used ${spendRatio.toFixed(1)}% of the verified income in this period${spendRatio >= 100 ? ', more than what came in.' : spendRatio >= 80 ? ', leaving a thin margin.' : ', leaving a healthy margin.'}`
      });
    }
    if (largestExpense) {
      insights.push({ icon: '💥', tone: 'slate', text: `Largest single expense: "${largestExpense.purpose}" at ${formatCurrency(largestExpense.amount)} (paid to ${largestExpense.paidTo}, authorized by ${largestExpense.authorizedBy}, ${largestExpense.date}).` });
    }
    insights.push({ icon: '🧮', tone: 'slate', text: `${plural(dashExpenses.length, 'expense')} recorded, averaging ${formatCurrency(avgExpense)} each.` });
    if (topRecipients[0]) {
      insights.push({ icon: '👤', tone: 'slate', text: `${topRecipients[0].name} received the most money out: ${formatCurrency(topRecipients[0].total)} across ${plural(topRecipients[0].count, 'payment')}.` });
    }
    if (topAuthorizers[0]) {
      insights.push({ icon: '✍️', tone: 'slate', text: `${topAuthorizers[0].name} authorized the most spending: ${plural(topAuthorizers[0].count, 'expense')} worth ${formatCurrency(topAuthorizers[0].total)}.` });
    }
  }
  const prevMonthSpend = cashFlowMonths[4].expense;
  const thisMonthSpend = cashFlowMonths[5].expense;
  if (prevMonthSpend > 0) {
    const change = ((thisMonthSpend - prevMonthSpend) / prevMonthSpend) * 100;
    insights.push({
      icon: change > 0 ? '📈' : '📉',
      tone: change > 25 ? 'amber' : 'slate',
      text: `This month's spending is ${formatCurrency(thisMonthSpend)}, ${Math.abs(change).toFixed(0)}% ${change >= 0 ? 'higher' : 'lower'} than last month (${formatCurrency(prevMonthSpend)}).`
    });
  }

  const renderRankList = (title, icon, rows, countLabel) => (
    <div className="bg-white rounded shadow-sm border border-slate-200 p-4">
      <h4 className="text-[10px] font-black text-slate-800 uppercase tracking-widest mb-3">{icon} {title}</h4>
      {rows.length === 0 ? (
        <p className="text-[10px] text-slate-400">No data yet.</p>
      ) : (
        <div className="space-y-2.5">
          {rows.map((r, i) => (
            <div key={r.name} className="flex items-center justify-between text-[11px]">
              <div className="flex items-center min-w-0">
                <span className="h-4 w-4 rounded-full bg-slate-100 text-slate-500 text-[8px] font-black flex items-center justify-center mr-2 shrink-0">{i + 1}</span>
                <span className="font-bold text-slate-700 truncate">{r.name}</span>
              </div>
              <div className="text-right pl-2 whitespace-nowrap">
                <div className="font-bold text-slate-800">{formatCurrency(r.total)}</div>
                <div className="text-[8px] text-slate-400 uppercase tracking-wider">{plural(r.count, countLabel)}</div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );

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

  // --- 💸 MONEY-OUT HANDLERS ---
  const addExpItem = () => setExpItems(prev => [...prev, { name: '', qty: 1, unit: '' }]);
  const updateExpItem = (idx, field, value) => setExpItems(prev => prev.map((it, i) => (i === idx ? { ...it, [field]: value } : it)));
  const removeExpItem = (idx) => setExpItems(prev => prev.filter((_, i) => i !== idx));

  const expItemsTotal = expItems.reduce((s, it) => s + (Number(it.qty) || 0) * (Number(it.unit) || 0), 0);
  const hasItemTotal = expItemsTotal > 0;
  const effectiveExpAmount = hasItemTotal ? expItemsTotal : Number(expAmount) || 0;

  const closeExpenseModal = () => {
    setShowExpenseModal(false);
    setExpAmount('');
    setExpItems([]);
  };

  // --- 🛡️ JWT SECURED EXPENSE LOGGING ---
  const handleLogExpense = async (e) => {
    e.preventDefault();
    if (!userPermissions.canManageExpenses) return alert("Access Denied.");

    const form = new FormData(e.target);
    const amount = Math.round(effectiveExpAmount * 100) / 100;
    if (!(amount > 0)) return alert("Enter an amount greater than zero, or add itemised costs.");

    if (amount > balanceInHand) {
      const proceed = window.confirm(`This expense (${formatCurrency(amount)}) is more than the balance currently on record (${formatCurrency(balanceInHand)}). Record it anyway?`);
      if (!proceed) return;
    }

    const cleanItems = expItems
      .filter(it => String(it.name || '').trim() !== '')
      .map(it => ({ name: it.name.trim(), qty: Number(it.qty) || 1, unit: Number(it.unit) || 0 }));

    const payload = {
      date: form.get("date"),
      category: form.get("category"),
      amount,
      purpose: String(form.get("purpose") || '').trim(),
      paid_to: String(form.get("paidTo") || '').trim(),
      requested_by: String(form.get("requestedBy") || '').trim() || null,
      authorized_by: String(form.get("authorizedBy") || '').trim(),
      payment_method: form.get("paymentMethod"),
      receipt_ref: String(form.get("receiptRef") || '').trim() || null,
      description: String(form.get("description") || '').trim(),
      items_json: cleanItems.length ? JSON.stringify(cleanItems) : null,
      logged_by: userRole,
      status: "Approved"
    };

    const token = localStorage.getItem('kht_token');
    setIsSavingExpense(true);
    try {
      const res = await fetch('https://kht-backend.onrender.com/api/v1/expenses', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': token ? `Bearer ${token}` : ''
        },
        body: JSON.stringify(payload)
      });
      if (res.ok) {
        await fetchExpenses();
        closeExpenseModal();
      } else {
        const err = await res.json().catch(() => ({}));
        alert(`Database Error: ${typeof err.detail === 'string' ? err.detail : 'Could not save this expense. Please check the form.'}`);
      }
    } catch (error) {
      alert("Server Offline.");
    } finally {
      setIsSavingExpense(false);
    }
  };

  const handleDeleteExpense = async (idToDelete) => {
    if (!userPermissions.canDelete) return alert("Access Denied.");
    if (!window.confirm("CRITICAL WARNING: Permanently delete this expense record? The amount will be added back to the balance.")) return;

    const token = localStorage.getItem('kht_token');
    try {
      const res = await fetch(`https://kht-backend.onrender.com/api/v1/expenses/${idToDelete}`, {
        method: 'DELETE',
        headers: token ? { 'Authorization': `Bearer ${token}` } : {}
      });
      if (res.ok) {
        setExpenses(prev => prev.filter(x => x.id !== idToDelete));
        if (expandedExpense === idToDelete) setExpandedExpense(null);
      } else {
        const err = await res.json().catch(() => ({}));
        alert(`Failed to delete: ${typeof err.detail === 'string' ? err.detail : 'Unknown error'}`);
      }
    } catch (error) {
      alert("Server Offline: Could not reach the FastAPI database.");
    }
  };

  const exportExpensesToCSV = () => {
    const headers = ["Expense ID", "Date", "Category", "Purpose", "Amount (GHS)", "Paid To / Collected By", "Requested By", "Authorized By", "Paid From", "Receipt / Invoice Ref", "Items Purchased", "Detailed Notes", "Logged By"];
    const rows = filteredExpenses.map(x => [
      x.id, x.date, x.category, x.purpose, x.amount, x.paidTo, x.requestedBy, x.authorizedBy, x.paymentMethod, x.receiptRef,
      x.items.map(i => `${i.name} x${i.qty} @ ${i.unit}`).join('; '),
      x.description, x.loggedBy
    ].map(csvCell).join(","));
    const csv = [headers.map(csvCell).join(","), ...rows].join("\n");
    const blob = new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8;" });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.setAttribute("href", url);
    a.setAttribute("download", `KHT_Expenditure_${perfStartDate || 'AllTime'}.csv`);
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
    recentTransactions: isAuthorizedForFinanceAI ? [...spanTransactions].slice(0, 200).map(t => ({ id: t.id, date: t.date, category: t.category, amount: t.amount, status: t.status })) : [],
    moneyOut: (isAuthorizedForFinanceAI && userPermissions.canViewExpenses) ? {
      balanceInHand, verifiedIncomeAllTime, expensesAllTime, periodIncome, periodExpenseTotal, periodNet,
      expenseByCategory: expenseByCategory.map(c => ({ category: c.name, total: c.total, count: c.count })),
      topRecipients: topRecipients.map(r => ({ name: r.name, total: r.total, count: r.count })),
      topAuthorizers: topAuthorizers.map(r => ({ name: r.name, total: r.total, count: r.count })),
      recentExpenses: [...dashExpenses].sort((a, b) => new Date(b.date) - new Date(a.date)).slice(0, 100).map(x => ({
        id: x.id, date: x.date, category: x.category, amount: x.amount, purpose: x.purpose, paidTo: x.paidTo, authorizedBy: x.authorizedBy, paymentMethod: x.paymentMethod
      }))
    } : { message: "Expenditure data redacted due to security clearance." }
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
              {userPermissions.canViewExpenses && (
                <button onClick={() => setActiveTab('dashboard')} className={`flex-1 md:flex-initial px-2 md:px-3 py-1 text-[9px] md:text-[10px] font-bold uppercase tracking-wider rounded transition-all ${activeTab === 'dashboard' ? 'bg-white text-emerald-700 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}>📈 Dashboard</button>
              )}
              <button onClick={() => setActiveTab('analytics')} className={`flex-1 md:flex-initial px-2 md:px-3 py-1 text-[9px] md:text-[10px] font-bold uppercase tracking-wider rounded transition-all ${activeTab === 'analytics' ? 'bg-white text-emerald-700 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}>📊 Analytics</button>
              <button onClick={() => setActiveTab('ledger')} className={`flex-1 md:flex-initial px-2 md:px-3 py-1 text-[9px] md:text-[10px] font-bold uppercase tracking-wider rounded transition-all ${activeTab === 'ledger' ? 'bg-white text-emerald-700 shadow-sm relative' : 'text-slate-500 hover:text-slate-700'}`}>
                📝 Ledger
                {pendingCount > 0 && <span className="absolute -top-1 -right-1 bg-red-500 text-white text-[7px] px-1 rounded-full">{pendingCount}</span>}
              </button>
              {userPermissions.canViewExpenses && (
                <button onClick={() => setActiveTab('expenses')} className={`flex-1 md:flex-initial px-2 md:px-3 py-1 text-[9px] md:text-[10px] font-bold uppercase tracking-wider rounded transition-all ${activeTab === 'expenses' ? 'bg-white text-rose-600 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}>💸 Expenses</button>
              )}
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

            {userPermissions.canManageExpenses && (
              <button onClick={() => setShowExpenseModal(true)} className="px-3 md:px-4 py-1.5 bg-rose-600 text-white rounded hover:bg-rose-700 transition-colors text-[9px] md:text-[10px] font-bold uppercase tracking-wider shadow-sm flex items-center">
                <span className="mr-1">💸</span> Log Expense
              </button>
            )}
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
              {activeTab === 'expenses' && (
                <div className="flex items-center space-x-2 md:border-l md:border-slate-200 md:pl-3 w-full md:w-auto">
                   <span className="text-[9px] font-bold text-slate-500 uppercase tracking-widest hidden md:inline">Type:</span>
                   <select value={expCategory} onChange={(e) => setExpCategory(e.target.value)} className="w-full md:w-auto px-2 py-1 border border-slate-300 text-slate-700 rounded outline-none focus:border-rose-500 text-[10px] bg-slate-50 cursor-pointer font-bold">
                      <option value="All">All Categories</option>
                      {EXPENSE_CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
                   </select>
                </div>
              )}
              <div className={`${(activeTab === 'analytics' || activeTab === 'ledger') ? 'flex' : 'hidden'} items-center space-x-2 md:border-l md:border-slate-200 md:pl-3 w-full md:w-auto`}>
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
              {(perfStartDate || perfEndDate || perfCategory !== 'All' || expCategory !== 'All') && (
                 <button onClick={() => {setPerfStartDate(''); setPerfEndDate(''); setPerfCategory('All'); setExpCategory('All');}} className="w-full md:w-auto px-2 py-1 bg-red-50 text-red-600 font-bold text-[9px] uppercase tracking-wider rounded hover:bg-red-100 transition shadow-sm md:ml-2">Clear</button>
              )}
           </div>
        </div>

        {/* --- FULL 8-CARD METRIC GRID --- */}
        <div className={`${(activeTab === 'analytics' || activeTab === 'ledger') ? 'grid' : 'hidden'} grid-cols-2 md:grid-cols-4 gap-3 mb-5`}>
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

        {/* ===================== 📈 FINANCE DASHBOARD ===================== */}
        {activeTab === 'dashboard' && userPermissions.canViewExpenses && (
          <div className="animate-fade-in space-y-4">

            {/* HEADLINE NUMBERS */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              <div className={`col-span-2 md:col-span-1 p-3 rounded shadow-sm border text-white flex flex-col justify-center ${balanceInHand >= 0 ? 'bg-gradient-to-br from-emerald-700 to-emerald-900 border-emerald-800' : 'bg-gradient-to-br from-red-700 to-red-900 border-red-800'}`}>
                <p className="text-[9px] font-bold text-white/70 uppercase tracking-widest mb-1">Balance In Hand (All Time)</p>
                <h3 className="text-xl font-black">{formatCurrency(balanceInHand)}</h3>
                <p className="text-[9px] text-white/70 mt-1">{formatCurrency(verifiedIncomeAllTime)} in − {formatCurrency(expensesAllTime)} out</p>
              </div>
              <div className="bg-white p-3 rounded shadow-sm border border-slate-200 border-b-4 border-b-emerald-500 flex flex-col justify-center">
                <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest mb-1">Money In ({isDateFiltered ? 'Filtered' : 'All Time'})</p>
                <h3 className="text-lg font-bold text-slate-800">{formatCurrency(periodIncome)}</h3>
                <p className="text-[9px] text-slate-400 mt-1">Verified income only</p>
              </div>
              <div className="bg-white p-3 rounded shadow-sm border border-slate-200 border-b-4 border-b-rose-500 flex flex-col justify-center">
                <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest mb-1">Money Out ({isDateFiltered ? 'Filtered' : 'All Time'})</p>
                <h3 className="text-lg font-bold text-rose-600">{formatCurrency(periodExpenseTotal)}</h3>
                <p className="text-[9px] text-slate-400 mt-1">{plural(dashExpenses.length, 'expense')}</p>
              </div>
              <div className="bg-white p-3 rounded shadow-sm border border-slate-200 border-b-4 border-b-indigo-500 flex flex-col justify-center">
                <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest mb-1">Spent Of Income</p>
                <h3 className="text-lg font-bold text-slate-800">{spendRatio === null ? '—' : `${spendRatio.toFixed(1)}%`}</h3>
                <p className={`text-[9px] mt-1 font-bold ${periodNet >= 0 ? 'text-emerald-600' : 'text-red-600'}`}>Net {formatCurrency(periodNet)}</p>
              </div>
            </div>

            {isLoadingExpenses && (
              <p className="text-[10px] text-slate-500 font-bold uppercase tracking-widest animate-pulse">Loading expenditure data...</p>
            )}

            {/* PURPOSE BREAKDOWN + 6-MONTH CASH FLOW */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div className="bg-white rounded shadow-sm border border-slate-200 p-4">
                <h4 className="text-[10px] font-black text-slate-800 uppercase tracking-widest mb-3">🏷️ What The Money Was Used For</h4>
                {expenseByCategory.length === 0 ? (
                  <p className="text-[10px] text-slate-400">No expenditure recorded for this period.</p>
                ) : (
                  <div className="space-y-3">
                    {expenseByCategory.map((c, i) => {
                      const pct = periodExpenseTotal > 0 ? (c.total / periodExpenseTotal) * 100 : 0;
                      return (
                        <div key={c.name}>
                          <div className="flex justify-between text-[10px] mb-1">
                            <span className="font-bold text-slate-700 truncate pr-2">{c.name} <span className="text-slate-400 font-medium">({c.count})</span></span>
                            <span className="font-bold text-slate-800 whitespace-nowrap">{formatCurrency(c.total)} <span className="text-slate-400 font-medium">· {pct.toFixed(0)}%</span></span>
                          </div>
                          <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                            <div className={`h-full rounded-full ${BAR_COLORS[i % BAR_COLORS.length]}`} style={{ width: `${pct}%` }}></div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="bg-white rounded shadow-sm border border-slate-200 p-4">
                <div className="flex justify-between items-center mb-3">
                  <h4 className="text-[10px] font-black text-slate-800 uppercase tracking-widest">📊 6-Month Cash Flow</h4>
                  <div className="flex items-center space-x-3 text-[8px] font-bold uppercase tracking-wider text-slate-500">
                    <span className="flex items-center"><span className="h-2 w-2 rounded-sm bg-emerald-500 mr-1"></span>In</span>
                    <span className="flex items-center"><span className="h-2 w-2 rounded-sm bg-rose-500 mr-1"></span>Out</span>
                  </div>
                </div>
                <div className="flex items-end justify-between gap-2">
                  {cashFlowMonths.map(m => (
                    <div key={m.key} className="flex-1 flex flex-col items-center">
                      <div className="flex items-end justify-center gap-1 w-full h-32">
                        <div className="w-3 md:w-4 bg-emerald-500 rounded-t" style={{ height: `${m.income > 0 ? Math.max((m.income / maxFlow) * 100, 3) : 0}%` }} title={`In: ${formatCurrency(m.income)}`}></div>
                        <div className="w-3 md:w-4 bg-rose-500 rounded-t" style={{ height: `${m.expense > 0 ? Math.max((m.expense / maxFlow) * 100, 3) : 0}%` }} title={`Out: ${formatCurrency(m.expense)}`}></div>
                      </div>
                      <span className="text-[9px] font-bold text-slate-500 mt-1 uppercase">{m.label}</span>
                      <span className="text-[8px] font-bold text-slate-400">{formatCurrency(m.income - m.expense)}</span>
                    </div>
                  ))}
                </div>
                <p className="text-[8px] text-slate-400 mt-2 uppercase tracking-wider">Figure under each month = net (in − out). Not affected by the date filter.</p>
              </div>
            </div>

            {/* INSIGHTS */}
            <div className="bg-white rounded shadow-sm border border-slate-200 p-4">
              <h4 className="text-[10px] font-black text-slate-800 uppercase tracking-widest mb-3">💡 Insights {isDateFiltered ? '(Filtered Period)' : ''}</h4>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                {insights.map((ins, i) => (
                  <div key={i} className={`flex items-start border rounded p-2.5 text-[11px] leading-snug ${TONE_CLASSES[ins.tone] || TONE_CLASSES.slate}`}>
                    <span className="mr-2 text-sm leading-none">{ins.icon}</span>
                    <span className="font-medium">{ins.text}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* WHO / WHERE */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {renderRankList('Who Received The Money', '👤', topRecipients, 'payment')}
              {renderRankList('Who Authorized It', '✍️', topAuthorizers, 'approval')}
              {renderRankList('Paid From', '🏦', expenseBySource.slice(0, 5), 'expense')}
            </div>

            {/* LATEST MONEY OUT */}
            <div className="bg-white rounded shadow-sm border border-slate-200 overflow-hidden">
              <div className="flex justify-between items-center p-3 border-b border-slate-100">
                <h4 className="text-[10px] font-black text-slate-800 uppercase tracking-widest">🧾 Latest Money Out</h4>
                <button onClick={() => setActiveTab('expenses')} className="text-[9px] font-bold text-indigo-600 uppercase tracking-wider hover:underline">View All →</button>
              </div>
              {recentExpenses.length === 0 ? (
                <p className="p-4 text-[10px] text-slate-400">Nothing here yet.</p>
              ) : recentExpenses.map(exp => (
                <div key={exp.id} className="flex justify-between items-center px-3 py-2.5 border-b border-slate-50 last:border-0">
                  <div className="min-w-0 pr-3">
                    <div className="text-[11px] font-bold text-slate-800 truncate">{exp.purpose}</div>
                    <div className="text-[9px] text-slate-500 truncate">{exp.date} • Paid to {exp.paidTo} • Authorized by {exp.authorizedBy}</div>
                  </div>
                  <div className="text-xs font-bold text-rose-600 whitespace-nowrap">− {formatCurrency(exp.amount)}</div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ===================== 💸 EXPENDITURE LEDGER ===================== */}
        {activeTab === 'expenses' && userPermissions.canViewExpenses && (
          <div className="animate-fade-in">
            <div className="flex flex-col gap-2 md:flex-row md:justify-between md:items-end mb-3">
              <div>
                <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider">Expenditure Ledger</h3>
                <p className="text-[9px] text-slate-500 mt-0.5">Every cedi that leaves the church accounts: who collected it, who authorized it and what it was used for. Click a row for the full details.</p>
              </div>
              <div className="flex items-center space-x-2">
                <button onClick={exportExpensesToCSV} className="px-3 py-1 bg-white border border-slate-300 text-slate-700 rounded hover:bg-slate-50 transition-colors text-[10px] font-bold uppercase tracking-wider shadow-sm flex items-center">
                  <span className="mr-1">📥</span> Export Filtered
                </button>
                {userPermissions.canManageExpenses && (
                  <button onClick={() => setShowExpenseModal(true)} className="px-3 py-1 bg-rose-600 text-white rounded hover:bg-rose-700 transition-colors text-[10px] font-bold uppercase tracking-wider shadow-sm flex items-center">
                    <span className="mr-1">💸</span> Log Expense
                  </button>
                )}
              </div>
            </div>

            <div className="bg-white rounded shadow-sm border border-slate-200 overflow-x-auto md:overflow-hidden">
              <table className="w-full text-left border-collapse min-w-[860px] md:min-w-0">
                <thead>
                  <tr className="bg-slate-900 text-white text-[9px] uppercase tracking-widest">
                    <th className="p-2.5 font-bold border-r border-slate-700">Expense / Purpose</th>
                    <th className="p-2.5 font-bold text-center border-r border-slate-700">Category</th>
                    <th className="p-2.5 font-bold border-r border-slate-700">Collected By / Authorized By</th>
                    <th className="p-2.5 font-bold border-r border-slate-700">Paid From</th>
                    <th className="p-2.5 font-bold text-right border-r border-slate-700">Amount</th>
                    <th className="p-2.5 font-bold text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="text-[11px] divide-y divide-slate-100">
                  {isLoadingExpenses ? (
                    <tr><td colSpan="6" className="p-12 text-center text-slate-500 text-xs font-bold uppercase tracking-widest"><span className="animate-pulse">Loading Expenditure Records...</span></td></tr>
                  ) : filteredExpenses.map(exp => (
                    <Fragment key={exp.id}>
                      <tr onClick={() => setExpandedExpense(expandedExpense === exp.id ? null : exp.id)} className="cursor-pointer hover:bg-slate-50 transition-colors group">
                        <td className="p-2.5 border-r border-slate-100">
                          <div className="font-bold text-slate-800 flex items-center">
                            <span className="mr-2 text-slate-400 text-[9px]">{expandedExpense === exp.id ? '▼' : '▶'}</span>{exp.purpose}
                          </div>
                          <div className="text-[9px] text-slate-500 font-mono mt-0.5 pl-4">{exp.id} • {exp.date}{exp.items.length > 0 ? ` • 🧾 ${plural(exp.items.length, 'item')}` : ''}</div>
                        </td>
                        <td className="p-2.5 text-center border-r border-slate-100">
                          <span className={`px-2 py-0.5 rounded text-[8px] font-bold uppercase tracking-widest shadow-sm ${getExpenseBadge(exp.category)}`}>{exp.category}</span>
                        </td>
                        <td className="p-2.5 border-r border-slate-100">
                          <div className="font-bold text-slate-700">{exp.paidTo}</div>
                          <div className="text-[8px] text-slate-400 uppercase tracking-wider mt-0.5">Authorized By: {exp.authorizedBy}</div>
                        </td>
                        <td className="p-2.5 border-r border-slate-100 text-slate-600 font-medium">{exp.paymentMethod}</td>
                        <td className="p-2.5 text-right border-r border-slate-100 bg-white/50">
                          <span className="text-xs font-bold text-rose-600">− {formatCurrency(exp.amount)}</span>
                        </td>
                        <td className="p-2.5 text-right">
                          {userPermissions.canDelete && (
                            <button onClick={(ev) => { ev.stopPropagation(); handleDeleteExpense(exp.id); }} className="text-red-400 hover:text-red-600 font-bold text-[9px] uppercase tracking-wider transition-colors md:opacity-0 md:group-hover:opacity-100">
                              Delete
                            </button>
                          )}
                        </td>
                      </tr>

                      {expandedExpense === exp.id && (
                        <tr className="bg-slate-50">
                          <td colSpan="6" className="p-4">
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                              <div>
                                <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest mb-1">Detailed Notes</p>
                                <p className="text-[11px] text-slate-700 leading-relaxed whitespace-pre-wrap">{exp.description}</p>
                                <div className="grid grid-cols-2 gap-3 mt-3 text-[10px]">
                                  <div><p className="text-[8px] font-bold text-slate-400 uppercase tracking-widest">Requested By</p><p className="font-bold text-slate-700">{exp.requestedBy || '—'}</p></div>
                                  <div><p className="text-[8px] font-bold text-slate-400 uppercase tracking-widest">Receipt / Invoice Ref</p><p className="font-bold text-slate-700">{exp.receiptRef || '—'}</p></div>
                                  <div><p className="text-[8px] font-bold text-slate-400 uppercase tracking-widest">Logged By</p><p className="font-bold text-slate-700">{exp.loggedBy}</p></div>
                                  <div><p className="text-[8px] font-bold text-slate-400 uppercase tracking-widest">Status</p><p className="font-bold text-slate-700">{exp.status}</p></div>
                                </div>
                              </div>
                              <div>
                                <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest mb-1">Items / Products Bought</p>
                                {exp.items.length === 0 ? (
                                  <p className="text-[10px] text-slate-400">No itemised list was attached to this expense.</p>
                                ) : (
                                  <table className="w-full text-[10px] border border-slate-200 bg-white rounded">
                                    <thead>
                                      <tr className="bg-slate-100 text-slate-500 uppercase tracking-wider text-[8px]">
                                        <th className="p-1.5 text-left font-bold">Item</th>
                                        <th className="p-1.5 text-right font-bold">Qty</th>
                                        <th className="p-1.5 text-right font-bold">Unit</th>
                                        <th className="p-1.5 text-right font-bold">Total</th>
                                      </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100">
                                      {exp.items.map((it, idx) => (
                                        <tr key={idx}>
                                          <td className="p-1.5 font-medium text-slate-700">{it.name}</td>
                                          <td className="p-1.5 text-right text-slate-600">{it.qty}</td>
                                          <td className="p-1.5 text-right text-slate-600">{formatCurrency(it.unit)}</td>
                                          <td className="p-1.5 text-right font-bold text-slate-800">{formatCurrency((Number(it.qty) || 0) * (Number(it.unit) || 0))}</td>
                                        </tr>
                                      ))}
                                    </tbody>
                                  </table>
                                )}
                              </div>
                            </div>
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  ))}
                  {!isLoadingExpenses && filteredExpenses.length === 0 && (
                    <tr><td colSpan="6" className="p-6 text-center text-slate-500 text-xs">No expenditure found for the selected dates/category.</td></tr>
                  )}
                </tbody>
                {!isLoadingExpenses && filteredExpenses.length > 0 && (
                  <tfoot>
                    <tr className="bg-slate-100 border-t-2 border-slate-300 text-[11px]">
                      <td colSpan="4" className="p-2.5 font-black text-slate-700 uppercase tracking-wider text-[9px]">Total Money Out ({plural(filteredExpenses.length, 'expense')})</td>
                      <td className="p-2.5 text-right font-black text-rose-600">− {formatCurrency(filteredExpensesTotal)}</td>
                      <td></td>
                    </tr>
                  </tfoot>
                )}
              </table>
            </div>
          </div>
        )}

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

      {/* --- 💸 SECURE LOG EXPENSE MODAL (MONEY OUT) --- */}
      {showExpenseModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-2xl overflow-hidden border border-slate-200 animate-slide-in-right">
            <div className="bg-slate-900 p-4 flex justify-between items-center text-white">
              <div>
                <h3 className="font-bold text-xs uppercase tracking-wider">Log Expense</h3>
                <p className="text-[9px] text-slate-400 uppercase tracking-widest mt-0.5">Money Leaving The Church Accounts</p>
              </div>
              <button onClick={closeExpenseModal} className="text-slate-400 hover:text-white text-lg">✕</button>
            </div>

            <form onSubmit={handleLogExpense} className="p-5 overflow-y-auto max-h-[78vh]">
              <datalist id="kht-people">
                {allMembers.map(m => <option key={m.id} value={`${m.firstName} ${m.lastName}`} />)}
              </datalist>

              <div className="mb-4">
                <label className="block text-[9px] font-bold text-slate-500 uppercase tracking-widest mb-1.5">Amount (GHS)</label>
                <div className="relative shadow-sm">
                  <span className="absolute left-3 top-2.5 text-slate-400 font-bold text-sm">GH₵</span>
                  <input required type="number" step="0.01" min="0.01" placeholder="0.00" value={hasItemTotal ? expItemsTotal.toFixed(2) : expAmount} readOnly={hasItemTotal} onChange={(e) => setExpAmount(e.target.value)} className={`w-full border border-slate-300 rounded p-2 pl-10 text-base font-bold text-slate-800 focus:border-rose-500 focus:outline-none transition-colors ${hasItemTotal ? 'bg-slate-50' : ''}`} />
                </div>
                {hasItemTotal && <p className="text-[8px] text-slate-400 mt-1 uppercase tracking-wider">Auto-calculated from the itemised list below.</p>}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mb-4">
                <div>
                  <label className="block text-[9px] font-bold text-slate-500 uppercase tracking-wider mb-1">Category</label>
                  <select name="category" className="w-full border border-slate-300 rounded p-1.5 text-[11px] font-medium text-slate-700 focus:border-rose-500 focus:outline-none bg-white">
                    {EXPENSE_CATEGORIES.map(c => <option key={c}>{c}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-[9px] font-bold text-slate-500 uppercase tracking-wider mb-1">Date Spent</label>
                  <input required name="date" type="date" defaultValue={new Date().toISOString().split('T')[0]} className="w-full border border-slate-300 rounded p-1.5 text-[11px] font-medium text-slate-700 focus:border-rose-500 focus:outline-none" />
                </div>
                <div className="md:col-span-2">
                  <label className="block text-[9px] font-bold text-slate-500 uppercase tracking-wider mb-1">Purpose (Short Title)</label>
                  <input required name="purpose" type="text" maxLength={120} placeholder="E.g. Fuel for the church bus to the district conference" className="w-full border border-slate-300 rounded p-1.5 text-[11px] text-slate-700 focus:border-rose-500 focus:outline-none placeholder-slate-300" />
                </div>
                <div>
                  <label className="block text-[9px] font-bold text-slate-500 uppercase tracking-wider mb-1">Collected By / Paid To</label>
                  <input required name="paidTo" type="text" list="kht-people" autoComplete="off" placeholder="Who took the money or received the payment" className="w-full border border-slate-300 rounded p-1.5 text-[11px] text-slate-700 focus:border-rose-500 focus:outline-none placeholder-slate-300" />
                </div>
                <div>
                  <label className="block text-[9px] font-bold text-slate-500 uppercase tracking-wider mb-1">Requested By (Optional)</label>
                  <input name="requestedBy" type="text" list="kht-people" autoComplete="off" placeholder="Department head or team that asked for it" className="w-full border border-slate-300 rounded p-1.5 text-[11px] text-slate-700 focus:border-rose-500 focus:outline-none placeholder-slate-300" />
                </div>
                <div>
                  <label className="block text-[9px] font-bold text-slate-500 uppercase tracking-wider mb-1">Authorized By</label>
                  <input required name="authorizedBy" type="text" list="kht-people" autoComplete="off" placeholder="Who approved this spending" className="w-full border border-slate-300 rounded p-1.5 text-[11px] text-slate-700 focus:border-rose-500 focus:outline-none placeholder-slate-300" />
                </div>
                <div>
                  <label className="block text-[9px] font-bold text-slate-500 uppercase tracking-wider mb-1">Paid From</label>
                  <select name="paymentMethod" className="w-full border border-slate-300 rounded p-1.5 text-[11px] font-medium text-slate-700 focus:border-rose-500 focus:outline-none bg-white">
                    {PAYMENT_SOURCES.map(s => <option key={s}>{s}</option>)}
                  </select>
                </div>
                <div className="md:col-span-2">
                  <label className="block text-[9px] font-bold text-slate-500 uppercase tracking-wider mb-1">Receipt / Invoice No. (Optional)</label>
                  <input name="receiptRef" type="text" placeholder="E.g. Receipt #0231 or MoMo transaction ID" className="w-full border border-slate-300 rounded p-1.5 text-[11px] text-slate-700 focus:border-rose-500 focus:outline-none placeholder-slate-300" />
                </div>
              </div>

              {/* ITEMISED PURCHASES */}
              <div className="mb-4 border border-slate-200 rounded p-3 bg-slate-50/50">
                <div className="flex justify-between items-center mb-2">
                  <label className="block text-[9px] font-bold text-slate-500 uppercase tracking-wider">Items / Products Bought (Optional)</label>
                  <button type="button" onClick={addExpItem} className="text-[9px] font-bold text-indigo-600 hover:text-indigo-800 uppercase tracking-wider">+ Add Item</button>
                </div>
                {expItems.length === 0 ? (
                  <p className="text-[10px] text-slate-400">Add each product or service here and the total is worked out for you. Skip it for a single lump-sum payment.</p>
                ) : (
                  <div className="space-y-2">
                    <div className="grid grid-cols-12 gap-2 text-[8px] font-bold text-slate-400 uppercase tracking-wider">
                      <span className="col-span-6">Item</span>
                      <span className="col-span-2">Qty</span>
                      <span className="col-span-3">Unit Cost</span>
                      <span className="col-span-1"></span>
                    </div>
                    {expItems.map((it, idx) => (
                      <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                        <input type="text" value={it.name} onChange={(e) => updateExpItem(idx, 'name', e.target.value)} placeholder="E.g. 20L fuel" className="col-span-6 border border-slate-300 rounded p-1.5 text-[11px] text-slate-700 focus:border-rose-500 focus:outline-none bg-white" />
                        <input type="number" min="0" step="any" value={it.qty} onChange={(e) => updateExpItem(idx, 'qty', e.target.value)} className="col-span-2 border border-slate-300 rounded p-1.5 text-[11px] text-slate-700 focus:border-rose-500 focus:outline-none bg-white" />
                        <input type="number" min="0" step="0.01" value={it.unit} onChange={(e) => updateExpItem(idx, 'unit', e.target.value)} placeholder="0.00" className="col-span-3 border border-slate-300 rounded p-1.5 text-[11px] text-slate-700 focus:border-rose-500 focus:outline-none bg-white" />
                        <button type="button" onClick={() => removeExpItem(idx)} className="col-span-1 text-red-400 hover:text-red-600 text-sm font-bold">✕</button>
                      </div>
                    ))}
                    <div className="flex justify-end text-[10px] font-bold text-slate-700 pt-2 border-t border-slate-200">Items total: {formatCurrency(expItemsTotal)}</div>
                  </div>
                )}
              </div>

              <div className="mb-5">
                <label className="block text-[9px] font-bold text-slate-500 uppercase tracking-wider mb-1">Detailed Notes: What Was The Money Used For?</label>
                <textarea required name="description" rows={3} placeholder="Explain exactly what was done with the money, e.g. who travelled, what event it supported, why it was needed." className="w-full border border-slate-300 rounded p-1.5 text-[11px] text-slate-700 focus:border-rose-500 focus:outline-none placeholder-slate-300 resize-y"></textarea>
              </div>

              <div className="flex justify-end space-x-3">
                <button type="button" onClick={closeExpenseModal} className="px-4 py-2 bg-white border border-slate-300 text-slate-700 rounded font-bold text-[10px] uppercase tracking-widest hover:bg-slate-50 transition shadow-sm">Cancel</button>
                <button type="submit" disabled={isSavingExpense} className="px-4 py-2 bg-rose-600 text-white rounded font-bold text-[10px] uppercase tracking-widest hover:bg-rose-700 transition shadow-sm disabled:opacity-60">
                  {isSavingExpense ? 'Saving...' : 'Securely Save'}
                </button>
              </div>
            </form>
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