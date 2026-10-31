import { useState, useRef } from 'react';

const EMPLOYMENT_STATUS = ["Employed", "Self-Employed", "Student", "Unemployed", "Retired"];
const DEPARTMENTS = ["Media", "Usher", "Instrumentalist", "KHT Choir", "Prayer Warrior", "Youths"];
const TITLES = ["Mr.", "Mrs.", "Miss.", "Dr.", "Prof.", "Rev.", "Pastor", "Minister", "Prophet", "Evangelist", "Apostle"];

function PublicRegistration() {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);
  const [previewImage, setPreviewImage] = useState(null);
  const [isUploading, setIsUploading] = useState(false);
  const fileInputRef = useRef(null);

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
        alert("Photo Upload Failed. Check your connection.");
      }
    } catch (error) {
      alert("Network Error during image upload.");
    } finally {
      setIsUploading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsSubmitting(true);
    
    const form = new FormData(e.target);
    const selectedDepartments = form.getAll("departments").join(',');
    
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
      role: "Member", // Force public registrations to standard Member role
      cohort: form.get("cohort") || "PCI-KHT Obuasi",
      status: "Pending"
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
          <p className="text-slate-600 mb-6">Your details have been successfully submitted to the Kingdom Hill Temple database.</p>
          <p className="text-xs font-bold text-slate-400 uppercase tracking-widest">You may now close this page.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4 py-10 font-sans">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl overflow-hidden border border-slate-200">
        <div className="bg-indigo-600 p-6 text-center text-white">
          <h1 className="text-2xl font-bold tracking-wider">Kingdom Hill Temple</h1>
          <p className="text-indigo-200 text-xs uppercase tracking-widest mt-1">Official Member Registration</p>
        </div>
        
        <form onSubmit={handleSubmit} className="p-6 md:p-8">
          
          {/* Photo Upload Section */}
          <div className="flex items-center mb-6 border-b border-slate-100 pb-6">
            <div className={`h-16 w-16 rounded-full bg-slate-100 flex items-center justify-center text-2xl font-bold text-slate-400 border-2 border-dashed border-slate-400 mr-4 overflow-hidden ${previewImage ? 'border-solid border-indigo-500' : ''}`}>
              {previewImage ? <img src={previewImage} alt="Profile" className="h-full w-full object-cover" /> : "👤"}
            </div>
            <div>
              <input type="file" ref={fileInputRef} onChange={handleImageUpload} className="hidden" accept="image/*" />
              <button type="button" onClick={() => fileInputRef.current.click()} disabled={isUploading} className="px-4 py-2 bg-white border border-slate-300 rounded-lg text-xs font-bold text-slate-700 hover:bg-slate-50 transition shadow-sm uppercase tracking-wider disabled:opacity-50">
                {isUploading ? "⏳ Uploading..." : "📷 Upload Photo"}
              </button>
              <p className="text-[10px] text-slate-500 mt-1.5">Optional: Provide a clear headshot.</p>
            </div>
          </div>

          <div className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="col-span-1">
                <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Title</label>
                <select name="title" className="w-full border border-slate-300 rounded-lg p-2.5 text-sm text-slate-700 bg-white focus:border-indigo-500 focus:outline-none">
                  <option value="">None</option>
                  {TITLES.map(t => <option key={t} value={t}>{t}</option>)}
                </select>
              </div>
              <div className="col-span-1 md:col-span-1"><label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">First Name *</label><input required name="firstName" type="text" className="w-full border border-slate-300 rounded-lg p-2.5 text-sm text-slate-700 focus:border-indigo-500 focus:outline-none" /></div>
              <div className="col-span-1 md:col-span-1"><label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Last Name *</label><input required name="lastName" type="text" className="w-full border border-slate-300 rounded-lg p-2.5 text-sm text-slate-700 focus:border-indigo-500 focus:outline-none" /></div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Gender *</label>
                <select name="gender" className="w-full border border-slate-300 rounded-lg p-2.5 text-sm text-slate-700 bg-white focus:border-indigo-500 focus:outline-none">
                  <option>Male</option><option>Female</option>
                </select>
              </div>
              <div><label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Phone Number *</label><input required name="phone" type="tel" className="w-full border border-slate-300 rounded-lg p-2.5 text-sm text-slate-700 focus:border-indigo-500 focus:outline-none" /></div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div><label className="block text-[10px] font-bold text-green-600 uppercase mb-1">WhatsApp Number</label><input name="whatsapp" type="tel" className="w-full border border-green-300 rounded-lg p-2.5 text-sm text-slate-700 bg-green-50/30 focus:border-green-500 focus:outline-none" /></div>
              <div><label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Email Address</label><input name="email" type="email" className="w-full border border-slate-300 rounded-lg p-2.5 text-sm text-slate-700 focus:border-indigo-500 focus:outline-none" /></div>
            </div>
            
            <div><label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Residential Address / Location</label><input name="location" type="text" placeholder="e.g. Obuasi Estate, Kumasi" className="w-full border border-slate-300 rounded-lg p-2.5 text-sm text-slate-700 focus:border-indigo-500 focus:outline-none" /></div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 bg-slate-50 p-4 rounded-xl border border-slate-200">
              <div>
                <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Status (Optional)</label>
                <select name="employmentStatus" className="w-full border border-slate-300 rounded-lg p-2.5 text-sm text-slate-700 bg-white focus:border-indigo-500 focus:outline-none">
                  <option value="">Select...</option>
                  {EMPLOYMENT_STATUS.map(s => <option key={s} value={s}>{s}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Work/School Name</label>
                <input name="workSchoolLocation" type="text" placeholder="e.g., KNUST / AGA" className="w-full border border-slate-300 rounded-lg p-2.5 text-sm text-slate-700 focus:border-indigo-500 focus:outline-none" />
              </div>
            </div>

            <div className="border-t border-slate-200 pt-4 mt-4">
              <div className="mb-4">
                <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Network Cohort</label>
                <select name="cohort" className="w-full border border-slate-300 rounded-lg p-2.5 text-sm text-slate-700 bg-white shadow-sm focus:border-indigo-500 focus:outline-none">
                  <option value="PCI-KHT Obuasi">PCI-KHT Obuasi (Physical)</option>
                  <option value="Both (Dual Member)">Both (Dual Member)</option>
                  <option value="Eagle's Arena">Eagle's Arena (Online Only)</option>
                </select>
              </div>

              <div>
                <label className="block text-[10px] font-bold text-slate-500 uppercase mb-2">Departments / Groups (Select all that apply)</label>
                <div className="grid grid-cols-2 md:grid-cols-3 gap-3 bg-slate-50 p-4 rounded-xl border border-slate-200">
                  {DEPARTMENTS.map(dept => (
                    <label key={dept} className="flex items-center space-x-2 text-xs text-slate-700 cursor-pointer">
                      <input type="checkbox" name="departments" value={dept} className="w-4 h-4 text-indigo-600 focus:ring-indigo-500 rounded border-slate-300" />
                      <span>{dept}</span>
                    </label>
                  ))}
                </div>
              </div>
            </div>

            <button type="submit" disabled={isUploading || isSubmitting} className="w-full mt-6 bg-indigo-600 text-white rounded-lg py-4 font-bold uppercase tracking-wider shadow-lg hover:bg-indigo-700 transition disabled:opacity-50">
              {isSubmitting ? 'Submitting to Database...' : 'Complete Registration'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default PublicRegistration;