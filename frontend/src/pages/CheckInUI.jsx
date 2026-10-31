import { useState, useEffect } from 'react';

function CheckInUI() {
  const [step, setStep] = useState(1); // 1: Search, 2: Found/Check-in, 3: New Visitor Form, 4: Success
  const [phoneInput, setPhoneInput] = useState('');
  const [foundMember, setFoundMember] = useState(null);
  const [dbMembers, setDbMembers] = useState([]);
  
  // Timer for idle auto-submit
  useEffect(() => {
    let timer;
    if (step === 3) {
      // If they sit on the new visitor form for 3 minutes without submitting, auto-return to start
      timer = setTimeout(() => {
        setStep(1);
        setPhoneInput('');
      }, 180000); 
    }
    return () => clearTimeout(timer);
  }, [step]);

  // Load existing database to search against
  useEffect(() => {
    const savedMembers = localStorage.getItem('kht_members_db');
    if (savedMembers) setDbMembers(JSON.parse(savedMembers));
  }, []);

  const handleSearch = (e) => {
    e.preventDefault();
    // Search the database for the phone number
    const member = dbMembers.find(m => m.phone.includes(phoneInput) || (m.whatsapp && m.whatsapp.includes(phoneInput)));
    
    if (member) {
      setFoundMember(member);
      setStep(2); // Known Member
    } else {
      setStep(3); // Unknown - Trigger Visitor Form
    }
  };

  const handleKnownCheckIn = () => {
    // 1. Log Attendance
    const savedLogs = JSON.parse(localStorage.getItem('kht_attendance_db_v3')) || [];
    const newLog = {
      id: Date.now(),
      name: `${foundMember.firstName} ${foundMember.lastName}`,
      memberId: `KHT-${String(foundMember.id).substring(0,4)}`,
      event: "Sunday Service", // Auto-detects in real system based on day
      date: new Date().toISOString().split('T')[0],
      time: new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }),
      status: "Present",
      method: "QR Self-Check"
    };
    localStorage.setItem('kht_attendance_db_v3', JSON.stringify([newLog, ...savedLogs]));
    
    setStep(4); // Success screen
  };

  const handleNewVisitorSubmit = (e) => {
    e.preventDefault();
    const form = new FormData(e.target);
    
    // 1. Add to Member Directory as First-Time Visitor
    const newMemberId = Date.now();
    const newVisitor = {
      id: newMemberId,
      firstName: form.get("firstName"),
      lastName: form.get("lastName"),
      phone: phoneInput,
      email: form.get("email"),
      location: form.get("location"),
      work: form.get("work"),
      type: "First-Time Visitor", // Crucial tag for admins
      cohort: "PCI-KHT Obuasi",
      status: "Active",
      avatar: null
    };
    localStorage.setItem('kht_members_db', JSON.stringify([...dbMembers, newVisitor]));

    // 2. Log their Attendance for today
    const savedLogs = JSON.parse(localStorage.getItem('kht_attendance_db_v3')) || [];
    const newLog = {
      id: Date.now(),
      name: `${newVisitor.firstName} ${newVisitor.lastName}`,
      memberId: `KHT-${String(newMemberId).substring(0,4)}`,
      event: "Sunday Service",
      date: new Date().toISOString().split('T')[0],
      time: new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }),
      status: "Present",
      method: "QR Self-Check (New)"
    };
    localStorage.setItem('kht_attendance_db_v3', JSON.stringify([newLog, ...savedLogs]));

    // 3. (Optional) Save Prayer Request logic would go here

    setFoundMember(newVisitor);
    setStep(4); // Success screen
  };

  return (
    <div className="min-h-screen bg-indigo-900 flex flex-col items-center justify-center p-4 font-sans relative overflow-hidden">
      
      {/* Background Decor */}
      <div className="absolute top-0 left-0 w-full h-full overflow-hidden opacity-10 pointer-events-none">
        <div className="absolute -top-24 -right-24 w-96 h-96 bg-white rounded-full blur-3xl"></div>
        <div className="absolute bottom-0 left-0 w-full h-1/2 bg-gradient-to-t from-black to-transparent"></div>
      </div>

      <div className="bg-white w-full max-w-md rounded-2xl shadow-2xl overflow-hidden z-10 animate-fade-in relative">
        
        {/* Header */}
        <div className="bg-indigo-600 p-6 text-center text-white">
          <h1 className="text-2xl font-bold tracking-wider">Kingdom Hill</h1>
          <p className="text-indigo-200 text-xs uppercase tracking-widest mt-1">Smart Check-In Portal</p>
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
                  className="w-full text-center text-lg border-2 border-slate-200 rounded-xl p-4 text-slate-800 focus:border-indigo-600 focus:outline-none transition-colors" 
                />
              </div>
              
              <button type="submit" className="w-full bg-indigo-600 text-white py-4 rounded-xl font-bold uppercase tracking-wider hover:bg-indigo-700 transition shadow-md">
                Verify & Check-In
              </button>
            </form>
          )}

          {/* STEP 2: KNOWN MEMBER FOUND */}
          {step === 2 && foundMember && (
            <div className="text-center space-y-6 animate-slide-in-right">
              <div className="mx-auto h-20 w-20 rounded-full bg-indigo-100 flex items-center justify-center text-3xl font-bold text-indigo-600 border-4 border-white shadow-lg">
                {foundMember.firstName.charAt(0)}
              </div>
              
              <div>
                <p className="text-sm text-slate-500 uppercase tracking-wider font-bold">Welcome Back,</p>
                <h2 className="text-2xl font-bold text-slate-800">{foundMember.firstName} {foundMember.lastName}</h2>
                <p className="text-xs text-indigo-600 mt-1 font-bold">{foundMember.type}</p>
              </div>

              <button onClick={handleKnownCheckIn} className="w-full bg-emerald-500 text-white py-4 rounded-xl font-bold uppercase tracking-wider hover:bg-emerald-600 transition shadow-md flex justify-center items-center">
                <span className="mr-2">✓</span> Confirm Check-In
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
                  <input required name="firstName" type="text" className="w-full border border-slate-300 rounded-lg p-3 text-sm text-slate-800 focus:border-indigo-600 focus:outline-none" />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Last Name *</label>
                  <input required name="lastName" type="text" className="w-full border border-slate-300 rounded-lg p-3 text-sm text-slate-800 focus:border-indigo-600 focus:outline-none" />
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Location / Area *</label>
                <input required name="location" type="text" placeholder="Where do you live?" className="w-full border border-slate-300 rounded-lg p-3 text-sm text-slate-800 focus:border-indigo-600 focus:outline-none" />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Email (Optional)</label>
                  <input name="email" type="email" className="w-full border border-slate-300 rounded-lg p-3 text-sm text-slate-800 focus:border-indigo-600 focus:outline-none" />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Work/School (Optional)</label>
                  <input name="work" type="text" className="w-full border border-slate-300 rounded-lg p-3 text-sm text-slate-800 focus:border-indigo-600 focus:outline-none" />
                </div>
              </div>

              <div className="pt-2">
                <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Prayer Request (Optional)</label>
                <textarea name="prayer" rows="2" placeholder="How can we pray for you today?" className="w-full border border-slate-300 rounded-lg p-3 text-sm text-slate-800 focus:border-indigo-600 focus:outline-none"></textarea>
              </div>

              <button type="submit" className="w-full bg-indigo-600 text-white py-4 rounded-xl font-bold uppercase tracking-wider hover:bg-indigo-700 transition shadow-md mt-4">
                Submit & Check-In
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
                  God bless you, {foundMember?.firstName}. We are so glad you are fellowshipping with us today at Kingdom Hill Temple.
                </p>
              </div>
              <button onClick={() => {setStep(1); setPhoneInput('');}} className="text-xs text-indigo-500 font-bold hover:text-indigo-700 uppercase tracking-wider mt-8">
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