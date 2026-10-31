import { useState, useEffect, useRef } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';

const EMPLOYMENT_STATUS = ["Employed", "Self-Employed", "Student", "Unemployed", "Retired"];
const DEPARTMENTS = ["Media", "Usher", "Instrumentalist", "KHT Choir", "Prayer Warrior", "Youths"];
const TITLES = ["Mr.", "Mrs.", "Miss.", "Dr.", "Prof.", "Rev.", "Pastor", "Minister", "Prophet", "Evangelist", "Apostle"];

function PublicProfile() {
  const { id } = useParams(); // e.g. KHT-23, EA-12, KHT-SOUL-5
  const [searchParams] = useSearchParams();
  const mode = searchParams.get('mode') || 'view'; // 'view' or 'edit'

  const [profile, setProfile] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);
  const [previewImage, setPreviewImage] = useState(null);
  const [isUploading, setIsUploading] = useState(false);
  const fileInputRef = useRef(null);

  useEffect(() => {
    const fetchProfile = async () => {
      try {
        const res = await fetch(`https://kht-backend.onrender.com/api/v1/public/profile/${id}`);
        if (res.ok) {
          const data = await res.json();
          setProfile(data);
          setPreviewImage(data.avatar || null);
        } else {
          alert("Profile not found or link has expired.");
        }
      } catch (err) {
        console.error("Connection error:", err);
      } finally {
        setIsLoading(false);
      }
    };
    fetchProfile();
  }, [id]);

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
        alert("Photo Upload Failed.");
      }
    } catch (error) {
      alert("Network Error during image upload.");
    } finally {
      setIsUploading(false);
    }
  };

  const handleUpdate = async (e) => {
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
      departments: selectedDepartments || null
    };

    try {
      const res = await fetch(`https://kht-backend.onrender.com/api/v1/public/profile/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      if (res.ok) {
        setSuccess(true);
      } else {
        const err = await res.json();
        alert(`Update failed: ${err.detail}`);
      }
    } catch (error) {
      alert("Server connection failed.");
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
        <div className="text-center font-bold text-slate-500 uppercase tracking-widest animate-pulse">
          Loading Secure Profile...
        </div>
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
        <div className="bg-white p-8 rounded-2xl shadow-xl max-w-md w-full text-center border border-red-100">
          <h2 className="text-xl font-bold text-red-600 mb-2">Profile Not Found</h2>
          <p className="text-slate-600 text-sm">This magic link is invalid or the profile no longer exists in the database.</p>
        </div>
      </div>
    );
  }

  if (success) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
        <div className="bg-white p-8 rounded-2xl shadow-xl max-w-md w-full text-center border border-emerald-100">
          <div className="w-16 h-16 bg-emerald-100 text-emerald-500 rounded-full flex items-center justify-center mx-auto mb-4 text-3xl">✓</div>
          <h2 className="text-xl font-bold text-slate-800 mb-2">Updates Submitted</h2>
          <p className="text-slate-600 text-sm mb-4">Your changes have been sent to the church admin for review and approval.</p>
          <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">You may close this page.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4 py-10 font-sans">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-xl overflow-hidden border border-slate-200">
        <div className="bg-slate-900 p-6 text-center text-white">
          <h1 className="text-xl font-bold tracking-wider">Kingdom Hill Temple</h1>
          <p className="text-slate-400 text-xs uppercase tracking-widest mt-1">
            {mode === 'edit' ? 'Secure Profile Update Portal' : 'Member Profile View'}
          </p>
        </div>

        {mode === 'view' ? (
          <div className="p-6 md:p-8 space-y-6 text-center">
            <div className="w-24 h-24 rounded-full bg-indigo-100 text-indigo-600 flex items-center justify-center mx-auto text-3xl font-bold overflow-hidden border-2 border-indigo-200 shadow-inner">
              {profile.avatar ? <img src={profile.avatar} alt="Avatar" className="w-full h-full object-cover" /> : profile.first_name?.charAt(0)}
            </div>
            <div>
              <h2 className="text-2xl font-bold text-slate-800">{profile.title ? `${profile.title} ` : ''}{profile.first_name} {profile.last_name}</h2>
              <p className="text-xs font-mono text-indigo-600 mt-1 uppercase tracking-wider">{id} • {profile.cohort || 'Member'}</p>
            </div>
            
            <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 text-left space-y-2 text-sm">
              <div className="flex justify-between border-b border-slate-200 pb-2"><span className="text-slate-500 font-bold uppercase text-[10px]">Phone</span><span className="font-medium">{profile.phone}</span></div>
              <div className="flex justify-between border-b border-slate-200 pb-2"><span className="text-slate-500 font-bold uppercase text-[10px]">WhatsApp</span><span className="font-medium">{profile.whatsapp || '—'}</span></div>
              <div className="flex justify-between border-b border-slate-200 pb-2"><span className="text-slate-500 font-bold uppercase text-[10px]">Email</span><span className="font-medium">{profile.email || '—'}</span></div>
              <div className="flex justify-between"><span className="text-slate-500 font-bold uppercase text-[10px]">Location</span><span className="font-medium">{profile.location || '—'}</span></div>
            </div>
          </div>
        ) : (
          <form onSubmit={handleUpdate} className="p-6 md:p-8 space-y-4">
            <div className="flex items-center mb-6 border-b border-slate-100 pb-6">
              <div className={`h-16 w-16 rounded-full bg-slate-100 flex items-center justify-center text-2xl font-bold text-slate-400 border-2 border-dashed border-slate-400 mr-4 overflow-hidden ${previewImage ? 'border-solid border-indigo-500' : ''}`}>
                {previewImage ? <img src={previewImage} alt="Profile" className="h-full w-full object-cover" /> : profile.first_name?.charAt(0)}
              </div>
              <div>
                <input type="file" ref={fileInputRef} onChange={handleImageUpload} className="hidden" accept="image/*" />
                <button type="button" onClick={() => fileInputRef.current.click()} disabled={isUploading} className="px-4 py-2 bg-white border border-slate-300 rounded-lg text-xs font-bold text-slate-700 hover:bg-slate-50 transition shadow-sm uppercase tracking-wider disabled:opacity-50">
                  {isUploading ? "⏳ Uploading..." : "📷 Change Photo"}
                </button>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Title</label>
                <select name="title" defaultValue={profile.title || ""} className="w-full border border-slate-300 rounded-lg p-2.5 text-sm text-slate-700 bg-white">
                  <option value="">None</option>
                  {TITLES.map(t => <option key={t} value={t}>{t}</option>)}
                </select>
              </div>
              <div className="col-span-1"><label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">First Name</label><input required name="firstName" defaultValue={profile.first_name} className="w-full border border-slate-300 rounded-lg p-2.5 text-sm text-slate-700" /></div>
              <div className="col-span-1"><label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Last Name</label><input required name="lastName" defaultValue={profile.last_name} className="w-full border border-slate-300 rounded-lg p-2.5 text-sm text-slate-700" /></div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Gender</label>
                <select name="gender" defaultValue={profile.gender || "Male"} className="w-full border border-slate-300 rounded-lg p-2.5 text-sm text-slate-700 bg-white">
                  <option>Male</option><option>Female</option>
                </select>
              </div>
              <div><label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Phone</label><input required name="phone" defaultValue={profile.phone} className="w-full border border-slate-300 rounded-lg p-2.5 text-sm text-slate-700" /></div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div><label className="block text-[10px] font-bold text-green-600 uppercase mb-1">WhatsApp</label><input name="whatsapp" defaultValue={profile.whatsapp} className="w-full border border-green-300 rounded-lg p-2.5 text-sm text-slate-700 bg-green-50/30" /></div>
              <div><label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Email</label><input name="email" type="email" defaultValue={profile.email} className="w-full border border-slate-300 rounded-lg p-2.5 text-sm text-slate-700" /></div>
            </div>

            <div><label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Residential Address</label><input name="location" defaultValue={profile.location} className="w-full border border-slate-300 rounded-lg p-2.5 text-sm text-slate-700" /></div>

            <button type="submit" disabled={isUploading || isSubmitting} className="w-full mt-6 bg-indigo-600 text-white rounded-lg py-3.5 font-bold uppercase tracking-wider shadow-lg hover:bg-indigo-700 transition disabled:opacity-50">
              {isSubmitting ? 'Submitting for Approval...' : 'Save & Submit for Approval'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}

export default PublicProfile;