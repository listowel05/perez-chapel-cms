import { useState } from 'react';

function PublicGiving() {
  const [step, setStep] = useState(1);
  const [phoneInput, setPhoneInput] = useState('');
  const [foundMember, setFoundMember] = useState(null);
  const [isAnonymous, setIsAnonymous] = useState(false);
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
                // Not found? Just proceed as Guest. No account creation needed.
                setFoundMember(null);
                setStep(2);
            }
        } else {
            setFoundMember(null);
            setStep(2);
        }
    } catch (err) {
        setFoundMember(null);
        setStep(2); 
    } finally {
        setIsProcessing(false);
    }
  };

  const handleSkipVerification = () => {
    setFoundMember(null);
    setIsAnonymous(true);
    setStep(2);
  };

  const handleSubmitGift = async (e) => {
    e.preventDefault();
    setIsProcessing(true);
    const form = new FormData(e.target);
    
    const amount = Number(form.get("amount"));
    if (amount <= 0) {
       alert("Please enter a valid amount.");
       setIsProcessing(false);
       return;
    }

    let sourceName = "Anonymous Guest";
    if (!isAnonymous && foundMember) {
        sourceName = `${foundMember.firstName} ${foundMember.lastName} (${foundMember.displayId})`;
    }

    const payload = {
      id: `TXN-${Math.floor(Math.random() * 90000) + 10000}`,
      date: new Date().toISOString().split('T')[0],
      category: form.get("category"),
      amount: amount,
      member_source: sourceName,
      notes: "Online Transfer Confirmation",
      logged_by: "Public Portal",
      status: "Pending Verification" // 🛡️ Safely forces admin to verify the bank alert!
    };

    try {
      const res = await fetch('https://kht-backend.onrender.com/api/v1/finances', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
      });
      
      if (!res.ok) {
         const err = await res.json();
         throw new Error(err.detail ? JSON.stringify(err.detail) : "Database Rejection");
      }
      setStep(3);
    } catch(err) {
      alert(`Submission failed: ${err.message}`);
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-900 flex flex-col items-center justify-center p-4 font-sans relative overflow-hidden">
      
      <div className="absolute top-0 left-0 w-full h-full overflow-hidden opacity-10 pointer-events-none">
        <div className="absolute -top-24 -right-24 w-96 h-96 bg-emerald-500 rounded-full blur-3xl"></div>
        <div className="absolute bottom-0 left-0 w-full h-1/2 bg-gradient-to-t from-black to-transparent"></div>
      </div>

      <div className="bg-white w-full max-w-lg rounded-2xl shadow-2xl overflow-hidden z-10 animate-fade-in relative">
        <div className="bg-emerald-700 p-6 text-center text-white">
          <p className="text-emerald-200 text-[9px] uppercase tracking-widest mb-1 font-bold">Perez Chapel International</p>
          <h1 className="text-2xl font-bold tracking-wider">Kingdom Hill Temple</h1>
          <p className="text-emerald-200 text-[10px] uppercase tracking-widest mt-1">Secure Giving Portal</p>
        </div>

        <div className="p-6 md:p-8">
          
          {step === 1 && (
            <div className="text-center animate-slide-in-right">
              <img src="/pcikhtobuasi.png" alt="Church Logo" className="h-16 w-16 mx-auto mb-4 object-contain" />
              
              <h2 className="text-xl font-bold text-slate-800">Support the Ministry</h2>
              <p className="text-[11px] font-medium text-slate-500 mt-2 mb-6 italic px-4 leading-relaxed">
                "Every man according as he purposeth in his heart, so let him give; not grudgingly, or of necessity: for God loveth a cheerful giver." <br/>— 2 Corinthians 9:7
              </p>
              
              <form onSubmit={handleSearch} className="space-y-4">
                <div>
                  <label className="block text-left text-[9px] font-bold text-slate-500 uppercase tracking-wider mb-1">Verify Phone (Optional)</label>
                  <input type="tel" placeholder="e.g. 024 123 4567" value={phoneInput} onChange={(e) => setPhoneInput(e.target.value)} className="w-full text-center text-lg border-2 border-slate-200 rounded-xl p-4 text-slate-800 focus:border-emerald-600 focus:outline-none transition-colors" />
                </div>
                
                <button type="submit" disabled={isProcessing || phoneInput.length < 5} className="w-full bg-emerald-600 text-white py-4 rounded-xl font-bold uppercase tracking-wider hover:bg-emerald-700 transition shadow-md disabled:opacity-50">
                  {isProcessing ? "Verifying..." : "Verify to give"}
                </button>
              </form>

              <div className="mt-6 pt-6 border-t border-slate-100">
                <button onClick={handleSkipVerification} className="text-[10px] font-bold text-slate-400 hover:text-slate-600 uppercase tracking-widest">
                  Give Anonymously as Guest
                </button>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="animate-slide-in-right">
              <div className="text-center mb-6">
                <p className="text-[10px] text-slate-500 uppercase tracking-wider font-bold mb-1">
                  {isAnonymous ? "Giving Anonymously" : (foundMember ? "Welcome Back," : "Giving as Guest")}
                </p>
                <h2 className="text-xl font-bold text-slate-800">
                  {isAnonymous ? "Secret Giver" : (foundMember ? `${foundMember.firstName} ${foundMember.lastName}` : "Congregation Member")}
                </h2>
                
                {foundMember && !isAnonymous && (
                  <label className="flex items-center justify-center space-x-2 mt-3 cursor-pointer bg-slate-50 border border-slate-200 py-1.5 px-3 rounded-full w-max mx-auto">
                    <input type="checkbox" checked={isAnonymous} onChange={(e) => setIsAnonymous(e.target.checked)} className="text-emerald-600 focus:ring-emerald-500" />
                    <span className="text-[9px] font-bold text-slate-600 uppercase tracking-wider">Hide my identity</span>
                  </label>
                )}
              </div>

              {/* DIRECT TRANSFER DETAILS */}
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 shadow-sm mb-6 relative overflow-hidden">
                 <div className="absolute top-0 right-0 w-20 h-20 bg-emerald-500 rounded-full blur-3xl opacity-10 pointer-events-none"></div>
                 <h3 className="text-[9px] font-black text-emerald-600 uppercase tracking-widest mb-3 border-b border-emerald-100 pb-2">Step 1: Transfer Funds</h3>
                 
                 <div className="mb-4">
                    <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest mb-0.5">MOMO NUMBER</p>
                    <p className="text-lg font-mono font-black text-slate-900 tracking-wider">0595819404</p>
                    <p className="text-[9px] font-bold text-slate-600 uppercase">Perez Chapel Int. Kingdom Hill Temple</p>
                 </div>
                 
                 <div>
                    <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest mb-0.5">GCB BANK - OBUASI</p>
                    <p className="text-lg font-mono font-black text-slate-900 tracking-wider">6011010050949</p>
                    <p className="text-[9px] font-bold text-slate-600 uppercase">Perez Chapel Int - Kingdom Hill Temple</p>
                 </div>
              </div>

              <form onSubmit={handleSubmitGift} className="space-y-4">
                <h3 className="text-[9px] font-black text-emerald-600 uppercase tracking-widest mb-2 border-b border-slate-100 pb-2">Step 2: Confirm Transfer</h3>
                
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[9px] font-bold text-slate-500 uppercase tracking-wider mb-1">Category</label>
                    <select name="category" className="w-full border border-slate-300 rounded p-2.5 text-xs font-medium text-slate-700 focus:border-emerald-500 focus:outline-none bg-white">
                      <option>Tithe</option>
                      <option>Sunday Offering</option>
                      <option>Project Fund</option>
                      <option>Gift</option>
                      <option>Welfare</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[9px] font-bold text-slate-500 uppercase tracking-wider mb-1">Amount Sent (GHS)</label>
                    <input required name="amount" type="number" step="0.01" min="1" placeholder="0.00" className="w-full border border-slate-300 rounded p-2.5 text-xs font-bold text-slate-800 focus:border-emerald-500 focus:outline-none" />
                  </div>
                </div>

                <button disabled={isProcessing} type="submit" className="w-full bg-emerald-600 text-white py-4 rounded-xl font-bold uppercase tracking-wider hover:bg-emerald-700 transition shadow-md disabled:opacity-50 mt-2 flex justify-center items-center">
                  <span className="mr-2">✓</span> {isProcessing ? "Processing..." : "I Have Sent The Funds"}
                </button>
                <button type="button" onClick={() => {setStep(1); setPhoneInput(''); setIsAnonymous(false);}} className="text-[9px] w-full text-center mt-3 text-slate-400 font-bold hover:text-slate-600 uppercase tracking-widest">
                  Cancel & Go Back
                </button>
              </form>
            </div>
          )}

          {step === 3 && (
            <div className="text-center space-y-6 py-4 animate-fade-in">
              <div className="mx-auto h-24 w-24 rounded-full bg-emerald-100 flex items-center justify-center text-5xl border-4 border-white shadow-lg text-emerald-500">✓</div>
              <div>
                <h2 className="text-2xl font-bold text-slate-800">God Bless You!</h2>
                <p className="text-xs text-slate-500 mt-2 leading-relaxed font-medium px-4">
                  We have successfully logged your confirmation. An administrator will verify the transfer shortly.
                </p>
              </div>
              <button onClick={() => {setStep(1); setPhoneInput(''); setIsAnonymous(false);}} className="text-[9px] text-emerald-600 font-bold hover:text-emerald-700 uppercase tracking-widest mt-8">Make Another Transfer</button>
            </div>
          )}

        </div>
      </div>
    </div>
  );
}

export default PublicGiving;