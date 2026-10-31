import { useState } from 'react';

function PublicPrayerRequest() {
  const [step, setStep] = useState(1);
  const [phoneInput, setPhoneInput] = useState('');
  const [foundMember, setFoundMember] = useState(null);
  const [isProcessing, setIsProcessing] = useState(false);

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
                setStep(3); // Not found in database -> Prompt New Visitor Form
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

  const submitPrayerToCloud = async (eagleId, name, requestText) => {
    // 🛡️ THE FIX: We are now explicitly passing the 4 missing shift fields 
    // (staff, role, start_time, end_time) that the Prayer Furnace database schema strictly demands!
    const payload = {
        member_id: eagleId,
        event: "Eagle's Arena Submission",
        time: new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }),
        name: `[${eagleId}] ${name}`, 
        duration: "0", 
        intensity: "Eagle Request",
        focus: requestText,
        date: new Date().toISOString().split('T')[0],
        
        // --- INJECTED SCHEMA REQUIREMENTS ---
        staff: "System Auto-Log",
        role: "Online Petitioner",
        start_time: "00:00",
        end_time: "00:00"
    };
    
    const res = await fetch('https://kht-backend.onrender.com/api/v1/prayer', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
    });
    
    if (!res.ok) {
       const err = await res.json();
       throw new Error(err.detail ? JSON.stringify(err.detail) : "Database Schema Rejection");
    }
  };

  const handleKnownSubmit = async (e) => {
    e.preventDefault();
    setIsProcessing(true);
    const form = new FormData(e.target);
    
    try {
      await submitPrayerToCloud(foundMember.displayId, `${foundMember.firstName} ${foundMember.lastName}`, form.get("requestText"));
      setStep(4);
    } catch(err) {
      alert(`Submission failed: ${err.message}`);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleNewVisitorSubmit = async (e) => {
    e.preventDefault();
    setIsProcessing(true);
    const form = new FormData(e.target);

    const eaglePayload = {
      first_name: form.get("firstName"),
      last_name: form.get("lastName"),
      location: form.get("location"),
      timezone: "GMT",
      phone: phoneInput,
      role: "First-Time Visitor",
      cohort: "Eagle's Arena",
      join_date: new Date().toISOString().split('T')[0],
      status: "Pending" 
    };

    try {
      const res = await fetch('https://kht-backend.onrender.com/api/v1/eagles', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(eaglePayload)
      });
      
      let eagleData = null;
      if (res.ok) {
          eagleData = await res.json();
      }

      const eagleId = eagleData ? `EA-${String(eagleData.id).substring(0,4)}` : "EA-PENDING";
      const name = `${form.get("firstName")} ${form.get("lastName")}`;
      
      await submitPrayerToCloud(eagleId, name, form.get("requestText"));
      
      setFoundMember({ firstName: form.get("firstName") });
      setStep(4);
    } catch(err) {
      alert(`Submission failed: ${err.message}`);
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-900 flex flex-col items-center justify-center p-4 font-sans relative overflow-hidden">
      
      <div className="absolute top-0 left-0 w-full h-full overflow-hidden opacity-10 pointer-events-none">
        <div className="absolute -top-24 -right-24 w-96 h-96 bg-purple-500 rounded-full blur-3xl"></div>
        <div className="absolute bottom-0 left-0 w-full h-1/2 bg-gradient-to-t from-black to-transparent"></div>
      </div>

      <div className="bg-white w-full max-w-md rounded-2xl shadow-2xl overflow-hidden z-10 animate-fade-in relative">
        <div className="bg-purple-700 p-6 text-center text-white">
          <h1 className="text-2xl font-bold tracking-wider">Eagle's Arena</h1>
          <p className="text-purple-200 text-xs uppercase tracking-widest mt-1">Global Prayer Request Portal</p>
        </div>

        <div className="p-6 md:p-8">
          
          {step === 1 && (
            <form onSubmit={handleSearch} className="space-y-6 text-center">
              <div className="text-4xl mb-4">🙏</div>
              <h2 className="text-xl font-bold text-slate-800">Submit a Request</h2>
              <p className="text-sm text-slate-500">Please enter your phone number to continue.</p>
              
              <input required type="tel" placeholder="e.g. 024 123 4567" value={phoneInput} onChange={(e) => setPhoneInput(e.target.value)} className="w-full text-center text-lg border-2 border-slate-200 rounded-xl p-4 text-slate-800 focus:border-purple-600 focus:outline-none transition-colors" />
              
              <button type="submit" disabled={isProcessing} className="w-full bg-purple-600 text-white py-4 rounded-xl font-bold uppercase tracking-wider hover:bg-purple-700 transition shadow-md disabled:opacity-50">
                {isProcessing ? "Verifying..." : "Continue"}
              </button>
            </form>
          )}

          {step === 2 && foundMember && (
            <form onSubmit={handleKnownSubmit} className="text-center space-y-4 animate-slide-in-right">
              <div>
                <p className="text-sm text-slate-500 uppercase tracking-wider font-bold">Welcome Back,</p>
                <h2 className="text-2xl font-bold text-slate-800">{foundMember.firstName} {foundMember.lastName}</h2>
              </div>
              <textarea required name="requestText" rows="4" placeholder="How can the intercessors pray for you today?" className="w-full border-2 border-slate-200 rounded-xl p-4 text-sm text-slate-800 focus:border-purple-600 focus:outline-none transition-colors"></textarea>
              <button disabled={isProcessing} type="submit" className="w-full bg-emerald-500 text-white py-4 rounded-xl font-bold uppercase tracking-wider hover:bg-emerald-600 transition shadow-md disabled:opacity-50">
                {isProcessing ? "Submitting..." : "Submit Prayer Request"}
              </button>
            </form>
          )}

          {step === 3 && (
            <form onSubmit={handleNewVisitorSubmit} className="space-y-4 animate-slide-in-right">
              <div className="text-center mb-4">
                <h2 className="text-lg font-bold text-slate-800">We're glad you're here!</h2>
                <p className="text-xs text-slate-500 mt-1">Provide your details to submit your request.</p>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <input required name="firstName" type="text" placeholder="First Name" className="w-full border border-slate-300 rounded-lg p-3 text-sm text-slate-800 focus:border-purple-600 focus:outline-none" />
                <input required name="lastName" type="text" placeholder="Last Name" className="w-full border border-slate-300 rounded-lg p-3 text-sm text-slate-800 focus:border-purple-600 focus:outline-none" />
              </div>

              <input required name="location" type="text" placeholder="City, Country" className="w-full border border-slate-300 rounded-lg p-3 text-sm text-slate-800 focus:border-purple-600 focus:outline-none" />
              
              <textarea required name="requestText" rows="3" placeholder="Your Prayer Request..." className="w-full border border-slate-300 rounded-lg p-3 text-sm text-slate-800 focus:border-purple-600 focus:outline-none"></textarea>

              <button type="submit" disabled={isProcessing} className="w-full bg-purple-600 text-white py-4 rounded-xl font-bold uppercase tracking-wider hover:bg-purple-700 transition shadow-md disabled:opacity-50">
                {isProcessing ? "Submitting..." : "Submit to Network"}
              </button>
            </form>
          )}

          {step === 4 && (
            <div className="text-center space-y-6 py-4 animate-fade-in">
              <div className="mx-auto h-24 w-24 rounded-full bg-emerald-100 flex items-center justify-center text-5xl border-4 border-white shadow-lg text-emerald-500">✓</div>
              <div>
                <h2 className="text-2xl font-bold text-slate-800">Request Received!</h2>
                <p className="text-sm text-slate-500 mt-2 leading-relaxed">God bless you, {foundMember?.firstName}. The intercessors will stand with you in prayer.</p>
              </div>
              <button onClick={() => {setStep(1); setPhoneInput('');}} className="text-xs text-purple-500 font-bold hover:text-purple-700 uppercase tracking-wider mt-8">Submit Another Request</button>
            </div>
          )}

        </div>
      </div>
    </div>
  );
}

export default PublicPrayerRequest;