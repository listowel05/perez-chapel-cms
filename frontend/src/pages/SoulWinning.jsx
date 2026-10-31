import { useState, useRef, useEffect } from 'react';
import Sidebar from '../components/Sidebar';
import FloatingAI from '../components/FloatingAI';

function SoulWinning() {
  const [showLogModal, setShowLogModal] = useState(false);
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [showShareProfileModal, setShowShareProfileModal] = useState(false);
  
  const [showShareModal, setShowShareModal] = useState(false);
  const [showQRModal, setShowQRModal] = useState(false);

  const [selectedSoul, setSelectedSoul] = useState(null);
  
  const [linkCopied, setLinkCopied] = useState('');
  const [previewImage, setPreviewImage] = useState(null);
  const [largePreviewSrc, setLargePreviewSrc] = useState(null);
  const [isUploading, setIsUploading] = useState(false); 
  
  const [filterStatus, setFilterStatus] = useState('All');
  const [sortBy, setSortBy] = useState('Newest');
  
  const fileInputRef = useRef(null);

  // --- 🔒 RBAC SECURITY ENGINE ---
  const [userPermissions, setUserPermissions] = useState({ canDelete: false, canShareQR: false });
  
  useEffect(() => {
    const session = JSON.parse(localStorage.getItem('kht_active_session')) || { role: "Member" };
    const allPerms = JSON.parse(localStorage.getItem('kht_permissions_db_v5')) || {};
    const perms = allPerms[session.role] || { canDelete: false, canShareQR: false };
    setUserPermissions(perms);
  }, []);

  const registrationUrl = `${window.location.origin}/join/soul-winning`;
  const qrImageUrl = `https://quickchart.io/qr?text=${encodeURIComponent(registrationUrl)}&size=500&margin=2`;

  const PIPELINE_STAGES = ["First-Time Visitor", "New Soul", "Integration Class", "Ready for Integration"];
  const TITLES = ["Mr.", "Mrs.", "Miss.", "Dr.", "Prof.", "Rev.", "Pastor", "Minister", "Prophet", "Evangelist", "Apostle"];
  const EMPLOYMENT_STATUS = ["Employed", "Self-Employed", "Student", "Unemployed", "Retired"];

  // --- 🔴 FASTAPI BACKEND INTEGRATION ---
  const [souls, setSouls] = useState([]);
  const [isLoading, setIsLoading] = useState(true);

  const fetchData = async () => {
    const token = localStorage.getItem('kht_token');
    try {
      const response = await fetch('https://kht-backend.onrender.com/api/v1/souls', {
        headers: token ? { 'Authorization': `Bearer ${token}` } : {}
      });
      if (response.ok) {
        const data = await response.json();
        const formattedData = data.map(s => ({
          ...s,
          title: s.title || "",
          firstName: s.first_name,
          lastName: s.last_name,
          employmentStatus: s.employment_status || "",
          workSchoolLocation: s.work_school_location || "",
          attendanceCount: s.attendance_count
        }));
        setSouls(formattedData);
      }
    } catch (error) {
      console.error("Failed to fetch souls from FastAPI:", error);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  let processedSouls = souls; 
  
  if (filterStatus !== 'All') {
    processedSouls = processedSouls.filter(s => s.status === filterStatus);
  }
  processedSouls.sort((a, b) => {
    if (sortBy === 'Newest') return new Date(b.date) - new Date(a.date);
    if (sortBy === 'Oldest') return new Date(a.date) - new Date(b.date);
    return 0;
  });

  const totalWon = processedSouls.length;
  const firstTimers = processedSouls.filter(s => s.status === 'First-Time Visitor').length;
  const readyToIntegrate = processedSouls.filter(s => s.status === 'Ready for Integration').length;
  const pendingSouls = souls.filter(s => s.status === 'Pending').length;

  const handleCopy = (text, id) => {
    navigator.clipboard.writeText(text);
    setLinkCopied(id);
    setTimeout(() => setLinkCopied(''), 2000);
  };

  // --- ☁️ CLOUDINARY UPLOAD ENGINE ---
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

  const checkForDuplicates = (form, ignoreId = null) => {
    const inputPhone = form.get("phone");
    const inputEmail = form.get("email");
    const inputWhatsapp = form.get("whatsapp");

    const cleanPhone = (p) => p ? String(p).replace(/\D/g, '') : '';
    const searchPhone = cleanPhone(inputPhone);
    const searchWhatsapp = cleanPhone(inputWhatsapp);
    const searchEmail = inputEmail ? String(inputEmail).toLowerCase().trim() : '';

    return souls.some(m => {
       if (ignoreId && m.id === ignoreId) return false; 
       
       const dbPhone = cleanPhone(m.phone);
       const dbWhatsapp = cleanPhone(m.whatsapp);
       const dbEmail = m.email ? String(m.email).toLowerCase().trim() : '';

       if (searchPhone && searchPhone.length > 5 && (dbPhone === searchPhone || dbWhatsapp === searchPhone)) return true;
       if (searchWhatsapp && searchWhatsapp.length > 5 && (dbPhone === searchWhatsapp || dbWhatsapp === searchWhatsapp)) return true;
       if (searchEmail && dbEmail === searchEmail) return true;
       
       return false;
    });
  };

  const handleLogSoul = async (e) => {
    e.preventDefault();
    const form = new FormData(e.target);
    
    if (checkForDuplicates(form)) {
       alert("SECURITY BLOCK: Duplication Detected!\n\nThis person's Phone Number or Email Address is already registered in the Evangelism Pipeline.");
       return;
    }

    const payload = {
      title: form.get("title") || null,
      first_name: form.get("firstName"),
      last_name: form.get("lastName"),
      gender: form.get("gender"),
      phone: form.get("phone"),
      whatsapp: form.get("whatsapp") || null,
      email: form.get("email") || null,
      employment_status: form.get("employmentStatus") || null,
      work_school_location: form.get("workSchoolLocation") || null,
      location: form.get("location") || null,
      work: form.get("work") || null,
      sponsor: form.get("sponsor") || "Unknown",
      date: new Date().toISOString().split('T')[0],
      status: "First-Time Visitor", 
      attendance_count: 1
    };

    const token = localStorage.getItem('kht_token');

    try {
      const response = await fetch('https://kht-backend.onrender.com/api/v1/souls', {
        method: 'POST', 
        headers: { 
          'Content-Type': 'application/json',
          'Authorization': token ? `Bearer ${token}` : ''
        }, 
        body: JSON.stringify(payload)
      });
      if (response.ok) {
        fetchData();
        setShowLogModal(false);
      } else {
        const err = await response.json();
        alert(`Database Error: ${err.detail}`);
      }
    } catch (error) {
      alert("Server Offline: Could not reach the FastAPI database.");
    }
  };

  const handleUpdateSoul = async (e) => {
    e.preventDefault();
    const form = new FormData(e.target);
    
    if (checkForDuplicates(form, selectedSoul.id)) {
       alert("SECURITY BLOCK: Duplication Detected!");
       return;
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
      location: form.get("location") || null,
      work: form.get("work") || null,
      sponsor: form.get("sponsor") || "Unknown",
      date: selectedSoul.date,
      status: selectedSoul.status,
      attendance_count: selectedSoul.attendanceCount
    };

    const token = localStorage.getItem('kht_token');

    try {
      const response = await fetch(`https://kht-backend.onrender.com/api/v1/souls/${selectedSoul.id}`, {
        method: 'PUT',
        headers: { 
          'Content-Type': 'application/json',
          'Authorization': token ? `Bearer ${token}` : ''
        },
        body: JSON.stringify(payload)
      });

      if (response.ok) {
        fetchData(); 
        setShowProfileModal(false);
      } else {
        const errorData = await response.json();
        const errorMsg = typeof errorData.detail === 'string' ? errorData.detail : JSON.stringify(errorData.detail);
        alert(`Database Error: ${errorMsg}`);
      }
    } catch (error) {
      alert("Server Offline: Could not reach the FastAPI database.");
    }
  };

  const handleDelete = async (idToDelete) => {
    if (!userPermissions.canDelete) return alert("Access Denied: You do not have permission to delete pipeline records.");
    
    if (window.confirm("WARNING: Are you sure you want to permanently delete this record? This will erase their profile from the PostgreSQL database completely.")) {
      const token = localStorage.getItem('kht_token');
      try {
        const response = await fetch(`https://kht-backend.onrender.com/api/v1/souls/${idToDelete}`, {
          method: 'DELETE',
          headers: token ? { 'Authorization': `Bearer ${token}` } : {}
        });
        
        if (response.ok) {
          setSouls(souls.filter(soul => soul.id !== idToDelete));
        } else {
          const errorData = await response.json();
          alert(`Failed to delete: ${errorData.detail}`);
        }
      } catch (error) {
        alert("Server Offline: Could not reach the FastAPI database.");
      }
    }
  };

  const advanceStatus = async (id, currentStatus) => {
    const currentIndex = PIPELINE_STAGES.indexOf(currentStatus);
    const soul = souls.find(s => s.id === id);
    const token = localStorage.getItem('kht_token');
    
    if (currentStatus === "Pending") {
      const payload = {
        ...soul,
        status: "First-Time Visitor"
      };
      
      try {
        const res = await fetch(`https://kht-backend.onrender.com/api/v1/souls/${id}`, {
          method: 'PUT', 
          headers: { 
            'Content-Type': 'application/json',
            'Authorization': token ? `Bearer ${token}` : ''
          }, 
          body: JSON.stringify(payload)
        });
        if (res.ok) {
          fetchData();
          if (pendingSouls === 1) setFilterStatus('All');
        }
        else alert("Failed to approve soul in database.");
      } catch (err) { alert("Server error."); }
    }
    else if (currentIndex < PIPELINE_STAGES.length - 1) {
      const newStatus = PIPELINE_STAGES[currentIndex + 1];
      const payload = {
        avatar: soul.avatar,
        title: soul.title || null,
        first_name: soul.firstName,
        last_name: soul.lastName,
        gender: soul.gender,
        phone: soul.phone,
        whatsapp: soul.whatsapp || null,
        email: soul.email || null,
        employment_status: soul.employmentStatus || null,
        work_school_location: soul.workSchoolLocation || null,
        location: soul.location || null,
        work: soul.work || null,
        sponsor: soul.sponsor,
        date: soul.date,
        status: newStatus,
        attendance_count: soul.attendanceCount + 1
      };
      
      try {
        const res = await fetch(`https://kht-backend.onrender.com/api/v1/souls/${id}`, {
          method: 'PUT', 
          headers: { 
            'Content-Type': 'application/json',
            'Authorization': token ? `Bearer ${token}` : ''
          }, 
          body: JSON.stringify(payload)
        });
        if (res.ok) fetchData();
        else alert("Failed to update status in database.");
      } catch (err) { alert("Server error."); }
    } 
    else if (currentStatus === "Ready for Integration") {
      if (window.confirm(`MIGRATION PROTOCOL: Are you sure you want to officially integrate ${soul.firstName} ${soul.lastName} into the main Member Directory?`)) {
        
        const memberPayload = {
          avatar: soul.avatar,
          title: soul.title || null,
          first_name: soul.firstName,
          last_name: soul.lastName,
          gender: soul.gender,
          phone: soul.phone,
          whatsapp: soul.whatsapp || null,
          email: soul.email || null,
          employment_status: soul.employmentStatus || null,
          work_school_location: soul.workSchoolLocation || null,
          role: "Member",
          cohort: "PCI-KHT Obuasi",
          status: "Active"
        };
        
        try {
           const postRes = await fetch('https://kht-backend.onrender.com/api/v1/members', {
             method: 'POST', 
             headers: { 
               'Content-Type': 'application/json',
               'Authorization': token ? `Bearer ${token}` : ''
             }, 
             body: JSON.stringify(memberPayload)
           });
           
           if (!postRes.ok) {
              const errorData = await postRes.json();
              return alert(`Failed to migrate. They might already exist in the Member Directory: ${errorData.detail}`);
           }
           
           await fetch(`https://kht-backend.onrender.com/api/v1/souls/${id}`, {
             method: 'DELETE',
             headers: token ? { 'Authorization': `Bearer ${token}` } : {}
           });
           
           fetchData();
           alert(`SUCCESS: ${soul.firstName} has been officially transferred to the Member Directory and removed from the pipeline!`);
        } catch (err) {
           alert("Server error during migration sequence.");
        }
      }
    }
  };

  const regressStatus = async (id, currentStatus) => {
    const currentIndex = PIPELINE_STAGES.indexOf(currentStatus);
    const soul = souls.find(s => s.id === id);
    const token = localStorage.getItem('kht_token');
    
    if (currentIndex > 0) {
      const newStatus = PIPELINE_STAGES[currentIndex - 1];
      const payload = {
        avatar: soul.avatar,
        title: soul.title || null,
        first_name: soul.firstName,
        last_name: soul.lastName,
        gender: soul.gender,
        phone: soul.phone,
        whatsapp: soul.whatsapp || null,
        email: soul.email || null,
        employment_status: soul.employmentStatus || null,
        work_school_location: soul.workSchoolLocation || null,
        location: soul.location || null,
        work: soul.work || null,
        sponsor: soul.sponsor,
        date: soul.date,
        status: newStatus,
        attendance_count: Math.max(0, soul.attendanceCount - 1)
      };
      
      try {
        const res = await fetch(`https://kht-backend.onrender.com/api/v1/souls/${id}`, {
          method: 'PUT', 
          headers: { 
            'Content-Type': 'application/json',
            'Authorization': token ? `Bearer ${token}` : ''
          }, 
          body: JSON.stringify(payload)
        });
        if (res.ok) fetchData();
        else alert("Failed to reverse status in database.");
      } catch (err) { alert("Server error."); }
    }
  };


  const openProfile = (soul) => {
    setSelectedSoul(soul);
    setPreviewImage(soul.avatar || null);
    setShowProfileModal(true);
  };

  const downloadQRCode = async () => {
    try {
      const response = await fetch(qrImageUrl);
      if (!response.ok) throw new Error("Network response was not ok");
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `KingdomHill_Evangelism_QR.png`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);
    } catch (err) {
      alert("Browser blocked direct download. The QR image will open in a new tab; simply right-click or long-press to save it.");
      window.open(qrImageUrl, '_blank');
    }
  };

  const getStatusBadge = (status) => {
    switch (status) {
      case 'First-Time Visitor': return 'bg-pink-100 text-pink-700 border-pink-200';
      case 'New Soul': return 'bg-orange-100 text-orange-700 border-orange-200';
      case 'Integration Class': return 'bg-purple-100 text-purple-700 border-purple-200';
      case 'Ready for Integration': return 'bg-emerald-100 text-emerald-800 border-emerald-300 font-black';
      case 'Integrated': return 'bg-slate-800 text-white border-slate-900 font-black';
      case 'Pending': return 'bg-orange-100 text-orange-700 border-orange-200 font-bold';
      default: return 'bg-slate-100 text-slate-700';
    }
  };

  const aiContext = {
    pageTitle: "Evangelism & Soul Winning",
    filters: { filterStatus, sortBy },
    permissions: userPermissions,
    pipelineStages: PIPELINE_STAGES,
    stats: { totalWon, firstTimers, readyToIntegrate },
    souls: processedSouls.map(s => ({ ...s, avatar: s.avatar ? "[photo]" : null }))
  };

  return (
    <div className="flex min-h-screen bg-slate-50 relative font-sans text-slate-800">
      <Sidebar />

      <div className="flex-1 min-w-0 md:min-w-[auto] p-3 pb-24 md:p-6 h-screen overflow-y-auto">
        
        <div className="flex flex-col gap-3 md:gap-0 md:flex-row md:justify-between md:items-end mb-4 border-b border-slate-200 pb-3">
          <div>
            <h1 className="text-xl font-bold text-slate-800 leading-tight">Evangelism & Soul Winning</h1>
            <p className="text-[10px] text-slate-500 uppercase tracking-widest mt-0.5">
               {isLoading ? "🔌 CONNECTING TO NEON DATABASE..." : "Track visitors from first arrival to full directory integration."}
            </p>
          </div>
          
          <div className="flex flex-wrap items-center gap-2 md:flex-nowrap md:gap-0 md:space-x-2">
            
            {pendingSouls > 0 && filterStatus !== 'Pending' && (
              <button 
                onClick={() => setFilterStatus('Pending')} 
                className="mr-2 px-3 py-1 bg-orange-100 text-orange-700 border border-orange-400 rounded text-[10px] font-bold uppercase tracking-wider animate-pulse flex items-center shadow-md hover:bg-orange-200 transition"
              >
                <span className="mr-1.5 text-xs">⚠️</span> {pendingSouls} Pending
              </button>
            )}

            <select value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)} className="px-2 py-1 bg-white border border-slate-300 text-slate-700 rounded outline-none focus:border-indigo-500 text-[10px] shadow-sm cursor-pointer font-bold uppercase tracking-wider">
              <option value="All">All Pipeline Stages</option>
              <option value="Pending" className="text-orange-600 font-bold">Pending Approvals ({pendingSouls}) ⚠️</option>
              {PIPELINE_STAGES.map(stage => <option key={stage} value={stage}>{stage}</option>)}
              <option value="Integrated">Stuck / Integrated</option>
            </select>

            <select value={sortBy} onChange={(e) => setSortBy(e.target.value)} className="px-2 py-1 bg-white border border-slate-300 text-slate-700 rounded outline-none focus:border-indigo-500 text-[10px] shadow-sm cursor-pointer font-bold uppercase tracking-wider">
              <option value="Newest">Newest First</option>
              <option value="Oldest">Oldest First</option>
            </select>

            <button onClick={() => setShowLogModal(true)} className="px-3 py-1 bg-orange-500 text-white rounded hover:bg-orange-600 transition-colors text-[10px] font-bold uppercase tracking-wider shadow-sm flex items-center">
              <span className="mr-1">🔥</span> Log Visitor/Soul
            </button>
          </div>
        </div>

        {userPermissions.canShareQR && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2 mb-4">
            <button onClick={() => setShowShareModal(true)} className="bg-white border border-slate-200 p-2 rounded shadow-sm hover:border-slate-300 transition flex items-center justify-center space-x-2">
              <span className="text-sm">🔗</span>
              <span className="text-[9px] font-bold text-slate-700 uppercase tracking-widest">Send Evangelism Link via WhatsApp</span>
            </button>
            <button onClick={() => setShowQRModal(true)} className="bg-orange-50 border border-orange-200 p-2 rounded shadow-sm hover:bg-orange-100 transition flex items-center justify-center space-x-2">
              <span className="text-sm">📱</span>
              <span className="text-[9px] font-bold text-orange-700 uppercase tracking-widest">Open Evangelism QR Code Kiosk</span>
            </button>
          </div>
        )}

        <div className="grid grid-cols-2 md:grid-cols-3 gap-3 mb-5">
          <div className="bg-white p-4 rounded shadow-sm border border-slate-200 col-span-2 md:col-span-1">
            <p className="text-[9px] font-bold text-slate-500 uppercase tracking-widest mb-1">Total Pipeline Size</p>
            <h3 className="text-xl font-bold text-slate-800">{totalWon}</h3>
          </div>
          <div className="bg-white p-4 rounded shadow-sm border border-slate-200">
            <p className="text-[9px] font-bold text-pink-500 uppercase tracking-widest mb-1">First-Time Visitors</p>
            <h3 className="text-xl font-bold text-slate-800">{firstTimers}</h3>
          </div>
          <div className="bg-white p-4 rounded shadow-sm border border-slate-200 border-b-4 border-b-emerald-500">
            <p className="text-[9px] font-bold text-emerald-500 uppercase tracking-widest mb-1">Ready for Directory</p>
            <h3 className="text-xl font-bold text-slate-800">{readyToIntegrate}</h3>
          </div>
        </div>

        <div className="bg-white rounded shadow-sm border border-slate-200 overflow-x-auto md:overflow-hidden">
          <table className="w-full text-left border-collapse min-w-[760px] md:min-w-0">
            <thead>
              <tr className="bg-slate-900 text-white text-[9px] uppercase tracking-widest">
                <th className="p-2.5 font-bold border-r border-slate-700">New Convert Details</th>
                <th className="p-2.5 font-bold border-r border-slate-700">Brought By (Evangelist)</th>
                <th className="p-2.5 font-bold border-r border-slate-700 text-center">Integration Status</th>
                <th className="p-2.5 font-bold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="text-[11px] divide-y divide-slate-100">
              {isLoading ? (
                <tr><td colSpan="4" className="p-12 text-center text-slate-500 text-xs font-bold uppercase tracking-widest"><span className="animate-pulse">Loading Live Cloud Data...</span></td></tr>
              ) : processedSouls.map((soul) => (
                <tr key={soul.id} className={`transition-colors group ${soul.status === 'Pending' ? 'bg-orange-50/50 hover:bg-orange-50' : 'hover:bg-slate-50'}`}>
                  <td className="p-2.5 flex items-center border-r border-slate-100">
                    <div onClick={() => { if (soul.avatar) setLargePreviewSrc(soul.avatar); }} className={`h-7 w-7 rounded-full bg-orange-100 text-orange-600 flex items-center justify-center font-bold mr-2 text-[10px] overflow-hidden ${soul.avatar ? 'cursor-zoom-in hover:opacity-80 transition' : ''}`}>
                      {soul.avatar ? <img src={soul.avatar} alt="avatar" className="h-full w-full object-cover" /> : soul?.firstName?.charAt(0) || "👤"}
                    </div>
                    <div>
                      <div className="font-bold text-slate-800 leading-tight">
                        {soul.title ? `${soul.title} ` : ''}{soul.firstName} {soul.lastName}
                        {soul.status === 'Pending' && <span className="ml-2 px-1 py-0.5 bg-orange-100 text-orange-700 rounded text-[7px] uppercase tracking-widest border border-orange-200">Awaiting Approval</span>}
                      </div>
                      <div className="text-[9px] text-slate-500 font-medium mt-0.5">{soul.gender} • {soul.phone}</div>
                    </div>
                  </td>
                  <td className="p-2.5 border-r border-slate-100">
                    <span className="flex items-center">
                      <span className="text-slate-400 mr-1.5 text-sm">👥</span>
                      <div>
                        <div className="font-bold text-indigo-700">{soul.sponsor}</div>
                        <div className="text-[8px] text-slate-400 uppercase tracking-widest mt-0.5">Date Won: {soul.date}</div>
                      </div>
                    </span>
                  </td>
                  <td className="p-2.5 text-center border-r border-slate-100">
                    <div className="flex flex-col items-center space-y-1">
                      <span className={`px-2 py-0.5 rounded text-[8px] font-bold uppercase tracking-widest border shadow-sm ${getStatusBadge(soul.status)}`}>
                        {soul.status}
                      </span>
                      <div className="text-[8px] text-slate-400 font-bold tracking-widest">
                        ATTENDANCE: <span className="text-slate-700">{soul.attendanceCount}</span>
                      </div>
                    </div>
                  </td>
                  <td className="p-2.5 text-right">
                    <div className="flex items-center justify-end space-x-2">
                      {soul.status === 'Pending' ? (
                        <>
                          <button onClick={() => advanceStatus(soul.id, soul.status)} className="text-emerald-700 bg-emerald-100 hover:bg-emerald-200 px-2 py-1 rounded border border-emerald-300 font-bold text-[9px] uppercase tracking-wider transition-colors shadow-sm">Approve</button>
                          <button onClick={() => handleDelete(soul.id)} className="text-red-400 hover:text-red-600 font-bold text-[9px] uppercase tracking-wider transition-colors px-2 py-1">Reject</button>
                        </>
                      ) : (
                        <>
                          <button onClick={() => openProfile(soul)} className="text-slate-500 hover:text-indigo-600 font-bold text-[9px] uppercase tracking-wider transition-colors">
                            Profile
                          </button>
                          
                          {soul.status !== 'First-Time Visitor' && soul.status !== 'Integrated' && (
                            <button onClick={() => regressStatus(soul.id, soul.status)} className="px-2 py-1 bg-slate-50 text-slate-500 border border-slate-200 rounded text-[8px] font-bold uppercase tracking-widest hover:bg-slate-100 transition shadow-sm">
                              Reverse
                            </button>
                          )}

                          {soul.status !== 'Ready for Integration' && soul.status !== 'Integrated' && (
                            <button onClick={() => advanceStatus(soul.id, soul.status)} className="px-2 py-1 bg-indigo-50 text-indigo-700 border border-indigo-200 rounded text-[8px] font-bold uppercase tracking-widest hover:bg-indigo-100 transition shadow-sm">
                              Advance
                            </button>
                          )}
                          
                          {soul.status === 'Ready for Integration' && (
                            <button onClick={() => advanceStatus(soul.id, soul.status)} className="px-2 py-1 bg-emerald-600 text-white border border-emerald-700 rounded text-[8px] font-bold uppercase tracking-widest hover:bg-emerald-700 transition shadow-sm animate-pulse">
                              Integrate
                            </button>
                          )}
                          
                          {userPermissions.canDelete && (
                            <button onClick={() => handleDelete(soul.id)} className={`font-bold text-[9px] uppercase tracking-wider transition-colors ${soul.status === 'Integrated' ? 'text-red-500 px-2 py-1 bg-red-50 border border-red-200 rounded shadow-sm' : 'text-red-400 hover:text-red-600 opacity-0 group-hover:opacity-100'}`}>
                              Delete
                            </button>
                          )}
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
              {!isLoading && processedSouls.length === 0 && (
                <tr><td colSpan="4" className="p-6 text-center text-slate-500 text-xs">No records found in this stage.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <FloatingAI pageKey="soul-winning" aiContext={aiContext} />

      {/* --- GLOBAL SHARE LINK MODAL --- */}
      {showShareModal && userPermissions.canShareQR && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-sm overflow-hidden border border-slate-200 animate-slide-in-right">
            <div className="bg-slate-900 p-3 flex justify-between items-center text-white">
              <h3 className="font-bold text-xs uppercase tracking-wider flex items-center">
                <span className="mr-2">🔗</span> Share Evangelism Link
              </h3>
              <button onClick={() => setShowShareModal(false)} className="text-slate-400 hover:text-white text-lg">✕</button>
            </div>
            <div className="p-5">
              <p className="text-[11px] text-slate-600 mb-4 leading-relaxed">Evangelists can send this link via WhatsApp. When a convert fills it out, their details are instantly added to your Soul Winning database.</p>
              <div className="flex items-center bg-slate-50 border border-slate-300 rounded p-1 mb-5">
                <input type="text" readOnly value={registrationUrl} className="bg-transparent flex-1 text-[10px] text-slate-600 outline-none px-2 font-mono" />
                <button onClick={() => handleCopy(registrationUrl, 'globalShare')} className={`${linkCopied === 'globalShare' ? 'bg-green-500' : 'bg-slate-800'} text-white px-2 py-1.5 rounded text-[9px] font-bold hover:bg-slate-700 transition uppercase tracking-wider shadow-sm`}>
                  {linkCopied === 'globalShare' ? '✓ Copied' : 'Copy'}
                </button>
              </div>
              <button onClick={() => window.open(`https://wa.me/?text=${encodeURIComponent(`Hi! We are so glad to connect with you. Please fill out your details here to stay connected to Kingdom Hill Temple: ${registrationUrl}`)}`, '_blank')} className="w-full bg-green-500 hover:bg-green-600 text-white py-2 rounded text-[10px] font-bold uppercase tracking-widest transition flex justify-center items-center shadow-sm">
                <span className="mr-2">💬</span> FORWARD VIA WHATSAPP
              </button>
            </div>
          </div>
        </div>
      )}

      {/* --- GLOBAL QR CODE KIOSK MODAL --- */}
      {showQRModal && userPermissions.canShareQR && (
        <div className="fixed inset-0 bg-slate-900/80 backdrop-blur-sm z-[80] flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-lg overflow-hidden border-4 border-orange-500 flex flex-col max-h-[90vh]">
            <div className="bg-orange-500 p-5 text-center text-white relative">
              <h2 className="text-xl font-bold tracking-wider">Kingdom Hill</h2>
              <p className="text-orange-100 text-[9px] uppercase tracking-widest mt-1">Evangelism Connect Kiosk</p>
              <button onClick={() => setShowQRModal(false)} className="absolute top-3 right-4 text-orange-100 hover:text-white text-lg font-bold">✕</button>
            </div>
            
            <div className="p-6 flex flex-col items-center text-center overflow-y-auto flex-1">
              <p className="text-slate-800 font-bold text-lg mb-1">Let's Connect!</p>
              <p className="text-slate-500 text-[11px] mb-5">Scan this code with your phone to register your details instantly.</p>
              
              <div className="bg-white p-3 rounded-xl border border-slate-200 shadow-inner mb-5 relative group">
                <img src={qrImageUrl} alt="Evangelism QR Code" className="w-56 h-56 mx-auto" crossOrigin="anonymous" />
                <div className="absolute inset-0 bg-black/60 rounded-xl opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                  <button onClick={downloadQRCode} className="bg-orange-500 hover:bg-orange-600 text-white px-4 py-2 rounded-lg font-bold text-xs uppercase tracking-wider flex items-center shadow-lg transform transition hover:scale-105">
                    <span className="mr-2">📥</span> Download Print File
                  </button>
                </div>
              </div>

              <div className="w-full bg-slate-50 p-4 rounded-lg border border-slate-200 mb-2">
                <div className="flex justify-between items-center mb-2">
                  <p className="text-[9px] font-bold text-slate-500 uppercase tracking-widest">Or manually share link:</p>
                </div>
                <div className="flex items-center bg-white border border-slate-300 rounded p-1">
                  <input type="text" readOnly value={registrationUrl} className="bg-transparent flex-1 text-[9px] text-slate-500 outline-none px-2 font-mono" />
                  <button onClick={() => handleCopy(registrationUrl, 'qrShare')} className={`${linkCopied === 'qrShare' ? 'bg-green-500' : 'bg-slate-800'} text-white px-2 py-1 rounded text-[9px] font-bold hover:bg-slate-700 transition uppercase tracking-wider shadow-sm`}>
                    {linkCopied === 'qrShare' ? '✓ Copied' : 'Copy'}
                  </button>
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

      {/* --- LOG NEW SOUL MODAL (MANUAL ADMIN ENTRY) --- */}
      {showLogModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-md overflow-hidden border border-slate-200 animate-slide-in-right">
            <div className="bg-orange-500 p-4 flex justify-between items-center text-white">
              <div>
                <h3 className="font-bold text-xs uppercase tracking-wider">Log First-Time Visitor</h3>
                <p className="text-[9px] text-orange-100 mt-0.5">Add a new person to the evangelism pipeline.</p>
              </div>
              <button onClick={() => setShowLogModal(false)} className="text-orange-200 hover:text-white text-lg">✕</button>
            </div>
            
            <form onSubmit={handleLogSoul} className="p-5 overflow-y-auto max-h-[70vh]">
              <div className="grid grid-cols-3 gap-2 mb-3">
                <div className="col-span-1">
                  <label className="block text-[9px] font-bold text-slate-500 uppercase mb-1">Title</label>
                  <select name="title" className="w-full border border-slate-300 rounded p-1.5 text-[11px] text-slate-700 focus:border-orange-500 focus:outline-none bg-white">
                    <option value="">None</option>
                    {TITLES.map(t => <option key={t} value={t}>{t}</option>)}
                  </select>
                </div>
                <div className="col-span-1"><label className="block text-[9px] font-bold text-slate-500 uppercase mb-1">First Name</label><input required name="firstName" type="text" className="w-full border border-slate-300 rounded p-1.5 text-[11px] text-slate-700 focus:border-orange-500 focus:outline-none" /></div>
                <div className="col-span-1"><label className="block text-[9px] font-bold text-slate-500 uppercase mb-1">Last Name</label><input required name="lastName" type="text" className="w-full border border-slate-300 rounded p-1.5 text-[11px] text-slate-700 focus:border-orange-500 focus:outline-none" /></div>
              </div>
              <div className="grid grid-cols-2 gap-2 mb-3">
                <div>
                  <label className="block text-[9px] font-bold text-slate-500 uppercase mb-1">Gender</label>
                  <select name="gender" defaultValue="Male" className="w-full border border-slate-300 rounded p-1.5 text-[11px] text-slate-700 focus:border-orange-500 focus:outline-none bg-white">
                    <option>Male</option><option>Female</option>
                  </select>
                </div>
                <div><label className="block text-[9px] font-bold text-slate-500 uppercase mb-1">Phone Number</label><input required name="phone" type="text" className="w-full border border-slate-300 rounded p-1.5 text-[11px] text-slate-700 focus:border-orange-500 focus:outline-none" /></div>
              </div>
              <div className="grid grid-cols-2 gap-2 mb-3">
                <div><label className="block text-[9px] font-bold text-green-600 uppercase mb-1">WhatsApp</label><input name="whatsapp" type="text" className="w-full border border-green-300 rounded p-1.5 text-[11px] text-slate-700 focus:border-green-500 focus:outline-none bg-green-50/30" /></div>
                <div><label className="block text-[9px] font-bold text-slate-500 uppercase mb-1">Email Address</label><input name="email" type="email" className="w-full border border-slate-300 rounded p-1.5 text-[11px] text-slate-700 focus:border-orange-500 focus:outline-none" /></div>
              </div>
              
              <div className="grid grid-cols-2 gap-2 bg-slate-50 p-2 rounded border border-slate-100 mb-3">
                <div>
                  <label className="block text-[9px] font-bold text-slate-500 uppercase mb-1">Status (Optional)</label>
                  <select name="employmentStatus" className="w-full border border-slate-300 rounded p-1.5 text-[11px] text-slate-700 focus:border-orange-500 focus:outline-none bg-white">
                    <option value="">Select...</option>
                    {EMPLOYMENT_STATUS.map(s => <option key={s} value={s}>{s}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-[9px] font-bold text-slate-500 uppercase mb-1">Work/School Name</label>
                  <input name="workSchoolLocation" type="text" placeholder="e.g., KNUST" className="w-full border border-slate-300 rounded p-1.5 text-[11px] text-slate-700 focus:border-orange-500 focus:outline-none" />
                </div>
              </div>

              <div className="mb-3">
                <label className="block text-[9px] font-bold text-slate-500 uppercase mb-1">Residential Address</label>
                <input required name="location" type="text" className="w-full border border-slate-300 rounded p-1.5 text-[11px] text-slate-700 focus:border-orange-500 focus:outline-none" />
              </div>
              <div className="border-t border-slate-100 pt-3 mt-1 mb-4">
                <label className="block text-[9px] font-bold text-indigo-600 uppercase mb-1">Brought By (Evangelist / Member) - Optional</label>
                <input name="sponsor" type="text" className="w-full border border-indigo-200 bg-indigo-50/30 rounded p-1.5 text-[11px] text-slate-700 focus:border-indigo-500 focus:outline-none" />
              </div>
              <div className="pt-2 flex justify-end space-x-2 border-t border-slate-100">
                <button type="button" onClick={() => setShowLogModal(false)} className="px-3 py-1.5 bg-white border border-slate-300 text-slate-700 rounded hover:bg-slate-50 transition text-[9px] font-bold uppercase tracking-wider">Cancel</button>
                <button type="submit" className="px-3 py-1.5 bg-orange-500 text-white rounded hover:bg-orange-600 transition text-[9px] font-bold uppercase tracking-wider shadow-sm">Save to Pipeline</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* --- SHARE SPECIFIC SOUL PROFILE MODAL --- */}
      {showShareProfileModal && selectedSoul && userPermissions.canShareQR && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[70] flex items-center justify-center p-4">
          <div className="bg-white rounded shadow-2xl w-full max-w-sm overflow-hidden border border-slate-200">
            <div className="bg-slate-900 p-3 flex justify-between items-center text-white">
              <h3 className="font-bold text-xs uppercase tracking-wider">Share Profile Links</h3>
              <button onClick={() => setShowShareProfileModal(false)} className="text-slate-400 hover:text-white">✕</button>
            </div>
            <div className="p-4 space-y-4">
              <div>
                <label className="block text-[9px] font-bold text-slate-500 uppercase mb-1">Read-Only View Link</label>
                <div className="flex items-center bg-slate-50 border border-slate-300 rounded p-1">
                  <input type="text" readOnly value={`${window.location.origin}/profile/KHT-SOUL-${String(selectedSoul.id).substring(0,4)}?mode=view`} className="bg-transparent flex-1 text-[10px] text-slate-600 outline-none px-2 font-mono" />
                  <button onClick={() => handleCopy(`${window.location.origin}/profile/KHT-SOUL-${String(selectedSoul.id).substring(0,4)}?mode=view`, 'readonly')} className={`${linkCopied === 'readonly' ? 'bg-green-500' : 'bg-slate-800'} text-white px-2 py-1 rounded text-[9px] font-bold hover:bg-slate-700 transition uppercase tracking-wider shadow-sm`}>
                    {linkCopied === 'readonly' ? '✓ Copied' : 'Copy'}
                  </button>
                </div>
              </div>
              <div className="pt-2 border-t border-slate-100">
                <label className="block text-[9px] font-bold text-orange-600 uppercase mb-1">Editable Update Link</label>
                <div className="flex items-center bg-orange-50 border border-orange-200 rounded p-1">
                  <input type="text" readOnly value={`${window.location.origin}/profile/KHT-SOUL-${String(selectedSoul.id).substring(0,4)}?mode=edit`} className="bg-transparent flex-1 text-[10px] text-orange-700 outline-none px-2 font-mono" />
                  <button onClick={() => handleCopy(`${window.location.origin}/profile/KHT-SOUL-${String(selectedSoul.id).substring(0,4)}?mode=edit`, 'edit')} className={`${linkCopied === 'edit' ? 'bg-green-500' : 'bg-orange-500'} text-white px-2 py-1 rounded text-[9px] font-bold hover:bg-orange-600 transition uppercase tracking-wider shadow-sm`}>
                    {linkCopied === 'edit' ? '✓ Copied' : 'Copy'}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* --- FULL VIEW / PROFILE MODAL --- */}
      {showProfileModal && selectedSoul && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex justify-end">
          <div className="bg-white w-full max-w-md h-full shadow-2xl flex flex-col animate-slide-in-right border-l border-slate-200">
            
            <div className="bg-indigo-900 p-4 flex justify-between items-center text-white">
              <div>
                <h2 className="text-sm font-bold uppercase tracking-wider">{selectedSoul.firstName} {selectedSoul.lastName}</h2>
                <p className="text-indigo-200 text-[9px] font-mono mt-0.5">ID: KHT-SOUL-{String(selectedSoul.id).substring(0,4)}</p>
              </div>
              <div className="flex items-center space-x-3">
                {userPermissions.canShareQR && (
                  <button type="button" onClick={() => setShowShareProfileModal(true)} className="text-indigo-100 hover:text-white text-[9px] font-bold uppercase tracking-wider bg-indigo-800 px-2 py-1 rounded shadow-sm">🔗 Share</button>
                )}
                <button onClick={() => setShowProfileModal(false)} className="text-indigo-200 hover:text-white text-lg">✕</button>
              </div>
            </div>

            <form onSubmit={handleUpdateSoul} className="flex-1 overflow-y-auto p-5 flex flex-col">
              
              <div className="flex items-center mb-5 border-b border-slate-100 pb-5">
                <div onClick={() => { if (previewImage) setLargePreviewSrc(previewImage); }} className={`h-14 w-14 rounded-full bg-slate-200 flex items-center justify-center text-xl font-bold text-slate-400 border-2 border-dashed border-slate-400 mr-4 overflow-hidden ${previewImage ? 'cursor-zoom-in border-solid border-indigo-400' : ''}`}>
                  {previewImage ? <img src={previewImage} alt="Profile" className="h-full w-full object-cover" /> : selectedSoul.firstName?.charAt(0)}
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
                    <select name="title" defaultValue={selectedSoul.title || ""} className="w-full border border-slate-300 rounded p-1.5 text-[11px] text-slate-700 focus:border-indigo-500 focus:outline-none bg-white">
                      <option value="">None</option>
                      {TITLES.map(t => <option key={t} value={t}>{t}</option>)}
                    </select>
                  </div>
                  <div className="col-span-1"><label className="block text-[9px] font-bold text-slate-500 uppercase mb-1">First Name</label><input required name="firstName" type="text" defaultValue={selectedSoul.firstName} className="w-full border border-slate-300 rounded p-1.5 text-[11px] text-slate-700 focus:border-indigo-500 focus:outline-none" /></div>
                  <div className="col-span-1"><label className="block text-[9px] font-bold text-slate-500 uppercase mb-1">Last Name</label><input required name="lastName" type="text" defaultValue={selectedSoul.lastName} className="w-full border border-slate-300 rounded p-1.5 text-[11px] text-slate-700 focus:border-indigo-500 focus:outline-none" /></div>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[9px] font-bold text-slate-500 uppercase mb-1">Gender</label>
                    <select name="gender" defaultValue={selectedSoul.gender || "Male"} className="w-full border border-slate-300 rounded p-1.5 text-[11px] text-slate-700 focus:border-indigo-500 focus:outline-none bg-white">
                      <option>Male</option><option>Female</option>
                    </select>
                  </div>
                  <div><label className="block text-[9px] font-bold text-slate-500 uppercase mb-1">Phone Number</label><input required name="phone" type="text" defaultValue={selectedSoul.phone} className="w-full border border-slate-300 rounded p-1.5 text-[11px] text-slate-700 focus:border-indigo-500 focus:outline-none" /></div>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div><label className="block text-[9px] font-bold text-green-600 uppercase mb-1">WhatsApp</label><input name="whatsapp" type="text" defaultValue={selectedSoul.whatsapp} className="w-full border border-green-300 rounded p-1.5 text-[11px] text-slate-700 focus:border-green-500 focus:outline-none bg-green-50/30" /></div>
                  <div><label className="block text-[9px] font-bold text-slate-500 uppercase mb-1">Email Address</label><input name="email" type="email" defaultValue={selectedSoul.email} className="w-full border border-slate-300 rounded p-1.5 text-[11px] text-slate-700 focus:border-indigo-500 focus:outline-none" /></div>
                </div>
                
                <div className="grid grid-cols-2 gap-2 bg-slate-50 p-2 rounded border border-slate-100 mt-2">
                  <div>
                    <label className="block text-[9px] font-bold text-slate-500 uppercase mb-1">Status (Optional)</label>
                    <select name="employmentStatus" defaultValue={selectedSoul.employmentStatus || ""} className="w-full border border-slate-300 rounded p-1.5 text-[11px] text-slate-700 focus:border-indigo-500 focus:outline-none bg-white">
                      <option value="">Select...</option>
                      {EMPLOYMENT_STATUS.map(s => <option key={s} value={s}>{s}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[9px] font-bold text-slate-500 uppercase mb-1">Work/School Name</label>
                    <input name="workSchoolLocation" type="text" placeholder="e.g., KNUST" defaultValue={selectedSoul.workSchoolLocation || ""} className="w-full border border-slate-300 rounded p-1.5 text-[11px] text-slate-700 focus:border-indigo-500 focus:outline-none" />
                  </div>
                </div>

                <div className="mb-3 mt-3">
                  <label className="block text-[9px] font-bold text-slate-500 uppercase mb-1">Residential Address</label>
                  <input required name="location" type="text" defaultValue={selectedSoul.location} className="w-full border border-slate-300 rounded p-1.5 text-[11px] text-slate-700 focus:border-indigo-500 focus:outline-none" />
                </div>
                <div className="border-t border-slate-100 pt-3 mt-1 mb-3">
                  <label className="block text-[9px] font-bold text-indigo-600 uppercase mb-1">Brought By (Evangelist / Member) - Optional</label>
                  <input name="sponsor" type="text" defaultValue={selectedSoul.sponsor} className="w-full border border-indigo-200 bg-indigo-50/30 rounded p-1.5 text-[11px] text-slate-700 focus:border-indigo-500 focus:outline-none" />
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100 mt-2 flex justify-end space-x-2">
                <button type="button" onClick={() => setShowProfileModal(false)} className="px-3 py-1.5 bg-white border border-slate-300 text-slate-700 rounded hover:bg-slate-50 transition text-[9px] font-bold uppercase tracking-wider">Cancel</button>
                <button type="submit" disabled={isUploading} className="px-3 py-1.5 bg-indigo-600 text-white rounded hover:bg-indigo-700 transition text-[9px] font-bold uppercase tracking-wider shadow-sm disabled:opacity-50">Save Profile</button>
              </div>
            </form>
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

export default SoulWinning;