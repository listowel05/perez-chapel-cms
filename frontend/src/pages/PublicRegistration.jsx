import { useState } from 'react';

function PublicRegistration() {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsSubmitting(true);
    
    const form = new FormData(e.target);
    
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
      role: "Member",
      cohort: "PCI-KHT Obuasi",
      status: "Active"
    };

    try {
      const response = await fetch('https://kht-backend.onrender.com/api/v1/members', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      if (response.ok) {
        setSuccess(true);
      } else {
        const errorData = await response.json();
        alert(`Registration Error: ${typeof errorData.detail === 'string' ? errorData.detail : JSON.stringify(errorData.detail)}`);
      }
    } catch (error) {
      alert("Network Error: Could not connect to the church database.");
    } finally {
      setIsSubmitting(false);
    }
  };

  if (success) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
        <div className="bg-white p-8 rounded-2xl shadow-xl max-w-md w-full text-center border border-emerald-100">
          <div className="w-20 h-20 bg-emerald-100 text-emerald-500 rounded-full flex items-center justify-center mx-auto mb-6 text-4xl">✓</div>
          <h2 className="text-2xl font-bold text-slate-800 mb-2">Registration Complete</h2>
          <p className="text-slate-600 mb-6">Your details have been successfully added to the Kingdom Hill Temple directory.</p>
          <p className="text-xs font-bold text-slate-400 uppercase tracking-widest">You may now close this page.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4 py-10 font-sans">
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-lg overflow-hidden border border-slate-200">
        <div className="bg-indigo-600 p-6 text-center text-white">
          <h1 className="text-2xl font-bold tracking-wider">Kingdom Hill Temple</h1>
          <p className="text-indigo-200 text-xs uppercase tracking-widest mt-1">New Member Registration</p>
        </div>
        
        <form onSubmit={handleSubmit} className="p-6 md:p-8 space-y-4">
          <div className="grid grid-cols-3 gap-3">
            <div className="col-span-1">
              <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Title</label>
              <select name="title" className="w-full border border-slate-300 rounded-lg p-2.5 text-sm text-slate-700 bg-white">
                <option value="">None</option>
                <option>Mr.</option><option>Mrs.</option><option>Miss.</option>
                <option>Dr.</option><option>Prof.</option><option>Rev.</option>
                <option>Pastor</option>
              </select>
            </div>
            <div className="col-span-1"><label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">First Name *</label><input required name="firstName" type="text" className="w-full border border-slate-300 rounded-lg p-2.5 text-sm text-slate-700" /></div>
            <div className="col-span-1"><label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Last Name *</label><input required name="lastName" type="text" className="w-full border border-slate-300 rounded-lg p-2.5 text-sm text-slate-700" /></div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Gender *</label>
              <select name="gender" className="w-full border border-slate-300 rounded-lg p-2.5 text-sm text-slate-700 bg-white">
                <option>Male</option><option>Female</option>
              </select>
            </div>
            <div><label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Phone Number *</label><input required name="phone" type="tel" className="w-full border border-slate-300 rounded-lg p-2.5 text-sm text-slate-700" /></div>
          </div>

          <div><label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Email Address</label><input name="email" type="email" className="w-full border border-slate-300 rounded-lg p-2.5 text-sm text-slate-700" /></div>
          
          <div><label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Residential Address / Location</label><input name="location" type="text" placeholder="e.g. Obuasi Estate" className="w-full border border-slate-300 rounded-lg p-2.5 text-sm text-slate-700" /></div>

          <button type="submit" disabled={isSubmitting} className="w-full mt-6 bg-indigo-600 text-white rounded-lg py-3.5 font-bold uppercase tracking-wider shadow-lg hover:bg-indigo-700 transition disabled:opacity-50">
            {isSubmitting ? 'Registering...' : 'Submit Registration'}
          </button>
        </form>
      </div>
    </div>
  );
}

export default PublicRegistration;