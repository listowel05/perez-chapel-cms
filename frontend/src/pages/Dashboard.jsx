import { useState, useEffect } from 'react';
import Sidebar from '../components/Sidebar';
import FloatingAI from '../components/FloatingAI';
import AnalyticsChart from '../components/AnalyticsChart';

const dashboardQuotes = [
  '"Where there is no vision, the people perish." – Proverbs 29:18',
  '"Write the vision and make it plain on tablets, that he may run who reads it." – Habakkuk 2:2',
  '"I will build my church, and the gates of Hades will not overcome it." – Matthew 16:18',
  '"Let all things be done decently and in order." – 1 Corinthians 14:40',
  '"The Lord added to their number daily those who were being saved." – Acts 2:47',
  '"Be completely humble and gentle; be patient, bearing with one another in love." – Ephesians 4:2',
  '"Commit your work to the Lord, and your plans will be established." – Proverbs 16:3'
];

function Dashboard() {
  const [totalMembers, setTotalMembers] = useState(0);
  const [totalEagles, setTotalEagles] = useState(0);
  const [soulsWon, setSoulsWon] = useState(0);
  const [pendingSouls, setPendingSouls] = useState(0);
  const [avgAttendance, setAvgAttendance] = useState(0);
  const [topService, setTopService] = useState({ name: "Analyzing...", avg: 0 });
  
  const [activeWorkforce, setActiveWorkforce] = useState(0);
  const [totalPrayerTime, setTotalPrayerTime] = useState("0h 0m");
  
  const [recentActivities, setRecentActivities] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  
  const [liveStatus, setLiveStatus] = useState("No Services Currently Live");
  const [isAnyLive, setIsAnyLive] = useState(false);
  
  const [quoteIndex, setQuoteIndex] = useState(0);

  useEffect(() => {
    const interval = setInterval(() => {
      setQuoteIndex(prev => (prev + 1) % dashboardQuotes.length);
    }, 10000); 
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    const physicalLive = localStorage.getItem('kht_kiosk_status') === 'online';
    const eaLive = localStorage.getItem('kht_ea_kiosk_status') === 'online';
    
    setIsAnyLive(physicalLive || eaLive);
    if (physicalLive && eaLive) setLiveStatus("Physical Service & Eagle's Arena LIVE");
    else if (physicalLive) setLiveStatus("Physical Church Service LIVE");
    else if (eaLive) setLiveStatus("Eagle's Arena Network LIVE");
    else setLiveStatus("No Services Currently Live");
  }, []);

  useEffect(() => {
    const fetchDashboardData = async () => {
      const token = localStorage.getItem('kht_token');
      const headers = token ? { 'Authorization': `Bearer ${token}` } : {};

      try {
        const [memRes, eagleRes, soulRes, prayRes, attRes] = await Promise.all([
          fetch('https://kht-backend.onrender.com/api/v1/members', { headers }),
          fetch('https://kht-backend.onrender.com/api/v1/eagles', { headers }),
          fetch('https://kht-backend.onrender.com/api/v1/souls', { headers }),
          fetch('https://kht-backend.onrender.com/api/v1/prayer', { headers }),
          fetch('https://kht-backend.onrender.com/api/v1/attendance', { headers })
        ]);

        let freshLogs = [];

        if (memRes.ok) {
           const parsed = await memRes.json();
           setTotalMembers(parsed.length);
           
           const wfCount = parsed.filter(m => 
              (m.departments && m.departments.length > 0) || 
              ['Staff', 'Worker', 'Deacons', 'Deaconess', 'Elder', 'Head Pastor'].includes(m.role)
           ).length;
           setActiveWorkforce(wfCount);

           parsed.forEach(m => {
             freshLogs.push({ id: `mem-${m.id}`, type: 'identity', icon: '👤', title: 'New Member Registered', desc: `${m.first_name} ${m.last_name} joined the physical congregation.`, rawTime: m.id });
           });
        }

        if (eagleRes.ok) {
           const parsed = await eagleRes.json();
           setTotalEagles(parsed.length);
           parsed.forEach(e => {
             freshLogs.push({ id: `ea-${e.id}`, type: 'eagle', icon: '🦅', title: 'Network Expansion', desc: `${e.first_name} joined Eagle's Arena from ${e.location}.`, rawTime: e.id });
           });
        }

        if (soulRes.ok) {
          const parsedSouls = await soulRes.json();
          setSoulsWon(parsedSouls.length);
          setPendingSouls(parsedSouls.filter(s => s.status !== 'Ready for Integration').length);
          parsedSouls.forEach(s => {
             freshLogs.push({ id: `soul-${s.id}`, type: 'soul', icon: '🔥', title: 'New Soul Won', desc: `${s.sponsor} brought in ${s.first_name} ${s.last_name}.`, rawTime: s.id });
          });
        }

        if (prayRes.ok) {
           const parsedPrayers = await prayRes.json();
           let totalSecs = 0;
           parsedPrayers.forEach(p => {
              const hMatch = p.duration.match(/(\d+)h/);
              const mMatch = p.duration.match(/(\d+)m/);
              const sMatch = p.duration.match(/(\d+)s/);
              if (hMatch) totalSecs += parseInt(hMatch[1]) * 3600;
              if (mMatch) totalSecs += parseInt(mMatch[1]) * 60;
              if (sMatch) totalSecs += parseInt(sMatch[1]);

              freshLogs.push({ id: `pray-${p.id}`, type: 'prayer', icon: '⚔️', title: 'Spiritual Investment', desc: `${p.staff} prayed for ${p.duration} (${p.intensity}).`, rawTime: p.id });
           });
           const h = Math.floor(totalSecs / 3600);
           const m = Math.floor((totalSecs % 3600) / 60);
           setTotalPrayerTime(`${h}h ${m}m`);
        }

        if (attRes.ok) {
          const parsedAttendance = await attRes.json();
          
          const uniqueDates = [...new Set(parsedAttendance.map(log => log.date))];
          const totalPresentLogs = parsedAttendance.filter(log => log.status === 'Present');
          
          if (uniqueDates.length > 0) setAvgAttendance(Math.round(totalPresentLogs.length / uniqueDates.length));

          totalPresentLogs.forEach(a => {
             freshLogs.push({ id: `att-${a.id}`, type: 'attendance', icon: '✅', title: `Member Checked In`, desc: `${a.member_name} arrived for ${a.event_type}.`, rawTime: a.id });
          });

          const EVENT_TYPES = [
            "Sunday Service (9AM-12PM)", 
            "Women's Fellowship (Tue 7PM)", 
            "Evening Prayer (Wed 7PM)", 
            "Holy Spirit Encounter (Fri 7PM)", 
            "Rehearsal Service (Sat 4PM)", 
            "Special Event"
          ];
          
          const serviceAnalyticsRaw = {};
          EVENT_TYPES.forEach(event => { serviceAnalyticsRaw[event] = { totalPresent: 0, sessions: new Set() }; });
          
          parsedAttendance.forEach(log => {
            if (serviceAnalyticsRaw[log.event_type]) {
              if (log.status === 'Present') serviceAnalyticsRaw[log.event_type].totalPresent++;
              serviceAnalyticsRaw[log.event_type].sessions.add(log.date);
            }
          });

          let highestAvg = 0;
          let highestName = "No Data";

          EVENT_TYPES.forEach(event => {
            const data = serviceAnalyticsRaw[event];
            const sessionCount = data.sessions.size;
            const avg = sessionCount > 0 ? Math.round(data.totalPresent / sessionCount) : 0;
            if (avg > highestAvg) {
              highestAvg = avg;
              highestName = event.split(' (')[0]; 
            }
          });
          setTopService({ name: highestName, avg: highestAvg });
        }

        freshLogs.sort((a, b) => b.rawTime - a.rawTime);
        setRecentActivities(freshLogs.slice(0, 10));

      } catch (error) {
        console.error("Dashboard Sync Failed", error);
      } finally {
        setIsLoading(false);
      }
    };

    fetchDashboardData();
  }, []);

  const aiContext = {
    pageTitle: "Executive Dashboard",
    liveStatus: { isAnyLive, message: liveStatus },
    metrics: {
      totalLinkedSouls: totalMembers + totalEagles,
      physicalMembers: totalMembers,
      eaglesArenaMembers: totalEagles,
      avgPhysicalAttendance: avgAttendance,
      soulsWon,
      soulsInPipeline: pendingSouls,
      activeWorkforce,
      totalPrayerTime,
      topService
    },
    recentActivities
  };

  const closeModal = () => document.getElementById('contact-modal').classList.add('hidden');

  return (
    <div className="flex min-h-screen bg-slate-50 relative font-sans text-slate-800">
      
      <Sidebar />

      <div className="flex-1 min-w-0 md:min-w-[auto] p-3 pb-24 md:p-6 h-screen overflow-y-auto">
        
        {/* --- PREMIUM RESPONSIVE HEADER --- */}
        <div className="flex flex-col md:flex-row md:justify-between md:items-start mb-6 border-b border-slate-200 pb-5">
          
          <div className="flex items-start space-x-3 md:space-x-4 w-full md:w-auto">
            
            {/* Logo - Now gorgeously visible on both Mobile & Desktop! */}
            <div className="shrink-0 bg-white p-1.5 rounded-xl shadow-sm border border-slate-100">
              <img src="/pcikhtobuasi.png" alt="Church Logo" className="w-10 h-10 md:w-14 md:h-14 object-contain rounded-lg" crossOrigin="anonymous" />
            </div>
            
            {/* Text Content */}
            <div className="flex-1 min-w-0 pr-1 md:pr-0">
              <p className="text-[8px] md:text-[10px] text-indigo-600 font-bold uppercase tracking-[0.15em] mb-0.5 truncate">
                PCI • Kingdom Hill Temple
              </p>
              
              <div className="flex justify-between items-center md:block">
                <h1 className="text-xl md:text-3xl font-black text-slate-900 tracking-tight leading-tight truncate">
                  Executive Dashboard
                </h1>
                
                {/* Status Badge (Mobile Only) - Snaps elegantly to the right */}
                <div className="md:hidden shrink-0 ml-2">
                  <div className={`flex items-center space-x-1.5 px-2 py-1 rounded-full shadow-sm border ${isAnyLive ? 'bg-emerald-50 border-emerald-200' : 'bg-slate-100 border-slate-200'}`}>
                    <span className="flex h-1.5 w-1.5 relative">
                      <span className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${isAnyLive ? 'bg-emerald-400' : 'bg-slate-400'}`}></span>
                      <span className={`relative inline-flex rounded-full h-1.5 w-1.5 ${isAnyLive ? 'bg-emerald-500' : 'bg-slate-400'}`}></span>
                    </span>
                    <span className={`text-[7px] font-bold uppercase tracking-widest ${isAnyLive ? 'text-emerald-700' : 'text-slate-500'}`}>
                       {isAnyLive ? 'Online' : 'Standby'}
                    </span>
                  </div>
                </div>
              </div>
              
              {/* Rotating Quotations */}
              <div className="mt-1 md:mt-1.5 min-h-[1.5rem] flex items-start">
                <p className="text-[9px] md:text-[11px] text-slate-500 font-medium italic animate-fade-in transition-opacity leading-snug line-clamp-2 md:line-clamp-none">
                  {dashboardQuotes[quoteIndex]}
                </p>
              </div>
            </div>
          </div>
          
          {/* Status Badge (Desktop Only) */}
          <div className="hidden md:flex shrink-0 mt-2 md:mt-0">
            <div className={`flex items-center space-x-2 px-3 py-1.5 rounded-full shadow-sm border ${isAnyLive ? 'bg-emerald-50 border-emerald-200' : 'bg-slate-100 border-slate-200'}`}>
              <span className="flex h-2 w-2 relative">
                <span className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${isAnyLive ? 'bg-emerald-400' : 'bg-slate-400'}`}></span>
                <span className={`relative inline-flex rounded-full h-2 w-2 ${isAnyLive ? 'bg-emerald-500' : 'bg-slate-400'}`}></span>
              </span>
              <span className={`text-[9px] font-bold uppercase tracking-widest ${isAnyLive ? 'text-emerald-700' : 'text-slate-500'}`}>
                 {isAnyLive ? 'System Online' : 'Standby Mode'}
              </span>
            </div>
          </div>
          
        </div>
        
        <div className="grid grid-cols-2 lg:grid-cols-6 gap-3 mb-6">
          
          <div className="bg-white p-3 rounded-lg shadow-sm border border-slate-200 hover:shadow-md transition col-span-2 lg:col-span-1">
            <div className="flex justify-between items-start mb-1">
              <span className="text-[8px] font-bold text-slate-500 uppercase tracking-widest">Global Network</span>
              <span className="text-indigo-600 text-sm leading-none">🌍</span>
            </div>
            <div>
              <h3 className="text-xl font-black text-slate-800 leading-none">{isLoading ? '-' : totalMembers + totalEagles}</h3>
              <p className="text-[7px] text-indigo-500 font-bold tracking-widest mt-1 uppercase">Total Linked Souls</p>
            </div>
          </div>

          <div className="bg-white p-3 rounded-lg shadow-sm border border-slate-200 hover:shadow-md transition">
            <div className="flex justify-between items-start mb-1">
              <span className="text-[8px] font-bold text-slate-500 uppercase tracking-widest">Avg Attendees</span>
              <span className="text-emerald-600 text-sm leading-none">📅</span>
            </div>
            <div>
              <h3 className="text-xl font-black text-slate-800 leading-none">{isLoading ? '-' : avgAttendance}</h3>
              <p className="text-[7px] text-emerald-600 font-bold tracking-widest mt-1 uppercase">Physical Services</p>
            </div>
          </div>

          <div className="bg-white p-3 rounded-lg shadow-sm border border-slate-200 hover:shadow-md transition">
            <div className="flex justify-between items-start mb-1">
              <span className="text-[8px] font-bold text-slate-500 uppercase tracking-widest">Soul Winning</span>
              <span className="text-orange-600 text-sm leading-none">🔥</span>
            </div>
            <div>
              <h3 className="text-xl font-black text-slate-800 leading-none">{isLoading ? '-' : soulsWon}</h3>
              <p className="text-[7px] text-orange-500 font-bold tracking-widest mt-1 uppercase">{pendingSouls} In Pipeline</p>
            </div>
          </div>

          <div className="bg-gradient-to-br from-emerald-50 to-emerald-100 p-3 rounded-lg shadow-sm border border-emerald-200 hover:shadow-md transition">
            <div className="flex justify-between items-start mb-1">
              <span className="text-[8px] font-bold text-emerald-800 uppercase tracking-widest">Active Workforce</span>
              <span className="text-emerald-600 text-sm leading-none">👥</span>
            </div>
            <div>
              <h3 className="text-xl font-black text-emerald-900 leading-none">{isLoading ? '-' : activeWorkforce}</h3>
              <p className="text-[7px] text-emerald-700 font-bold tracking-widest mt-1 uppercase">Staff & Departments</p>
            </div>
          </div>

          <div className="bg-gradient-to-br from-purple-50 to-purple-100 p-3 rounded-lg shadow-sm border border-purple-200 hover:shadow-md transition">
            <div className="flex justify-between items-start mb-1">
              <span className="text-[8px] font-bold text-purple-800 uppercase tracking-widest">Prayer Furnace</span>
              <span className="text-purple-600 text-sm leading-none">⚔️</span>
            </div>
            <div>
              <h3 className="text-xl font-black text-purple-900 leading-none">{isLoading ? '-' : totalPrayerTime}</h3>
              <p className="text-[7px] text-purple-700 font-bold tracking-widest mt-1 uppercase">Spiritual Investment</p>
            </div>
          </div>

          <div className="bg-slate-900 p-3 rounded-lg shadow-sm border border-slate-800 hover:shadow-md transition col-span-2 lg:col-span-1">
            <div className="flex justify-between items-start mb-1">
              <span className="text-[8px] font-bold text-slate-400 uppercase tracking-widest">Service Health</span>
              <span className="text-yellow-500 text-sm leading-none">⭐</span>
            </div>
            <div>
              <h3 className="text-sm font-bold text-white leading-tight truncate">{isLoading ? 'Syncing...' : topService.name}</h3>
              <p className="text-[7px] text-slate-400 font-bold tracking-widest mt-1 uppercase">Top Avg: <span className="text-yellow-400">{isLoading ? '-' : topService.avg} attending</span></p>
            </div>
          </div>

        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          
          <div className="lg:col-span-2 bg-white p-3 md:p-5 rounded-xl shadow-sm border border-slate-200 min-h-[400px]">
            <h3 className="text-sm font-bold text-slate-800 mb-1">Growth Trends (6 Months)</h3>
            <p className="text-[9px] text-slate-500 uppercase tracking-widest font-bold mb-4">Comparing PCI-KHT Obuasi vs Eagle's Arena Network</p>
            <AnalyticsChart />
          </div>

          <div className="bg-white p-5 rounded-xl shadow-sm border border-slate-200 flex flex-col max-h-[500px]">
            
            <div className={`p-3 rounded-lg mb-4 border flex items-center shadow-sm ${isAnyLive ? 'bg-emerald-50 border-emerald-200' : 'bg-slate-100 border-slate-200'}`}>
               <div className={`w-2 h-2 rounded-full mr-3 ${isAnyLive ? 'bg-emerald-500 animate-pulse' : 'bg-slate-400'}`}></div>
               <div>
                  <p className={`text-[8px] font-bold uppercase tracking-widest ${isAnyLive ? 'text-emerald-600' : 'text-slate-500'}`}>Current Operational Status</p>
                  <p className={`text-xs font-black ${isAnyLive ? 'text-emerald-900' : 'text-slate-700'}`}>{liveStatus}</p>
               </div>
            </div>

            <div className="flex justify-between items-center border-b border-slate-100 pb-2 mb-3">
               <h3 className="text-[10px] font-bold text-slate-800 uppercase tracking-wider">Live System Activity</h3>
            </div>
            
            <div className="space-y-4 flex-1 overflow-y-auto pr-2 custom-scrollbar">
              {isLoading ? (
                <div className="text-center p-6 text-slate-400 text-xs font-bold uppercase tracking-widest animate-pulse">Syncing Database Feed...</div>
              ) : recentActivities.map((activity, index) => (
                <div key={index} className="flex items-start group">
                  <div className="p-1.5 rounded-md mr-3 text-sm flex items-center justify-center bg-slate-50 border border-slate-200 group-hover:scale-110 transition-transform shadow-sm">
                    {activity.icon}
                  </div>
                  <div className="flex-1">
                    <p className="text-[11px] font-bold text-slate-800 leading-none">{activity.title}</p>
                    <p className="text-[9px] text-slate-600 mt-1 leading-snug pr-2">{activity.desc}</p>
                  </div>
                </div>
              ))}

              {!isLoading && recentActivities.length === 0 && (
                <p className="text-center text-slate-400 text-[10px] mt-10">No recent operational activity detected.</p>
              )}
            </div>
            
            <div className="pt-3 border-t border-slate-100 mt-2 text-center">
               <p className="text-[8px] text-slate-400 font-bold uppercase tracking-widest">Feed filters automated absence logs & sensitive data</p>
            </div>
          </div>
        </div>

        <div className="mt-6 grid grid-cols-1">
          <div className="bg-gradient-to-r from-slate-900 to-indigo-950 p-5 md:p-6 rounded-xl shadow-lg border border-slate-800 text-white flex flex-col md:flex-row items-center justify-between">
             <div className="mb-4 md:mb-0 text-center md:text-left">
                <h3 className="text-lg font-bold mb-1 flex items-center justify-center md:justify-start">
                  <span className="mr-2 text-xl">🚀</span> KHT System Network (V2.5 Online)
                </h3>
                <p className="text-[9px] text-indigo-200 uppercase tracking-widest leading-relaxed max-w-xl">
                   Active Systems: Live Sidebar Notifications • Secure Public Drop-Boxes • Magic-Link Profiles • Live Furnace Leaderboards
                </p>
             </div>
             
             <div className="flex flex-wrap items-center justify-center md:justify-end gap-2 w-full md:w-auto">
                <button onClick={() => window.open('/give', '_blank')} className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 rounded text-[9px] font-bold uppercase tracking-wider transition-colors shadow-sm text-white border border-emerald-500 flex items-center">
                  <span className="mr-1.5">💰</span> Public Giving
                </button>
                <button onClick={() => window.open('/prayer-furnace', '_blank')} className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 rounded text-[9px] font-bold uppercase tracking-wider transition-colors shadow-sm text-white border border-indigo-500 flex items-center">
                  <span className="mr-1.5">⚔️</span> Prayer Furnace
                </button>
                <button onClick={() => window.open('/join/directory', '_blank')} className="px-4 py-2 bg-slate-700 hover:bg-slate-600 rounded text-[9px] font-bold uppercase tracking-wider transition-colors shadow-sm text-white border border-slate-600 flex items-center">
                  <span className="mr-1.5">📝</span> Registrations
                </button>
             </div>
          </div>
        </div>

      </div>

      <FloatingAI pageKey="dashboard" aiContext={aiContext} />

      <div id="contact-modal" className="hidden fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
        <div className="bg-white rounded-xl shadow-2xl w-full max-w-sm overflow-hidden border border-slate-200 animate-slide-in-right">
          <div className="bg-slate-900 p-4 border-b border-slate-800 flex justify-between items-center text-white">
            <h3 className="font-bold uppercase tracking-wider text-xs">Contact Developer</h3>
            <button onClick={closeModal} className="text-slate-400 hover:text-white text-lg">✕</button>
          </div>
          <div className="p-5 space-y-3">
            <p className="text-[11px] text-slate-600 mb-3 text-center">Need assistance or a custom database deployment? Contact Delords Workspace.</p>
            <a href="https://wa.me/233246317831" target="_blank" rel="noreferrer" className="flex items-center p-2.5 rounded-lg border border-slate-200 hover:border-emerald-500 hover:bg-emerald-50 transition-colors group shadow-sm">
              <span className="text-xl mr-3 group-hover:scale-110 transition-transform">💬</span>
              <div>
                <div className="text-[11px] font-bold text-slate-800">WhatsApp Direct</div>
                <div className="text-[9px] font-mono text-emerald-600 mt-0.5">+233 24 631 7831</div>
              </div>
            </a>
            <a href="tel:+233246317831" className="flex items-center p-2.5 rounded-lg border border-slate-200 hover:border-indigo-500 hover:bg-indigo-50 transition-colors group shadow-sm">
              <span className="text-xl mr-3 group-hover:scale-110 transition-transform">📞</span>
              <div>
                <div className="text-[11px] font-bold text-slate-800">Phone Call</div>
                <div className="text-[9px] font-mono text-indigo-600 mt-0.5">+233 24 631 7831</div>
              </div>
            </a>
            <a href="mailto:listowelowusu05@gmail.com" className="flex items-center p-2.5 rounded-lg border border-slate-200 hover:border-orange-500 hover:bg-orange-50 transition-colors group shadow-sm">
              <span className="text-xl mr-3 group-hover:scale-110 transition-transform">✉️</span>
              <div>
                <div className="text-[11px] font-bold text-slate-800">Email Support</div>
                <div className="text-[9px] font-mono text-orange-600 mt-0.5">listowelowusu05@gmail.com</div>
              </div>
            </a>
          </div>
        </div>
      </div>

    </div>
  );
}

export default Dashboard;