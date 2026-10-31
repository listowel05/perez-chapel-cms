import { useState, useRef, useEffect } from 'react';
import Sidebar from '../components/Sidebar';
import FloatingAI from '../components/FloatingAI';

function MemberDirectory() {
  const [showInviteModal, setShowInviteModal] = useState(false);
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [showShareProfileModal, setShowShareProfileModal] = useState(false);
  const [showQRModal, setShowQRModal] = useState(false);
  const [selectedMember, setSelectedMember] = useState(null);
  
  const [linkCopied, setLinkCopied] = useState(''); 
  const [previewImage, setPreviewImage] = useState(null);
  const [largePreviewSrc, setLargePreviewSrc] = useState(null); 
  const [isUploading, setIsUploading] = useState(false); 
  const [filterType, setFilterType] = useState('All');
  const fileInputRef = useRef(null);

  const [selectedCohortOption, setSelectedCohortOption] = useState("PCI-KHT Obuasi");

  // --- 🔒 RBAC SECURITY ENGINE ---
  const [userPermissions, setUserPermissions] = useState({ canDelete: false, canShareQR: false, canEditOthers: false });
  
  useEffect(() => {
    const session = JSON.parse(localStorage.getItem('kht_active_session')) || { role: "Member" };
    const allPerms = JSON.parse(localStorage.getItem('kht_permissions_db_v5')) || {};
    const perms = allPerms[session.role] || { canDelete: false, canShareQR: false, canEditOthers: false };
    setUserPermissions(perms);
  }, []);

  const registrationUrl = `${window.location.origin}/join/directory`;
  const qrImageUrl = `https://quickchart.io/qr?text=${encodeURIComponent(registrationUrl)}&size=500&margin=2`;

  const [members, setMembers] = useState([]);
  const [isLoading, setIsLoading] = useState(true);

  // --- 🛡️ JWT SECURED FETCH ---
  const fetchMembers = async () => {
    const token = localStorage.getItem('kht_token');
    try {
      const response = await fetch('https://kht-backend.onrender.com/api/v1/members', {
        headers: token ? { 'Authorization': `Bearer ${token}` } : {}
      });
      if (response.ok) {
        const data = await response.json();
        const formattedData = data.map(m => ({
          ...m,
          departments: m.departments ? m.departments.split(',') : [],
          avatar: m.avatar || null,
          title: m.title || "",
          firstName: m.first_name, 
          lastName: m.last_name,
          employmentStatus: m.employment_status || "",
          workSchoolLocation: m.work_school_location || "",
          status: m.status || "Active" // Ensure status exists
        }));
        setMembers(formattedData);
      }
    } catch (error) {
      console.error("Failed to connect to FastAPI Backend:", error);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchMembers();
  }, []);

  const getFellowship = (gender, depts = []) => {
    if (depts.includes('Youths')) return 'Youths';
    return gender === 'Male' ? 'Men Fellowship' : 'Women Fellowship';
  };

  // --- STATS (ONLY COUNT ACTIVE MEMBERS) ---
  const activeMembers = members.filter(m => m.status !== 'Pending');
  const pendingMembers = members.filter(m => m.status === 'Pending');
  
  const totalMembers = activeMembers.length;
  const headPastors = activeMembers.filter(m => m.role === 'Head Pastor').length;
  const elders = activeMembers.filter(m => m.role === 'Elder').length;
  const regularMembers = activeMembers.filter(m => m.role === 'Member').length;
  const workforce = activeMembers.filter(m => m.departments && m.departments.length > 0 || ['Staff', 'Worker', 'Deacons', 'Deaconess'].includes(m.role)).length;

  // --- FILTERING LOGIC ---
  const filteredMembers = filterType === 'Pending' 
    ? pendingMembers 
    : activeMembers.filter(m => {
        if (filterType === 'All') return true;
        const fellowship = getFellowship(m.gender, m.departments);
        return m.role === filterType || (m.departments && m.departments.includes(filterType)) || fellowship === filterType;
      });

  const handleCopy = (text, id) => {
    navigator.clipboard.writeText(text);
    setLinkCopied(id);
    setTimeout(() => setLinkCopied(''), 2000);
  };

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

  // --- APPROVE PENDING MEMBER ---
  const handleApprove = async (memberToApprove) => {
    if (!window.confirm(`Approve ${memberToApprove.firstName} ${memberToApprove.lastName} and add them to the official directory?`)) return;

    const token = localStorage.getItem('kht_token');
    
    // We send back the exact same data, but flip status to "Active"
    const payload = {
      avatar: memberToApprove.avatar,
      title: memberToApprove.title,
      first_name: memberToApprove.firstName,
      last_name: memberToApprove.lastName,
      gender: memberToApprove.gender,
      phone: memberToApprove.phone,
      whatsapp: memberToApprove.whatsapp,
      email: memberToApprove.email,
      employment_status: memberToApprove.employmentStatus,
      work_school_location: memberToApprove.workSchoolLocation,
      location: memberToApprove.location,
      departments: memberToApprove.departments.join(','),
      role: memberToApprove.role,
      cohort: memberToApprove.cohort,
      status: "Active" // <-- The Upgrade
    };

    try {
      const response = await fetch(`https://kht-backend.onrender.com/api/v1/members/${memberToApprove.id}`, {
        method: 'PUT',
        headers: { 
          'Content-Type': 'application/json',
          'Authorization': token ? `Bearer ${token}` : ''
        },
        body: JSON.stringify(payload)
      });

      if (response.ok) {
        fetchMembers(); // Refresh to move them out of pending
        // If they just approved the last one, switch back to 'All'
        if (pendingMembers.length === 1 && filterType === 'Pending') {
          setFilterType('All');
        }
      } else {
        alert("Failed to approve member.");
      }
    } catch (error) {
      alert("Server Offline: Could not reach the FastAPI database.");
    }
  };

  // --- 🛡️ JWT SECURED DELETE ---
  const handleDelete = async (idToDelete, isReject = false) => {
    if (!userPermissions.canDelete && !isReject) return alert("Access Denied.");
    
    const msg = isReject 
      ? "Reject and delete this pending registration?" 
      : "WARNING: Are you sure you want to permanently delete this member?";
      
    if (window.confirm(msg)) {
      const token = localStorage.getItem('kht_token');
      try {
        const response = await fetch(`https://kht-backend.onrender.com/api/v1/members/${idToDelete}`, {
          method: 'DELETE',
          headers: token ? { 'Authorization': `Bearer ${token}` } : {}
        });
        
        if (response.ok) {
          setMembers(members.filter(member => member.id !== idToDelete));
          if (isReject && pendingMembers.length === 1 && filterType === 'Pending') {
             setFilterType('All');
          }
        } else {
          const errorData = await response.json();
          alert(`Failed to delete: ${errorData.detail}`);
        }
      } catch (error) {
        alert("Server Offline: Could not reach the FastAPI database.");
      }
    }
  };

  const openProfile = (member) => {
    setSelectedMember(member);
    setPreviewImage(member.avatar || null);
    setSelectedCohortOption(member.cohort || "PCI-KHT Obuasi"); 
    setShowProfileModal(true);
  };

  const openAddMember = () => {
    setSelectedMember(null);
    setPreviewImage(null);
    setSelectedCohortOption("PCI-KHT Obuasi"); 
    setShowProfileModal(true);
  };

  const saveProfile = async (e) => {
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

    const isDuplicate = activeMembers.some(m => {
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
       if (newCohort === "Eagle's Arena") {
         const confirmMigration = window.confirm("MIGRATION WARNING: You are moving this physical member exclusively to the Online Network (Eagle's Arena). Their data will sync, but they will no longer be classified as a physical attendee. Proceed?");
         if (!confirmMigration) return;
       } else if (newCohort === "Both (Dual Member)") {
         const confirmDual = window.confirm("DUAL ENROLLMENT: You are upgrading this member to Dual Status. Their profile will be automatically cloned and synced with the Eagle's Arena database. Proceed?");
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
      location: form.get("location") || null, 
      departments: selectedDepartments || null, 
      role: form.get("role"), 
      cohort: newCohort,
      status: "Active" // Admin saves are always Active
    };

    const token = localStorage.getItem('kht_token');

    if (selectedMember) {
      try {
        const response = await fetch(`https://kht-backend.onrender.com/api/v1/members/${selectedMember.id}`, {
          method: 'PUT',
          headers: { 
            'Content-Type': 'application/json',
            'Authorization': token ? `Bearer ${token}` : ''
          },
          body: JSON.stringify(payload)
        });

        if (response.ok) {
          fetchMembers(); 
          setShowProfileModal(false);
        } else {
          const errorData = await response.json();
          const errorMsg = typeof errorData.detail === 'string' ? errorData.detail : JSON.stringify(errorData.detail);
          alert(`Database Error: ${errorMsg}`);
        }
      } catch (error) {
        alert("Server Offline: Could not reach the FastAPI database.");
      }
    } else {
      try {
        const response = await fetch('https://kht-backend.onrender.com/api/v1/members', {
          method: 'POST',
          headers: { 
            'Content-Type': 'application/json',
            'Authorization': token ? `Bearer ${token}` : ''
          },
          body: JSON.stringify(payload)
        });

        if (response.ok) {
          fetchMembers(); 
          setShowProfileModal(false);
        } else {
          const errorData = await response.json();
          const errorMsg = typeof errorData.detail === 'string' ? errorData.detail : JSON.stringify(errorData.detail);
          alert(`Database Error: ${errorMsg}`);
        }
      } catch (error) {
        alert("Server Offline: Could not reach the FastAPI database.");
      }
    }
  };

  const downloadQRCode = async () => {
    try {
      const response = await fetch(qrImageUrl);
      if (!response.ok) throw new Error("Network response was not ok");
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `KingdomHill_Directory_QR.png`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } catch (err) {
      alert("Browser blocked direct download. The QR image will open in a new tab; simply right-click or long-press to save it.");
      window.open(qrImageUrl, '_blank');
    }
  };

  const getRoleBadge = (role) => {
    switch (role) {
      case 'Head Pastor': return 'bg-yellow-100 text-yellow-800 border border-yellow-300';
      case 'Staff': return 'bg-red-100 text-red-700 border border-red-200';
      case 'Elder': return 'bg-slate-800 text-white border border-slate-900';
      case 'Deacons':
      case 'Deaconess': return 'bg-teal-100 text-teal-700 border border-teal-200';
      case 'Worker': return 'bg-purple-100 text-purple-700 border border-purple-200';
      default: return 'bg-slate-100 text-slate-600 border border-slate-200';
    }
  };

  const TITLES = ["Mr.", "Mrs.", "Miss.", "Dr.", "Prof.", "Rev.", "Pastor", "Minister", "Prophet", "Evangelist", "Apostle"];
  const EMPLOYMENT_STATUS = ["Employed", "Self-Employed", "Student", "Unemployed", "Retired"];
  const HIERARCHY_ROLES = ["Head Pastor", "Elder", "Deacons", "Deaconess", "Staff", "Worker", "Member"];
  const DEPARTMENTS = ["Media", "Usher", "Instrumentalist", "KHT Choir", "Prayer Warrior", "Youths"];

  const aiContext = {
    pageTitle: "Member Directory",
    activeFilter: filterType,
    permissions: userPermissions,
    stats: { totalMembers, headPastors, elders, regularMembers, workforce, showingNow: filteredMembers.length },
    members: filteredMembers.map(m => ({ ...m, avatar: m.avatar ? "[photo]" : null }))
  };

  return (
    <div className="flex min-h-screen bg-slate-50 relative font-sans text-slate-800">
      <Sidebar />

      <div className="flex-1 min-w-0 md:min-w-[auto] p-3 pb-24 md:p-6 h-screen overflow-y-auto">
        
        <div className="flex flex-col gap-3 md:gap-0 md:flex-row md:justify-between md:items-end mb-4 border-b border-slate-200 pb-3">
          <div>
            <h1 className="text-xl font-bold text-slate-800 leading-tight">Member Directory</h1>
            <p className="text-[10px] text-slate-500 uppercase tracking-widest mt-0.5">
               {isLoading ? "🔌 CONNECTING TO NEON DATABASE..." : "PHYSICAL CONGREGATION MANAGEMENT"}
            </p>
          </div>
          
          <div className="flex flex-wrap items-center gap-2 md:flex-nowrap md:gap-0 md:space-x-2">
            
            {/* THE NEW BLINKING ALERT BUTTON */}
            {pendingMembers.length > 0 && filterType !== 'Pending' && (
              <button 
                onClick={() => setFilterType('Pending')} 
                className="mr-2 px-3 py-1 bg-orange-100 text-orange-700 border border-orange-400 rounded text-[10px] font-bold uppercase tracking-wider animate-pulse flex items-center shadow-md hover:bg-orange-200 transition"
              >
                <span className="mr-1.5 text-xs">⚠️</span> {pendingMembers.length} Pending
              </button>
            )}

            <div className={`text-[10px] font-bold text-slate-500 uppercase tracking-widest mr-2 bg-white px-3 py-1 border rounded shadow-sm ${pendingMembers.length > 0 && filterType !== 'Pending' ? 'border-orange-200' : 'border-slate-200'}`}>
              {filterType === 'All' ? 'Total Size' : filterType === 'Pending' ? 'Pending' : 'Category Size'}: <strong className="text-indigo-600 text-xs ml-1">{filteredMembers.length}</strong>
            </div>

            <select value={filterType} onChange={(e) => setFilterType(e.target.value)} className="px-2 py-1 bg-white border border-slate-300 text-slate-700 rounded outline-none focus:border-indigo-500 text-[10px] shadow-sm cursor-pointer font-bold uppercase tracking-wider">
              <option value="All">All Active Members</option>
              
              <option value="Pending" className="text-orange-600 font-bold">Pending Approvals ({pendingMembers.length}) ⚠️</option>
              
              <optgroup label="Hierarchy & Leadership">
                {HIERARCHY_ROLES.map(r => <option key={r} value={r}>{r}</option>)}
              </optgroup>
              <optgroup label="Departments">
                {DEPARTMENTS.filter(d => d !== 'Youths').map(d => <option key={d} value={d}>{d}</option>)}
              </optgroup>
              <optgroup label="Fellowships">
                <option value="Youths">Youths</option>
                <option value="Women Fellowship">Women Fellowship</option>
                <option value="Men Fellowship">Men Fellowship</option>
              </optgroup>
            </select>
            
            {userPermissions.canShareQR && (
              <>
                <button onClick={() => setShowInviteModal(true)} className="px-3 py-1 bg-white border border-slate-300 text-slate-700 rounded hover:bg-slate-50 transition-colors text-[10px] font-bold uppercase tracking-wider shadow-sm flex items-center">
                  <span className="mr-1">🔗</span> Share Link
                </button>
                <button onClick={() => setShowQRModal(true)} className="px-3 py-1 bg-white border border-slate-300 text-slate-700 rounded hover:bg-slate-50 transition-colors text-[10px] font-bold uppercase tracking-wider shadow-sm flex items-center">
                  <span className="mr-1">📱</span> QR Invite
                </button>
              </>
            )}

            <button onClick={openAddMember} className="px-3 py-1 bg-indigo-600 text-white rounded hover:bg-indigo-700 transition-colors text-[10px] font-bold uppercase tracking-wider shadow-sm flex items-center">
               <span className="mr-1">➕</span> Add Member
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-5 gap-3 mb-5">
          <div className="bg-gradient-to-br from-indigo-700 to-indigo-900 text-white p-4 rounded shadow-sm flex flex-col justify-center col-span-2 md:col-span-1 relative">
            <p className="text-[9px] font-bold text-indigo-200 uppercase tracking-widest mb-1">Total Active Members</p>
            <h3 className="text-xl font-bold">{totalMembers}</h3>
            {/* THE NEW BLINKING BADGE */}
            {pendingMembers.length > 0 && (
              <span className="absolute top-2 right-2 bg-orange-500 text-white text-[8px] font-bold px-1.5 py-0.5 rounded shadow animate-pulse border border-orange-400">
                {pendingMembers.length} PENDING
              </span>
            )}
          </div>
          
          <div className="bg-white p-4 rounded shadow-sm border border-slate-200 border-b-4 border-b-yellow-500 flex flex-col justify-center">
            <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest mb-1">Head Pastors</p>
            <h3 className="text-xl font-bold text-slate-800">{headPastors}</h3>
          </div>
          <div className="bg-white p-4 rounded shadow-sm border border-slate-200 border-b-4 border-b-slate-800 flex flex-col justify-center">
            <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest mb-1">Elders</p>
            <h3 className="text-xl font-bold text-slate-800">{elders}</h3>
          </div>
          <div className="bg-white p-4 rounded shadow-sm border border-slate-200 border-b-4 border-b-emerald-500 flex flex-col justify-center">
            <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest mb-1">Members</p>
            <h3 className="text-xl font-bold text-slate-800">{regularMembers}</h3>
          </div>
          <div className="bg-white p-4 rounded shadow-sm border border-slate-200 border-b-4 border-b-purple-500 flex flex-col justify-center">
            <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest mb-1">Active Workforce</p>
            <h3 className="text-xl font-bold text-slate-800">{workforce}</h3>
          </div>
        </div>

        <div className="bg-white rounded shadow-sm border border-slate-200 overflow-x-auto md:overflow-hidden">
          <table className="w-full text-left border-collapse min-w-[720px] md:min-w-0">
            <thead>
              <tr className="bg-slate-900 text-white text-[9px] uppercase tracking-widest">
                <th className="p-2.5 font-bold border-r border-slate-700">Member Details</th>
                <th className="p-2.5 font-bold border-r border-slate-700">Contact & Demographics</th>
                <th className="p-2.5 font-bold border-r border-slate-700 w-1/3">Church Classification & Departments</th>
                <th className="p-2.5 font-bold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="text-[11px] divide-y divide-slate-100">
              {isLoading ? (
                <tr><td colSpan="4" className="p-12 text-center text-slate-500 text-xs font-bold uppercase tracking-widest"><span className="animate-pulse">Loading Live Cloud Data...</span></td></tr>
              ) : filteredMembers.map((member) => (
                <tr key={member.id} className={`transition-colors group ${member.status === 'Pending' ? 'bg-orange-50/50 hover:bg-orange-50' : 'hover:bg-slate-50'}`}>
                  <td className="p-2.5 flex items-center border-r border-slate-100">
                    <div onClick={() => { if (member.avatar) setLargePreviewSrc(member.avatar); }} className={`h-7 w-7 rounded-full bg-indigo-100 text-indigo-600 flex items-center justify-center font-bold mr-2 text-[10px] overflow-hidden ${member.avatar ? 'cursor-zoom-in hover:opacity-80 transition' : ''}`}>
                      {member.avatar ? <img src={member.avatar} alt="avatar" className="h-full w-full object-cover" /> : member.firstName.charAt(0)}
                    </div>
                    <div>
                      <div className="font-bold text-slate-800 leading-tight">
                        {member.title ? `${member.title} ` : ''}{member.firstName} {member.lastName}
                        {member.status === 'Pending' && <span className="ml-2 px-1 py-0.5 bg-orange-100 text-orange-700 rounded text-[7px] uppercase tracking-widest border border-orange-200">Awaiting Approval</span>}
                      </div>
                      <div className="text-[9px] text-slate-400 font-mono mt-0.5">KHT-{String(member.id).substring(0,4)} • {member.cohort}</div>
                    </div>
                  </td>
                  <td className="p-2.5 border-r border-slate-100">
                    <div className="text-slate-700 font-medium">{member.phone}</div>
                    <div className="text-[9px] text-slate-500 font-medium mt-0.5">{member.gender} {member.employmentStatus ? `• ${member.employmentStatus}` : ''}</div>
                  </td>
                  <td className="p-2.5 border-r border-slate-100">
                    <div className="flex flex-wrap gap-1">
                      <span className={`px-1.5 py-0.5 rounded text-[8px] font-bold uppercase tracking-widest shadow-sm ${getRoleBadge(member.role)}`}>
                        {member.role}
                      </span>
                      <span className="px-1.5 py-0.5 rounded text-[8px] font-bold uppercase tracking-widest bg-blue-50 text-blue-600 border border-blue-200">
                        {getFellowship(member.gender, member.departments)}
                      </span>
                      {member.departments && member.departments.filter(d => d !== 'Youths').map(dept => (
                        <span key={dept} className="px-1.5 py-0.5 rounded text-[8px] font-bold uppercase tracking-widest bg-slate-100 text-slate-600 border border-slate-200">
                          {dept}
                        </span>
                      ))}
                    </div>
                  </td>
                  <td className="p-2.5 text-right">
                    <div className="flex items-center justify-end space-x-2">
                      {member.status === 'Pending' ? (
                        <>
                          <button onClick={() => handleApprove(member)} className="text-emerald-700 bg-emerald-100 hover:bg-emerald-200 px-2 py-1 rounded border border-emerald-300 font-bold text-[9px] uppercase tracking-wider transition-colors shadow-sm">Approve</button>
                          <button onClick={() => handleDelete(member.id, true)} className="text-red-400 hover:text-red-600 font-bold text-[9px] uppercase tracking-wider transition-colors px-2 py-1">Reject</button>
                        </>
                      ) : (
                        <>
                          <button onClick={() => openProfile(member)} className="text-indigo-600 hover:text-indigo-800 font-bold text-[9px] uppercase tracking-wider transition-colors">Profile</button>
                          {userPermissions.canDelete && (
                            <button onClick={() => handleDelete(member.id)} className="text-red-400 hover:text-red-600 font-bold text-[9px] uppercase tracking-wider transition-colors opacity-0 group-hover:opacity-100">Delete</button>
                          )}
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
              {!isLoading && filteredMembers.length === 0 && (
                <tr><td colSpan="4" className="p-6 text-center text-slate-500 text-xs">No members found for this category.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <FloatingAI pageKey="member-directory" aiContext={aiContext} />

      {/* MODALS */}
      {showInviteModal && userPermissions.canShareQR && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-sm overflow-hidden border border-slate-200 animate-slide-in-right">
            <div className="bg-slate-900 p-3 flex justify-between items-center text-white">
              <h3 className="font-bold text-xs uppercase tracking-wider flex items-center"><span className="mr-2">🔗</span> Share Registration Link</h3>
              <button onClick={() => setShowInviteModal(false)} className="text-slate-400 hover:text-white text-lg">✕</button>
            </div>
            <div className="p-5">
              <p className="text-[11px] text-slate-600 mb-4 leading-relaxed">Send this general link for members to register their details into the directory.</p>
              <div className="flex items-center bg-slate-50 border border-slate-300 rounded p-1 mb-5">
                <input type="text" readOnly value={registrationUrl} className="bg-transparent flex-1 text-[10px] text-slate-600 outline-none px-2 font-mono" />
                <button onClick={() => handleCopy(registrationUrl, 'invite')} className={`${linkCopied === 'invite' ? 'bg-green-500' : 'bg-slate-800'} text-white px-2 py-1.5 rounded text-[9px] font-bold hover:bg-slate-700 transition uppercase tracking-wider shadow-sm`}>
                  {linkCopied === 'invite' ? '✓ Copied' : 'Copy'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {showQRModal && userPermissions.canShareQR && (
        <div className="fixed inset-0 bg-slate-900/80 backdrop-blur-sm z-[80] flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-lg overflow-hidden border-4 border-indigo-600 flex flex-col max-h-[90vh]">
            <div className="bg-indigo-600 p-5 text-center text-white relative">
              <h2 className="text-xl font-bold tracking-wider">Kingdom Hill</h2>
              <p className="text-indigo-200 text-[9px] uppercase tracking-widest mt-1">Directory Registration Kiosk</p>
              <button onClick={() => setShowQRModal(false)} className="absolute top-3 right-4 text-indigo-200 hover:text-white text-lg font-bold">✕</button>
            </div>
            <div className="p-6 flex flex-col items-center text-center overflow-y-auto flex-1">
              <p className="text-slate-800 font-bold text-lg mb-1">Welcome!</p>
              <p className="text-slate-500 text-[11px] mb-5">Scan this code with your phone camera to register your details instantly.</p>
              
              <div className="bg-white p-3 rounded-xl border border-slate-200 shadow-inner mb-5 relative group">
                <img src={qrImageUrl} alt="Registration QR Code" className="w-56 h-56 mx-auto" crossOrigin="anonymous" />
                <div className="absolute inset-0 bg-black/60 rounded-xl opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                  <button onClick={downloadQRCode} className="bg-indigo-500 hover:bg-indigo-600 text-white px-4 py-2 rounded-lg font-bold text-xs uppercase tracking-wider flex items-center shadow-lg transform transition hover:scale-105">
                    <span className="mr-2">📥</span> Download Print File
                  </button>
                </div>
              </div>
              
              <div className="w-full bg-slate-50 p-4 rounded-lg border border-slate-200 mb-2">
                <div className="flex items-center bg-white border border-slate-300 rounded p-1">
                  <input type="text" readOnly value={registrationUrl} className="bg-transparent flex-1 text-[9px] text-slate-500 outline-none px-2 font-mono" />
                  <button onClick={() => handleCopy(registrationUrl, 'qrShare')} className={`${linkCopied === 'qrShare' ? 'bg-green-500' : 'bg-slate-800'} text-white px-2 py-1 rounded text-[9px] font-bold hover:bg-slate-700 transition uppercase tracking-wider shadow-sm`}>
                    {linkCopied === 'qrShare' ? '✓ Copied' : 'Copy'}
                  </button>
                </div>
              </div>
            </div>
            <div className="p-3 bg-slate-50 border-t border-slate-200 text-center">
              <button onClick={() => setShowQRModal(false)} className="bg-slate-800 hover:bg-slate-700 text-white w-full py-2 rounded font-bold uppercase tracking-wider transition shadow-sm text-xs">Close Kiosk Display</button>
            </div>
          </div>
        </div>
      )}

      {showShareProfileModal && selectedMember && userPermissions.canShareQR && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[70] flex items-center justify-center p-4">
          <div className="bg-white rounded shadow-2xl w-full max-w-sm overflow-hidden border border-slate-200 animate-slide-in-bottom">
            <div className="bg-slate-900 p-3 flex justify-between items-center text-white">
              <h3 className="font-bold text-xs uppercase tracking-wider">Share Profile Links</h3>
              <button onClick={() => setShowShareProfileModal(false)} className="text-slate-400 hover:text-white">✕</button>
            </div>
            <div className="p-4 space-y-5">
              
              {/* VIEW LINK */}
              <div>
                <label className="block text-[9px] font-bold text-slate-500 uppercase mb-1">Read-Only View Link</label>
                <div className="flex items-center bg-slate-50 border border-slate-300 rounded p-1">
                  <input type="text" readOnly value={`${window.location.origin}/profile/KHT-${String(selectedMember.id).substring(0,4)}?mode=view`} className="bg-transparent flex-1 text-[10px] text-slate-600 outline-none px-2 font-mono" />
                  <button onClick={() => handleCopy(`${window.location.origin}/profile/KHT-${String(selectedMember.id).substring(0,4)}?mode=view`, 'readonly')} className={`${linkCopied === 'readonly' ? 'bg-green-500' : 'bg-slate-800'} text-white px-2 py-1 rounded text-[9px] font-bold hover:bg-slate-700 transition uppercase tracking-wider shadow-sm`}>{linkCopied === 'readonly' ? '✓ Copied' : 'Copy'}</button>
                </div>
              </div>

              {/* EDIT LINK */}
              <div className="pt-4 border-t border-slate-100">
                <label className="block text-[9px] font-bold text-indigo-600 uppercase mb-1">Member Update Link (Editable)</label>
                <div className="flex items-center bg-indigo-50 border border-indigo-200 rounded p-1">
                  <input type="text" readOnly value={`${window.location.origin}/profile/KHT-${String(selectedMember.id).substring(0,4)}?mode=edit`} className="bg-transparent flex-1 text-[10px] text-indigo-800 outline-none px-2 font-mono" />
                  <button onClick={() => handleCopy(`${window.location.origin}/profile/KHT-${String(selectedMember.id).substring(0,4)}?mode=edit`, 'editable')} className={`${linkCopied === 'editable' ? 'bg-green-500' : 'bg-indigo-600'} text-white px-2 py-1 rounded text-[9px] font-bold hover:bg-indigo-500 transition uppercase tracking-wider shadow-sm`}>{linkCopied === 'editable' ? '✓ Copied' : 'Copy'}</button>
                </div>
                <p className="text-[8px] text-slate-500 mt-1.5 leading-relaxed">Send this secure link to the member so they can safely upload their own photo and update their employment or contact details from their phone.</p>
              </div>

            </div>
          </div>
        </div>
      )}

      {showProfileModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex justify-end">
          <div className="bg-white w-full max-w-md h-full shadow-2xl flex flex-col animate-slide-in-right border-l border-slate-200">
            <div className="bg-indigo-600 p-4 flex justify-between items-center text-white">
              <div>
                <h2 className="text-sm font-bold uppercase tracking-wider">{selectedMember ? `${selectedMember.firstName} ${selectedMember.lastName}` : "Add New Member"}</h2>
                <p className="text-indigo-200 text-[9px] font-mono mt-0.5">{selectedMember ? `ID: KHT-${String(selectedMember.id).substring(0,4)}` : "Generating ID..."}</p>
              </div>
              <div className="flex items-center space-x-3">
                {selectedMember && userPermissions.canShareQR && (
                  <button type="button" onClick={() => setShowShareProfileModal(true)} className="bg-indigo-500 hover:bg-indigo-400 px-2 py-1 rounded text-[9px] font-bold uppercase tracking-wider transition flex items-center shadow-sm border border-indigo-400">
                    <span className="mr-1">🔗</span> Share
                  </button>
                )}
                <button type="button" onClick={() => setShowProfileModal(false)} className="text-indigo-200 hover:text-white text-lg ml-2">✕</button>
              </div>
            </div>

            <form onSubmit={saveProfile} className="flex-1 overflow-y-auto p-5 flex flex-col">
              
              <div className="flex items-center mb-5 border-b border-slate-100 pb-5">
                <div onClick={() => { if (previewImage) setLargePreviewSrc(previewImage); }} className={`h-14 w-14 rounded-full bg-slate-200 flex items-center justify-center text-xl font-bold text-slate-400 border-2 border-dashed border-slate-400 mr-4 overflow-hidden ${previewImage ? 'cursor-zoom-in border-solid border-indigo-400' : ''}`}>
                  {previewImage ? <img src={previewImage} alt="Profile" className="h-full w-full object-cover" /> : (selectedMember ? selectedMember.firstName.charAt(0) : "👤")}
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
                    <select name="title" defaultValue={selectedMember?.title || ""} className="w-full border border-slate-300 rounded p-1.5 text-[11px] text-slate-700 focus:border-indigo-500 focus:outline-none bg-white">
                      <option value="">None</option>
                      {TITLES.map(t => <option key={t} value={t}>{t}</option>)}
                    </select>
                  </div>
                  <div className="col-span-1"><label className="block text-[9px] font-bold text-slate-500 uppercase mb-1">First Name</label><input required name="firstName" type="text" defaultValue={selectedMember?.firstName || ""} className="w-full border border-slate-300 rounded p-1.5 text-[11px] text-slate-700 focus:border-indigo-500 focus:outline-none" /></div>
                  <div className="col-span-1"><label className="block text-[9px] font-bold text-slate-500 uppercase mb-1">Last Name</label><input required name="lastName" type="text" defaultValue={selectedMember?.lastName || ""} className="w-full border border-slate-300 rounded p-1.5 text-[11px] text-slate-700 focus:border-indigo-500 focus:outline-none" /></div>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[9px] font-bold text-slate-500 uppercase mb-1">Gender</label>
                    <select name="gender" defaultValue={selectedMember?.gender || "Male"} className="w-full border border-slate-300 rounded p-1.5 text-[11px] text-slate-700 focus:border-indigo-500 focus:outline-none bg-white">
                      <option>Male</option><option>Female</option>
                    </select>
                  </div>
                  <div><label className="block text-[9px] font-bold text-slate-500 uppercase mb-1">Phone Number</label><input required name="phone" type="text" defaultValue={selectedMember?.phone || ""} className="w-full border border-slate-300 rounded p-1.5 text-[11px] text-slate-700 focus:border-indigo-500 focus:outline-none" /></div>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div><label className="block text-[9px] font-bold text-green-600 uppercase mb-1">WhatsApp</label><input name="whatsapp" type="text" defaultValue={selectedMember?.whatsapp || ""} className="w-full border border-green-300 rounded p-1.5 text-[11px] text-slate-700 focus:border-green-500 focus:outline-none bg-green-50/30" /></div>
                  <div><label className="block text-[9px] font-bold text-slate-500 uppercase mb-1">Email Address</label><input name="email" type="email" defaultValue={selectedMember?.email || ""} className="w-full border border-slate-300 rounded p-1.5 text-[11px] text-slate-700 focus:border-indigo-500 focus:outline-none" /></div>
                </div>

                <div className="mb-2">
                  <label className="block text-[9px] font-bold text-slate-500 uppercase mb-1">Residential Address / Location</label>
                  <input name="location" type="text" placeholder="e.g. Obuasi Estate, Kumasi" defaultValue={selectedMember?.location || ""} className="w-full border border-slate-300 rounded p-1.5 text-[11px] text-slate-700 focus:border-indigo-500 focus:outline-none" />
                </div>

                <div className="grid grid-cols-2 gap-2 bg-slate-50 p-2 rounded border border-slate-100 mt-2">
                  <div>
                    <label className="block text-[9px] font-bold text-slate-500 uppercase mb-1">Status (Optional)</label>
                    <select name="employmentStatus" defaultValue={selectedMember?.employmentStatus || ""} className="w-full border border-slate-300 rounded p-1.5 text-[11px] text-slate-700 focus:border-indigo-500 focus:outline-none bg-white">
                      <option value="">Select...</option>
                      {EMPLOYMENT_STATUS.map(s => <option key={s} value={s}>{s}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[9px] font-bold text-slate-500 uppercase mb-1">Work/School Name</label>
                    <input name="workSchoolLocation" type="text" placeholder="e.g., KNUST / AGA" defaultValue={selectedMember?.workSchoolLocation || ""} className="w-full border border-slate-300 rounded p-1.5 text-[11px] text-slate-700 focus:border-indigo-500 focus:outline-none" />
                  </div>
                </div>

                <div className="border-t border-slate-200 my-3 pt-3">
                  <div className="grid grid-cols-2 gap-2 mb-3">
                    <div>
                      <label className="block text-[9px] font-bold text-slate-500 uppercase mb-1">Hierarchy Role</label>
                      <select name="role" defaultValue={selectedMember?.role || "Member"} className="w-full border border-slate-300 rounded p-1.5 text-[11px] text-slate-700 focus:border-indigo-500 focus:outline-none bg-white shadow-sm">
                        {HIERARCHY_ROLES.map(r => <option key={r} value={r}>{r}</option>)}
                        {selectedCohortOption === "Both (Dual Member)" && <option value="Online Member">Online Member</option>}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[9px] font-bold text-slate-500 uppercase mb-1">Network Cohort</label>
                      <select name="cohort" value={selectedCohortOption} onChange={(e) => setSelectedCohortOption(e.target.value)} className="w-full border border-slate-300 rounded p-1.5 text-[11px] text-slate-700 focus:border-indigo-500 focus:outline-none bg-white shadow-sm">
                        <option value="PCI-KHT Obuasi">PCI-KHT Obuasi</option>
                        <option value="Both (Dual Member)">Both (Dual Member)</option>
                        {selectedMember && <option value="Eagle's Arena">Eagle's Arena</option>}
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block text-[9px] font-bold text-slate-500 uppercase mb-1.5">Departments (Multiple)</label>
                    <div className="grid grid-cols-2 gap-1.5 bg-slate-50 p-2 rounded border border-slate-200">
                      {DEPARTMENTS.map(dept => (
                        <label key={dept} className="flex items-center space-x-1.5 text-[10px] text-slate-700 cursor-pointer hover:bg-slate-200 p-1 rounded transition">
                          <input type="checkbox" name="departments" value={dept} defaultChecked={selectedMember?.departments?.includes(dept)} className="w-3 h-3 text-indigo-600 focus:ring-indigo-500 rounded border-slate-300" />
                          <span>{dept}</span>
                        </label>
                      ))}
                    </div>
                    <p className="text-[8px] text-slate-400 mt-1 uppercase tracking-wider">*Fellowships auto-assigned by gender</p>
                  </div>
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100 mt-2 flex justify-end space-x-2">
                <button type="button" onClick={() => setShowProfileModal(false)} className="px-3 py-1.5 bg-white border border-slate-300 text-slate-700 rounded hover:bg-slate-50 transition text-[9px] font-bold uppercase tracking-wider">Cancel</button>
                <button type="submit" disabled={isUploading} className="px-3 py-1.5 bg-indigo-600 text-white rounded hover:bg-indigo-700 transition text-[9px] font-bold uppercase tracking-wider shadow-sm disabled:opacity-50">
                  {selectedMember ? 'Save Profile' : 'Add to Database'}
                </button>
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

export default MemberDirectory;