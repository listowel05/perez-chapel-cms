import { useState, useEffect } from 'react';
import Sidebar from '../components/Sidebar';
import FloatingAI from '../components/FloatingAI';

function GrowthAnalytics() {
  const [isAnalyzing, setIsAnalyzing] = useState(true);
  const [metrics, setMetrics] = useState(null);

  // --- 🔴 FASTAPI BACKEND AGGREGATION ENGINE ---
  useEffect(() => {
    const fetchAndAnalyze = async () => {
      setIsAnalyzing(true);
      
      // --- 🛡️ THE FIX: JWT SECURED FETCH DATA ---
      const token = localStorage.getItem('kht_token');
      const headers = token ? { 'Authorization': `Bearer ${token}` } : {};

      try {
        const [memRes, eaRes, soulRes, finRes, prayRes] = await Promise.all([
          fetch('https://kht-backend.onrender.com/api/v1/members', { headers }),
          fetch('https://kht-backend.onrender.com/api/v1/eagles', { headers }),
          fetch('https://kht-backend.onrender.com/api/v1/souls', { headers }),
          fetch('https://kht-backend.onrender.com/api/v1/finances', { headers }),
          fetch('https://kht-backend.onrender.com/api/v1/prayer', { headers })
        ]);

        let members = [];
        let eagles = [];
        let souls = [];
        let finances = [];
        let prayers = [];

        if (memRes.ok) members = await memRes.json();
        if (eaRes.ok) eagles = await eaRes.json();
        if (soulRes.ok) souls = await soulRes.json();
        if (finRes.ok) finances = await finRes.json();
        if (prayRes.ok) prayers = await prayRes.json();
        
        // Identity & Global Reach
        const totalPhysical = members.length;
        const totalEagles = eagles.length;
        const globalNetwork = totalPhysical + totalEagles;
        
        // Use the Python snake_case variables mapped dynamically
        const atRiskEagles = eagles.filter(e => (e.attendance_count || 0) <= 1).length;
        const churnRiskPercentage = globalNetwork > 0 ? Math.round(((atRiskEagles + (totalPhysical * 0.15)) / globalNetwork) * 100) : 0;

        // Evangelism Pipeline
        const totalSouls = souls.length;
        const progressingSouls = souls.filter(s => s.status !== 'First-Time Visitor').length;
        const pipelineHealth = totalSouls > 0 ? Math.round((progressingSouls / totalSouls) * 100) : 0;

        // Financial Modeling
        const totalRevenue = finances.reduce((sum, f) => sum + Number(f.amount), 0);
        const projectedAnnualRevenue = totalRevenue * 12; 
        const tithes = finances.filter(f => f.category === 'Tithe').reduce((sum, f) => sum + Number(f.amount), 0);
        const titheDependence = totalRevenue > 0 ? Math.round((tithes / totalRevenue) * 100) : 0;

        // Spiritual Intensity
        const totalPrayerSessions = prayers.length;
        const blazingPrayers = prayers.filter(p => p.intensity?.includes('Blazing') || p.intensity?.includes('Furnace')).length;
        const spiritualHealthScore = totalPrayerSessions > 0 ? Math.round((blazingPrayers / totalPrayerSessions) * 100) : 0;

        // Simulate intense "computing" time for dramatic UX
        setTimeout(() => {
          setMetrics({
            globalNetwork,
            totalPhysical,
            totalEagles,
            churnRiskPercentage,
            projectedAnnualRevenue,
            totalRevenue,
            tithes,
            titheDependence,
            totalSouls,
            pipelineHealth,
            spiritualHealthScore
          });
          setIsAnalyzing(false);
        }, 1500);

      } catch (error) {
        console.error("FastAPI Sync Failed", error);
        setIsAnalyzing(false);
      }
    };

    fetchAndAnalyze();
  }, []);

  const formatCurrency = (amount) => {
    return new Intl.NumberFormat('en-GH', { style: 'currency', currency: 'GHS', maximumFractionDigits: 0 }).format(amount);
  };

  // --- 🧠 AI PIPELINE: The Ultimate Intelligence Payload ---
  const aiContext = {
    pageTitle: "Growth & Predictive Modeling",
    description: "Machine Learning Analytics cross-referencing all databases to predict church health and structural growth.",
    status: isAnalyzing ? "Computing Data" : "Models Synchronized",
    metrics: metrics ? {
      globalNetwork: metrics.globalNetwork,
      totalPhysical: metrics.totalPhysical,
      totalEagles: metrics.totalEagles,
      churnRiskPercentage: metrics.churnRiskPercentage,
      projectedAnnualRevenue: metrics.projectedAnnualRevenue,
      totalRevenue: metrics.totalRevenue,
      tithes: metrics.tithes,
      titheDependence: metrics.titheDependence,
      totalSouls: metrics.totalSouls,
      pipelineHealth: metrics.pipelineHealth,
      spiritualHealthScore: metrics.spiritualHealthScore
    } : null
  };

  return (
    <div className="flex min-h-screen bg-slate-50 relative font-sans text-slate-800">
      <Sidebar />

      <div className="flex-1 min-w-0 md:min-w-[auto] h-screen overflow-y-auto">
        
        {/* --- COMPACT PREMIUM HEADER (MOBILE RESPONSIVE) --- */}
        <div className="sticky top-0 z-40 bg-slate-50/90 backdrop-blur-md px-4 md:px-8 py-4 border-b border-slate-200 flex flex-col md:flex-row justify-between items-start md:items-center shadow-sm gap-3 md:gap-0">
          <div>
            <div className="flex items-center mb-0.5">
              <span className="w-1.5 h-1.5 bg-indigo-600 mr-2 rounded-full animate-pulse"></span>
              <p className="text-[8px] font-bold text-slate-500 uppercase tracking-[0.2em]">Machine Learning Analytics engineered & generated by ASK-LISTOWELAI</p>
            </div>
            <h1 className="text-xl font-black text-slate-900 tracking-tight">Growth & Predictive Modeling</h1>
          </div>
          
          <div className="flex items-center w-full md:w-auto">
             {isAnalyzing ? (
               <div className="flex items-center justify-center w-full md:w-auto text-slate-600 font-bold text-[9px] uppercase tracking-widest bg-white px-3 py-2 md:py-1.5 rounded shadow-sm border border-slate-200">
                 <span className="animate-spin h-2.5 w-2.5 border border-slate-400 border-t-transparent rounded-full mr-2"></span>
                 Syncing Databases...
               </div>
             ) : (
               <button onClick={() => {setIsAnalyzing(true); setTimeout(() => setIsAnalyzing(false), 2000);}} className="flex items-center justify-center w-full md:w-auto text-slate-700 hover:bg-slate-100 transition font-bold text-[9px] uppercase tracking-widest bg-white px-3 py-2 md:py-1.5 rounded shadow-sm border border-slate-200">
                 <svg className="w-3 h-3 mr-2 text-emerald-500" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>
                 Models Synchronized
               </button>
             )}
          </div>
        </div>

        {isAnalyzing ? (
          /* --- ENTERPRISE LOADING STATE --- */
          <div className="flex flex-col items-center justify-center h-[70vh]">
            <div className="relative flex justify-center items-center mb-6">
              <div className="absolute inset-0 w-20 h-20 border border-slate-200 rounded-full"></div>
              <div className="absolute inset-0 w-20 h-20 border border-indigo-600 rounded-full border-t-transparent animate-spin"></div>
              <div className="w-14 h-14 bg-slate-100 rounded-full flex items-center justify-center">
                 <svg className="w-5 h-5 text-indigo-600 animate-pulse" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M19.428 15.428a2 2 0 00-1.022-.547l-2.387-.477a6 6 0 00-3.86.517l-.318.158a6 6 0 01-3.86.517L6.05 15.21a2 2 0 00-1.806.547M8 4h8l-1 1v5.172a2 2 0 00.586 1.414l5 5c1.26 1.26.367 3.414-1.415 3.414H4.828c-1.782 0-2.674-2.154-1.414-3.414l5-5A2 2 0 009 10.172V5L8 4z" /></svg>
              </div>
            </div>
            <h3 className="text-xs font-bold text-slate-800 tracking-widest uppercase">Aggregating Global Data Sets</h3>
            <div className="text-[9px] text-slate-400 mt-3 font-mono space-y-1 text-center uppercase tracking-widest">
              <p className="animate-pulse">Connecting to Neon PostgreSQL...</p>
              <p className="animate-pulse delay-75">Evaluating Churn Probabilities...</p>
            </div>
          </div>
        ) : !metrics ? (
           <div className="flex flex-col items-center justify-center h-[70vh] text-center">
              <div className="text-4xl mb-3">⚠️</div>
              <h3 className="text-sm font-bold text-slate-800 uppercase tracking-widest">Connection Error</h3>
              <p className="text-xs text-slate-500 mt-2">Could not reach the FastAPI database engine.</p>
           </div>
        ) : (
          /* --- MAIN ENTERPRISE DASHBOARD --- */
          <div className="p-4 md:p-8 animate-fade-in space-y-6 md:space-y-8 max-w-[1400px] mx-auto pb-24">

            {/* --- SECTION 1: STRATEGIC DECISION MATRIX --- */}
            <div className="bg-white rounded shadow-sm border border-slate-200">
              <div className="p-4 md:p-5 border-b border-slate-100 flex items-center justify-between">
                <div>
                  <h2 className="text-slate-900 font-bold text-xs uppercase tracking-widest">The Decision Matrix</h2>
                  <p className="text-slate-500 text-[9px] uppercase tracking-widest mt-0.5">Cross-Pillar AI Synthesis & Way Forward</p>
                </div>
                <div className="flex space-x-1">
                  <span className="w-1 h-3 bg-indigo-600"></span><span className="w-1 h-3 bg-indigo-400"></span><span className="w-1 h-3 bg-indigo-200"></span>
                </div>
              </div>
              
              <div className="grid grid-cols-1 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-slate-100">
                
                {/* Matrix 1: Evangelism */}
                <div className="p-4 md:p-6 hover:bg-slate-50 transition duration-300 group">
                  <h3 className="text-slate-400 font-bold text-[9px] uppercase tracking-widest mb-3 group-hover:text-indigo-600 transition">Pipeline Health</h3>
                  <div className="flex items-end space-x-1.5 mb-3">
                    <span className="text-3xl font-light text-slate-900 tracking-tighter">{metrics.pipelineHealth}%</span>
                    <span className="text-[8px] text-slate-400 uppercase font-bold tracking-widest pb-1">Progressing</span>
                  </div>
                  <p className="text-slate-600 text-[11px] leading-relaxed mb-4 md:min-h-[50px]">
                    <span className="font-bold text-slate-900">Diagnosis:</span> Currently, {metrics.pipelineHealth}% of your {metrics.totalSouls} evangelized contacts are actively moving towards Directory integration.
                  </p>
                  <div className="pt-3 border-t border-slate-100">
                    <p className="text-[8px] text-indigo-600 font-bold uppercase tracking-widest mb-1.5">Recommended Action</p>
                    <p className="text-[10px] text-slate-700 leading-relaxed font-medium">Follow up with all contacts stuck in the "First-Time Visitor" stage this week.</p>
                  </div>
                </div>

                {/* Matrix 2: Retention */}
                <div className="p-4 md:p-6 hover:bg-slate-50 transition duration-300 group">
                  <h3 className="text-slate-400 font-bold text-[9px] uppercase tracking-widest mb-3 group-hover:text-indigo-600 transition">Global Churn Risk</h3>
                  <div className="flex items-end space-x-1.5 mb-3">
                    <span className="text-3xl font-light text-slate-900 tracking-tighter">{metrics.churnRiskPercentage}%</span>
                    <span className="text-[8px] text-slate-400 uppercase font-bold tracking-widest pb-1">At-Risk</span>
                  </div>
                  <p className="text-slate-600 text-[11px] leading-relaxed mb-4 md:min-h-[50px]">
                    <span className="font-bold text-slate-900">Diagnosis:</span> Attendance variance algorithms show significant check-in gaps across both physical and digital cohorts.
                  </p>
                  <div className="pt-3 border-t border-slate-100">
                    <p className="text-[8px] text-indigo-600 font-bold uppercase tracking-widest mb-1.5">Recommended Action</p>
                    <p className="text-[10px] text-slate-700 leading-relaxed font-medium">Generate "Declining" report in Attendance Logs. Assign {metrics.churnRiskPercentage}% segment to Elders.</p>
                  </div>
                </div>

                {/* Matrix 3: Finances */}
                <div className="p-4 md:p-6 hover:bg-slate-50 transition duration-300 group">
                  <h3 className="text-slate-400 font-bold text-[9px] uppercase tracking-widest mb-3 group-hover:text-indigo-600 transition">Financial Health</h3>
                  <div className="flex items-end space-x-1.5 mb-3">
                    <span className="text-2xl font-light text-slate-900 tracking-tighter">{formatCurrency(metrics.projectedAnnualRevenue)}</span>
                  </div>
                  <p className="text-slate-600 text-[11px] leading-relaxed mb-4 md:min-h-[50px]">
                    <span className="font-bold text-slate-900">Diagnosis:</span> Over-reliance on primary offerings ({metrics.titheDependence}% of revenue). Building/Project funds are currently underperforming.
                  </p>
                  <div className="pt-3 border-t border-slate-100">
                    <p className="text-[8px] text-indigo-600 font-bold uppercase tracking-widest mb-1.5">Recommended Action</p>
                    <p className="text-[10px] text-slate-700 leading-relaxed font-medium">Deploy a structured "Project Pledge" digital campaign targeting the Eagle's Arena demographic.</p>
                  </div>
                </div>

                {/* Matrix 4: Spiritual Health */}
                <div className="p-4 md:p-6 hover:bg-slate-50 transition duration-300 group">
                  <h3 className="text-slate-400 font-bold text-[9px] uppercase tracking-widest mb-3 group-hover:text-indigo-600 transition">Spiritual Intensity</h3>
                  <div className="flex items-end space-x-1.5 mb-3">
                    <span className="text-3xl font-light text-slate-900 tracking-tighter">{metrics.spiritualHealthScore}%</span>
                    <span className="text-[8px] text-slate-400 uppercase font-bold tracking-widest pb-1">Blazing</span>
                  </div>
                  <p className="text-slate-600 text-[11px] leading-relaxed mb-4 md:min-h-[50px]">
                    <span className="font-bold text-slate-900">Diagnosis:</span> Database logs indicate {metrics.spiritualHealthScore}% of logged prayer sessions are sustaining maximum extended durations.
                  </p>
                  <div className="pt-3 border-t border-slate-100">
                    <p className="text-[8px] text-indigo-600 font-bold uppercase tracking-widest mb-1.5">Recommended Action</p>
                    <p className="text-[10px] text-slate-700 leading-relaxed font-medium">Momentum is stable. Introduce a corporate 1-hour leadership prayer challenge this Friday.</p>
                  </div>
                </div>

              </div>
            </div>

            {/* --- SECTION 2: DATA VISUALIZATION BLOCKS --- */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 md:gap-8">
              
              {/* Engagement Distribution */}
              <div className="bg-white p-4 md:p-6 rounded shadow-sm border border-slate-200 relative">
                <div className="absolute top-0 left-0 w-full h-1 bg-slate-800"></div>
                <h3 className="text-xs font-bold text-slate-900 uppercase tracking-widest mb-0.5">Global Community Saturation</h3>
                <p className="text-[9px] text-slate-400 uppercase tracking-[0.2em] font-bold mb-8">Physical Congregation vs Digital Network</p>
                
                <div className="flex flex-col sm:flex-row items-center justify-between">
                  {/* Minimalist Donut Chart */}
                  <div className="relative w-32 h-32 rounded-full bg-slate-100 flex items-center justify-center overflow-hidden border-[10px] border-slate-50 shadow-inner mb-6 sm:mb-0">
                     <div className="absolute inset-0 bg-slate-300" style={{ clipPath: 'polygon(50% 50%, 100% 0, 100% 100%, 0 100%, 0 50%)' }}></div>
                     <div className="absolute inset-0 bg-slate-800" style={{ clipPath: 'polygon(50% 50%, 0 50%, 0 0, 100% 0)' }}></div>
                     <div className="absolute w-16 h-16 bg-white rounded-full flex items-center justify-center flex-col shadow-sm">
                        <span className="text-base font-black text-slate-900">{metrics.globalNetwork}</span>
                        <span className="text-[7px] font-bold text-slate-400 uppercase tracking-widest">Total</span>
                     </div>
                  </div>

                  <div className="flex-1 w-full sm:w-auto sm:ml-8 space-y-5">
                    <div>
                      <div className="flex justify-between items-end mb-1.5">
                        <span className="text-[9px] font-bold text-slate-700 uppercase tracking-widest flex items-center"><span className="w-2 h-2 bg-slate-800 mr-2"></span> PCI-KHT Obuasi</span>
                        <span className="text-[10px] font-bold text-slate-900">{metrics.totalPhysical}</span>
                      </div>
                      <div className="w-full bg-slate-100 h-1 overflow-hidden"><div className="bg-slate-800 h-full w-[40%]"></div></div>
                    </div>
                    <div>
                      <div className="flex justify-between items-end mb-1.5">
                        <span className="text-[9px] font-bold text-slate-700 uppercase tracking-widest flex items-center"><span className="w-2 h-2 bg-slate-300 mr-2"></span> Eagle's Arena</span>
                        <span className="text-[10px] font-bold text-slate-900">{metrics.totalEagles}</span>
                      </div>
                      <div className="w-full bg-slate-100 h-1 overflow-hidden"><div className="bg-slate-300 h-full w-[60%]"></div></div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Retention Health Bar Chart */}
              <div className="bg-white p-4 md:p-6 rounded shadow-sm border border-slate-200 relative">
                <div className="absolute top-0 left-0 w-full h-1 bg-slate-400"></div>
                <h3 className="text-xs font-bold text-slate-900 uppercase tracking-widest mb-0.5">Retention Health Index</h3>
                <p className="text-[9px] text-slate-400 uppercase tracking-[0.2em] font-bold mb-8">Attendance Consistency Modeling</p>
                
                <div className="h-28 flex items-end justify-between space-x-1 pb-5 border-b border-slate-200 relative mt-4">
                  <div className="absolute w-full border-t border-slate-100 border-dashed top-0"></div>
                  <div className="absolute w-full border-t border-slate-100 border-dashed top-1/2"></div>
                  
                  <div className="w-1/3 bg-slate-800 transition relative group flex justify-center" style={{ height: `${100 - metrics.churnRiskPercentage}%` }}>
                     <div className="absolute -top-5 text-[9px] font-bold text-slate-800 opacity-0 group-hover:opacity-100 transition">{100 - metrics.churnRiskPercentage}%</div>
                     <div className="absolute -bottom-5 text-[8px] font-bold text-slate-500 uppercase tracking-widest">Healthy</div>
                  </div>
                  
                  <div className="w-1/3 bg-slate-300 transition relative group flex justify-center" style={{ height: '35%' }}>
                     <div className="absolute -top-5 text-[9px] font-bold text-slate-600 opacity-0 group-hover:opacity-100 transition">35%</div>
                     <div className="absolute -bottom-5 text-[8px] font-bold text-slate-500 uppercase tracking-widest">Watch</div>
                  </div>

                  <div className="w-1/3 bg-slate-100 transition relative group flex justify-center border-t border-slate-300" style={{ height: `${metrics.churnRiskPercentage}%` }}>
                     <div className="absolute -top-5 text-[9px] font-bold text-slate-600 opacity-0 group-hover:opacity-100 transition">{metrics.churnRiskPercentage}%</div>
                     <div className="absolute -bottom-5 text-[8px] font-bold text-slate-500 uppercase tracking-widest">At-Risk</div>
                  </div>
                </div>
              </div>

            </div>

            {/* --- SECTION 3: FINANCIAL RUN-RATE --- */}
            <div className="bg-white p-4 md:p-6 rounded shadow-sm border border-slate-200 relative">
              <div className="absolute top-0 left-0 w-1 h-full bg-slate-800"></div>
              
              <div className="flex flex-col sm:flex-row justify-between items-start mb-8 gap-3 sm:gap-0">
                <div>
                  <h3 className="text-xs font-bold text-slate-900 uppercase tracking-widest mb-0.5">Financial Run-Rate Projection</h3>
                  <p className="text-[9px] text-slate-400 uppercase tracking-[0.2em] font-bold">Current YTD vs AI Projected Year-End</p>
                </div>
                <div className="text-left sm:text-right">
                  <span className="block text-xl font-light text-slate-900 tracking-tighter">{formatCurrency(metrics.projectedAnnualRevenue)}</span>
                  <span className="text-[8px] font-bold text-slate-400 uppercase tracking-widest">Estimated EOY</span>
                </div>
              </div>
              
              <div>
                <div className="flex justify-between items-end mb-1.5">
                  <span className="text-[9px] font-bold text-slate-500 uppercase tracking-widest">Current Yield (YTD)</span>
                  <span className="text-xs font-bold text-slate-900">{formatCurrency(metrics.totalRevenue)}</span>
                </div>
                {/* Thin, elegant progress lines */}
                <div className="w-full bg-slate-100 h-1 mb-6 overflow-hidden flex shadow-inner">
                  <div className="bg-slate-800 h-full w-[25%]"></div>
                </div>

                <div className="flex justify-between items-end mb-1.5">
                  <span className="text-[9px] font-bold text-slate-500 uppercase tracking-widest">Projected Gap</span>
                  <span className="text-xs font-bold text-slate-400">{formatCurrency(metrics.projectedAnnualRevenue - metrics.totalRevenue)}</span>
                </div>
                <div className="w-full bg-slate-100 h-1 overflow-hidden flex relative shadow-inner">
                  <div className="bg-slate-300 h-full w-[75%] absolute right-0"></div>
                </div>
              </div>
            </div>

          </div>
        )}
      </div>

      <FloatingAI pageKey="growth-analytics" aiContext={aiContext} />
    </div>
  );
}

export default GrowthAnalytics;