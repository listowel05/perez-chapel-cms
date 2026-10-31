import { useState, useEffect } from 'react';

function CheckInUI() {
  const [step, setStep] = useState(1); // 1: Search, 2: Found/Check-in, 3: New Visitor Form, 4: Success
  const [phoneInput, setPhoneInput] = useState('');
  const [foundMember, setFoundMember] = useState(null);
  const [dbMembers, setDbMembers] = useState([]);
  const [isProcessing, setIsProcessing] = useState(false);
  
  // --- SMART URL DETECTION ---
  const currentPath = window.location.pathname;
  const isEaglesArena = currentPath.includes('eagles-arena');
  const dynamicEventName = isEaglesArena ? `${new Date().toLocaleString('en-US', { weekday: 'long' })} Prayer Session` : "Sunday Service";
  
  // Dynamic Styling
  const themeClass = isEaglesArena ? "bg-blue-600" : "bg-indigo-600";
  const hoverClass = isEaglesArena ? "hover:bg-blue-700" : "hover:bg-indigo-700";
  const textClass = isEaglesArena ? "text-blue-600" : "text-indigo-600";
  const focusClass = isEaglesArena ? "focus:border-blue-600" : "focus:border-indigo-600";
  const bgContainer = isEaglesArena ? "bg-blue-900" : "bg-indigo-900";

  // Timer for idle auto-submit on form
  useEffect(() => {
    let timer;
    if (step === 3 || step === 4) {
      timer = setTimeout(() => {
        setStep(1);
        setPhoneInput('');
      }, step === 3 ? 180000 : 15000); // 3 mins for form, 15 secs for success screen
    }
    return () => clearTimeout(timer);
  }, [step]);

  // Load existing database to search against from the LIVE Cloud
  useEffect(() => {
    const fetchNetwork = async () => {
      const token = localStorage.getItem('kht_token');
      const headers = token ? { 'Authorization': `Bearer ${token}` } : {};
      
      try {
        const [memRes, eaRes] = await Promise.all([
          fetch('https://kht-backend.onrender.com/api/v1/members', { headers }),
          fetch('https://kht-backend.onrender.com/api/v1/eagles', { headers })
        ]);
        
        let combined = [];
        if (memRes.ok) {
          const mData = await memRes.json();
          combined = [...combined, ...mData.map(m => ({...m, displayId: `KHT-${String(m.id).substring(0,4)}`, type: 'Physical Member', firstName: m.first_name, lastName: m.last_name}))];
        }
        if (eaRes.ok) {
          const eData = await eaRes.json();
          combined = [...combined, ...eData.map(e => ({...e, displayId: `EA-${String(e.id).substring(0,4)}`, type: 'Online Member', firstName: e.first_name, lastName: e.last_name}))];
        }
        setDbMembers(combined);
      } catch (e) {
        console.error("Offline or unable to sync databases");
      }
    };
    fetchNetwork();
  }, []);

  const normalizePhone = (phone) => {
    if (!phone) return "";
    let cleaned = String(phone).replace(/\D/g, ''); 
    if (cleaned.startsWith('233')) return cleaned.substring(3);
    if (cleaned.startsWith('0')) return cleaned.substring(1);
    return cleaned;
  };

  const handleSearch = (e) => {
    e.preventDefault();
    const searchPhone = normalizePhone(phoneInput);
    if (searchPhone.length < 5) return alert("Please enter a valid phone number.");

    const member = dbMembers.find(m => {
       const dbPhone = normalizePhone(m.phone);
       const dbWhatsapp = normalizePhone(m.whatsapp);
       return dbPhone.includes(searchPhone) || dbWhatsapp.includes(searchPhone);
    });
    
    if (member) {
      setFoundMember(member);
      setStep(2); 
    } else {
      setStep(3); 
    }
  };

  const handleKnownCheckIn = async () => {
    setIsProcessing(true);
    const token = localStorage.getItem('kht_token');
    const headers = { 'Content-Type': 'application/json', 'Authorization': token ? `Bearer ${token}` : '' };
    
    const payload = {
      name: `${foundMember.firstName} ${foundMember.lastName}`,
      member_id: foundMember.displayId,
      event: dynamicEventName,
      date: new Date().toISOString().split('T')[0],
      time: new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }),
      raw_time: Date.now(),
      status: "Present",
      method: "Smart Check-In (LIVE)"
    };

    try {
      const endpoint = isEaglesArena 
        ? 'https://kht-backend.onrender.com/api/v1/eagles/attendance'
        : 'https://kht-backend.onrender.com/api/v1/attendance';
        
      const res = await fetch(endpoint, { method: 'POST', headers, body: JSON.stringify(payload) });
      
      if(res.ok) {
         setStep(4);
      } else {
         const err = await res.json();
         alert(`Database Response: ${err.detail}`);
      }
    } catch(e) {
      alert("Server connection failed.");
    } finally {
      setIsProcessing(false);
    }
  };

  const handleNewVisitorSubmit = async (e) => {
    e.preventDefault();
    setIsProcessing(true);
    const form = new FormData(e.target);
    const token = localStorage.getItem('kht_token');
    const headers = { 'Content-Type': 'application/json', 'Authorization': token ? `Bearer ${token}` : '' };

    // 1. Post to Souls Database (Awaiting Pending Approval)
    const soulPayload = {
      first_name: form.get("firstName"),
      last_name: form.get("lastName"),
      location: form.get("location"),
      email: form.get("email") || null,
      work_school_location: form.get("work") || null,
      phone: phoneInput,
      sponsor: isEaglesArena ? "Eagle's Kiosk" : "Smart Check-In Kiosk",
      date: new Date().toISOString().split('T')[0],
      status: "Pending", // Forces blinking CMS alert
      attendance_count: 1
    };

    try {
      const soulRes = await fetch('https://kht-backend.onrender.com/api/v1/souls', { method: 'POST', headers, body: JSON.stringify(soulPayload) });
      let soulData = null;
      if(soulRes.ok) {
         soulData = await soulRes.json();
      }

      // 2. Post Attendance to Raw Logs
      const attPayload = {
        name: `${form.get("firstName")} ${form.get("lastName")}`,
        member_id: soulData ? `SOUL-${String(soulData.id).substring(0,4)}` : "VISITOR-NEW",
        event: dynamicEventName,
        date: new Date().toISOString().split('T')[0],
        time: new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }),
        raw_time: Date.now(),
        status: "Present",
        method: "QR Self-Check (New)"
      };

      const endpoint = isEaglesArena 
        ? 'https://kht-backend.onrender.com/api/v1/eagles/attendance'
        : 'https://kht-backend.onrender.com/api/v1/attendance';
        
      await fetch(endpoint, { method: 'POST', headers, body: JSON.stringify(attPayload) });
      
      setFoundMember({ firstName: form.get("firstName"), lastName: form.get("lastName") });
      setStep(4);
    } catch(e) {
      alert("Server connection failed.");
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className={`min-h-screen ${bgContainer} flex flex-col items-center justify-center p-4 font-sans relative overflow-hidden transition-colors`}>
      
      {/* Background Decor */}
      <div className="absolute top-0 left-0 w-full h-full overflow-hidden opacity-10 pointer-events-none">
        <div className="absolute -top-24 -right-24 w-96 h-96 bg-white rounded-full blur-3xl"></div>
        <div className="absolute bottom-0 left-0 w-full h-1/2 bg-gradient-to-t from-black to-transparent"></div>
      </div>

      <div className="bg-white w-full max-w-md rounded-2xl shadow-2xl overflow-hidden z-10 animate-fade-in relative">
        
        {/* Header */}
        <div className={`${themeClass} p-6 text-center text-white`}>
          <h1 className="text-2xl font-bold tracking-wider">{isEaglesArena ? "Eagle's Arena" : "Kingdom Hill"}</h1>
          <p className="text-white/80 text-xs uppercase tracking-widest mt-1">Smart Check-In Portal</p>
        </div>

        <div className="p-6 md:p-8">
          
          {/* STEP 1: SMART SEARCH */}
          {step === 1 && (
            <form onSubmit={handleSearch} className="space-y-6 text-center">
              <div className="text-4xl mb-4">📱</div>
              <h2 className="text-xl font-bold text-slate-800">Welcome to Church!</h2>
              <p className="text-sm text-slate-500">Please enter your phone number to check in.</p>
              
              <div>
                <input 
                  required
                  type="tel" 
                  placeholder="e.g. 024 123 4567" 
                  value={phoneInput}
                  onChange={(e) => setPhoneInput(e.target.value)}
                  className={`w-full text-center text-lg border-2 border-slate-200 rounded-xl p-4 text-slate-800 ${focusClass} focus:outline-none transition-colors`} 
                />
              </div>
              
              <button type="submit" className={`w-full ${themeClass} text-white py-4 rounded-xl font-bold uppercase tracking-wider ${hoverClass} transition shadow-md`}>
                Verify & Check-In
              </button>
            </form>
          )}

          {/* STEP 2: KNOWN MEMBER FOUND */}
          {step === 2 && foundMember && (
            <div className="text-center space-y-6 animate-slide-in-right">
              <div className={`mx-auto h-20 w-20 rounded-full bg-slate-100 flex items-center justify-center text-3xl font-bold ${textClass} border-4 border-white shadow-lg`}>
                {foundMember.firstName.charAt(0)}
              </div>
              
              <div>
                <p className="text-sm text-slate-500 uppercase tracking-wider font-bold">Welcome Back,</p>
                <h2 className="text-2xl font-bold text-slate-800">{foundMember.firstName} {foundMember.lastName}</h2>
                <p className={`text-xs ${textClass} mt-1 font-bold`}>{foundMember.type}</p>
              </div>

              <button disabled={isProcessing} onClick={handleKnownCheckIn} className={`w-full bg-emerald-500 text-white py-4 rounded-xl font-bold uppercase tracking-wider hover:bg-emerald-600 transition shadow-md flex justify-center items-center disabled:opacity-50`}>
                <span className="mr-2">✓</span> {isProcessing ? "Logging..." : "Confirm Check-In"}
              </button>
              <button onClick={() => setStep(1)} className="text-xs text-slate-400 font-bold hover:text-slate-600">
                Not {foundMember.firstName}? Click here.
              </button>
            </div>
          )}

          {/* STEP 3: FIRST-TIME VISITOR FORM */}
          {step === 3 && (
            <form onSubmit={handleNewVisitorSubmit} className="space-y-4 animate-slide-in-right">
              <div className="text-center mb-6">
                <span className="inline-block bg-orange-100 text-orange-600 px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-widest mb-2">First Time Visitor</span>
                <h2 className="text-lg font-bold text-slate-800">We're glad you're here!</h2>
                <p className="text-xs text-slate-500 mt-1">Please take a moment to introduce yourself.</p>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">First Name *</label>
                  <input required name="firstName" type="text" className={`w-full border border-slate-300 rounded-lg p-3 text-sm text-slate-800 ${focusClass} focus:outline-none`} />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Last Name *</label>
                  <input required name="lastName" type="text" className={`w-full border border-slate-300 rounded-lg p-3 text-sm text-slate-800 ${focusClass} focus:outline-none`} />
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Location / Area *</label>
                <input required name="location" type="text" placeholder="Where do you live?" className={`w-full border border-slate-300 rounded-lg p-3 text-sm text-slate-800 ${focusClass} focus:outline-none`} />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Email (Optional)</label>
                  <input name="email" type="email" className={`w-full border border-slate-300 rounded-lg p-3 text-sm text-slate-800 ${focusClass} focus:outline-none`} />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Work/School (Optional)</label>
                  <input name="work" type="text" className={`w-full border border-slate-300 rounded-lg p-3 text-sm text-slate-800 ${focusClass} focus:outline-none`} />
                </div>
              </div>

              <button type="submit" disabled={isProcessing} className={`w-full ${themeClass} text-white py-4 rounded-xl font-bold uppercase tracking-wider ${hoverClass} transition shadow-md mt-4 disabled:opacity-50`}>
                {isProcessing ? "Processing..." : "Submit & Check-In"}
              </button>
            </form>
          )}

          {/* STEP 4: SUCCESS MESSAGE */}
          {step === 4 && (
            <div className="text-center space-y-6 py-4 animate-fade-in">
              <div className="mx-auto h-24 w-24 rounded-full bg-emerald-100 flex items-center justify-center text-5xl border-4 border-white shadow-lg text-emerald-500">
                ✓
              </div>
              <div>
                <h2 className="text-2xl font-bold text-slate-800">You're Checked In!</h2>
                <p className="text-sm text-slate-500 mt-2 leading-relaxed">
                  God bless you, {foundMember?.firstName}. We are so glad you are fellowshipping with us today {isEaglesArena ? "online" : "at Kingdom Hill Temple"}.
                </p>
              </div>
              <button onClick={() => {setStep(1); setPhoneInput('');}} className={`text-xs ${textClass} font-bold hover:text-slate-700 uppercase tracking-wider mt-8`}>
                Reset Scanner
              </button>
            </div>
          )}

        </div>
      </div>
    </div>
  );
}

export default CheckInUI;