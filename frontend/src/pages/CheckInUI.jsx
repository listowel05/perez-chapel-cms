import { useState, useEffect } from 'react';

function CheckInUI() {
  const [step, setStep] = useState(1); 
  const [phoneInput, setPhoneInput] = useState('');
  const [foundMember, setFoundMember] = useState(null);
  const [isProcessing, setIsProcessing] = useState(false);
  
  const currentPath = window.location.pathname;
  const isEaglesArena = currentPath.includes('eagles-arena');
  const dynamicEventName = isEaglesArena ? `${new Date().toLocaleString('en-US', { weekday: 'long' })} Prayer Session` : "Sunday Service (9AM-12PM)";
  
  const themeClass = isEaglesArena ? "bg-blue-600" : "bg-indigo-600";
  const hoverClass = isEaglesArena ? "hover:bg-blue-700" : "hover:bg-indigo-700";
  const textClass = isEaglesArena ? "text-blue-600" : "text-indigo-600";
  const focusClass = isEaglesArena ? "focus:border-blue-600" : "focus:border-indigo-600";
  const bgContainer = isEaglesArena ? "bg-blue-900" : "bg-indigo-900";

  useEffect(() => {
    let timer;
    if (step === 3 || step === 4) {
      timer = setTimeout(() => {
        setStep(1);
        setPhoneInput('');
      }, step === 3 ? 180000 : 15000); 
    }
    return () => clearTimeout(timer);
  }, [step]);

  const normalizePhone = (phone) => {
    if (!phone) return "";
    let cleaned = String(phone).replace(/\D/g, ''); 
    if (cleaned.startsWith('233')) return cleaned.substring(3);
    if (cleaned.startsWith('0')) return cleaned.substring(1);
    return cleaned;
  };

  const handleSearch = async (e) => {
    e.preventDefault();
    const searchPhone = normalizePhone(phoneInput);
    if (searchPhone.length < 5) return alert("Please enter a valid phone number.");

    setIsProcessing(true);
    try {
        const res = await fetch(`https://kht-backend.onrender.com/api/v1/public/verify-phone/${searchPhone}`);
        if (res.ok) {
            const data = await res.json();
            if (data.found) {
                setFoundMember(data);
                setStep(2); 
            } else {
                setStep(3); 
            }
        } else {
            setStep(3);
        }
    } catch (err) {
        console.error("Verification failed.", err);
        setStep(3); 
    } finally {
        setIsProcessing(false);
    }
  };

  const handleKnownCheckIn = async () => {
    setIsProcessing(true);
    const token = localStorage.getItem('kht_token');
    const headers = { 'Content-Type': 'application/json', 'Authorization': token ? `Bearer ${token}` : '' };
    
    // 🛡️ THE FIX: Sending both schema formats simultaneously so neither database rejects it!
    const payload = {
      name: `${foundMember.firstName} ${foundMember.lastName}`,
      member_name: `${foundMember.firstName} ${foundMember.lastName}`,
      member_id: foundMember.displayId,
      event: dynamicEventName,
      event_type: dynamicEventName,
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
         alert(`Database Error: ${err.detail ? JSON.stringify(err.detail) : 'Rejected'}`);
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

    const soulPayload = {
      first_name: form.get("firstName"),
      last_name: form.get("lastName"),
      location: form.get("location"),
      email: form.get("email") || null,
      work_school_location: form.get("work") || null,
      phone: phoneInput,
      sponsor: isEaglesArena ? "Eagle's Kiosk" : "Smart Check-In Kiosk",
      date: new Date().toISOString().split('T')[0],
      status: "Pending", 
      attendance_count: 1
    };

    try {
      const soulRes = await fetch('https://kht-backend.onrender.com/api/v1/souls', { method: 'POST', headers, body: JSON.stringify(soulPayload) });
      let soulData = null;
      if(soulRes.ok) {
         soulData = await soulRes.json();
      }

      const fullName = `${form.get("firstName")} ${form.get("lastName")}`;
      const newId = soulData ? `SOUL-${String(soulData.id).substring(0,4)}` : "VISITOR-NEW";

      const attPayload = {
        name: fullName,
        member_name: fullName,
        member_id: newId,
        event: dynamicEventName,
        event_type: dynamicEventName,
        date: new Date().toISOString().split('T')[0],
        time: new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }),
        raw_time: Date.now(),
        status: "Present",
        method: "QR Self-Check (New)"
      };

      const endpoint = isEaglesArena 
        ? 'https://kht-backend.onrender.com/api/v1/eagles/attendance'
        : 'https://kht-backend.onrender.com/api/v1/attendance';
        
      const attRes = await fetch(endpoint, { method: 'POST', headers, body: JSON.stringify(attPayload) });
      
      if (!attRes.ok) {
         const err = await attRes.json();
         alert(`Database Error: ${err.detail ? JSON.stringify(err.detail) : 'Rejected'}`);
         setIsProcessing(false);
         return;
      }
      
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
      
      <div className="absolute top-0 left-0 w-full h-full overflow-hidden opacity-10 pointer-events-none">
        <div className="absolute -top-24 -right-24 w-96 h-96 bg-white rounded-full blur-3xl"></div>
        <div className="absolute bottom-0 left-0 w-full h-1/2 bg-gradient-to-t from-black to-transparent"></div>
      </div>

      <div className="bg-white w-full max-w-md rounded-2xl shadow-2xl overflow-hidden z-10 animate-fade-in relative">
        
        {/* 🛡️ THE FIX: UI Headers updated to Perez Chapel and Kingdom Hill Temple */}
        <div className={`${themeClass} p-6 text-center text-white`}>
          <p className="text-white/80 text-[9px] uppercase tracking-widest mb-1 font-bold">Perez Chapel International</p>
          <h1 className="text-2xl font-bold tracking-wider">{isEaglesArena ? "Eagle's Arena" : "Kingdom Hill Temple"}</h1>
          <p className="text-white/80 text-[10px] uppercase tracking-widest mt-1">Smart Check-In Portal</p>
        </div>

        <div className="p-6 md:p-8">
          
          {step === 1 && (
            <form onSubmit={handleSearch} className="space-y-6 text-center">
              {/* 🛡️ THE FIX: Replaced phone emoji with your church logo */}
              <img src="/pcikhtobuasi.png" alt="Church Logo" className="h-16 w-16 mx-auto mb-4 object-contain" />
              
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
              
              <button type="submit" disabled={isProcessing} className={`w-full ${themeClass} text-white py-4 rounded-xl font-bold uppercase tracking-wider ${hoverClass} transition shadow-md disabled:opacity-50`}>
                {isProcessing ? "Verifying..." : "Verify & Check-In"}
              </button>
            </form>
          )}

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