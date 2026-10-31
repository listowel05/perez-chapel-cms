import { useState, useEffect } from 'react';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';

function AnalyticsChart() {
  const [chartData, setChartData] = useState([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const fetchChartData = async () => {
      // --- 🛡️ THE FIX: JWT SECURED FETCH FOR CHARTS ---
      const token = localStorage.getItem('kht_token');
      const headers = token ? { 'Authorization': `Bearer ${token}` } : {};

      try {
        const [attRes, eaRes] = await Promise.all([
          fetch('https://kht-backend.onrender.com/api/v1/attendance', { headers }),
          fetch('https://kht-backend.onrender.com/api/v1/eagles/attendance', { headers })
        ]);

        let physicalLogs = [];
        let eagleLogs = [];

        if (attRes.ok) physicalLogs = await attRes.json();
        if (eaRes.ok) eagleLogs = await eaRes.json();

        if (physicalLogs.length === 0 && eagleLogs.length === 0) {
           // If the database is completely empty, provide an empty baseline chart
           setChartData([
             { month: 'No Data Yet', attendance: 0, eaglesArena: 0 }
           ]);
           setIsLoading(false);
           return;
        }

        const monthlyData = {};
        const monthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
        
        const processLogs = (logs, isEagle) => {
          logs.forEach(log => {
             if (log.status === "Present" && log.date) {
               const dateObj = new Date(log.date);
               const year = dateObj.getFullYear();
               const monthIndex = dateObj.getMonth();
               const monthStr = `${monthNames[monthIndex]} '${String(year).substring(2)}`;
               
               if (!monthlyData[monthStr]) monthlyData[monthStr] = { month: monthStr, attendance: 0, eaglesArena: 0, sortKey: dateObj.getTime() };
               if (isEagle) monthlyData[monthStr].eaglesArena += 1;
               else monthlyData[monthStr].attendance += 1;
             }
          });
        };

        processLogs(physicalLogs, false);
        processLogs(eagleLogs, true);

        const finalData = Object.values(monthlyData).sort((a, b) => a.sortKey - b.sortKey);
        setChartData(finalData.map(d => ({ month: d.month, attendance: d.attendance, eaglesArena: d.eaglesArena })));
      } catch (error) {
        console.error("Failed to fetch chart data", error);
        setChartData([{ month: 'Error', attendance: 0, eaglesArena: 0 }]);
      } finally {
        setIsLoading(false);
      }
    };

    fetchChartData();
  }, []);

  return (
    <div className="h-72 w-full mt-2">
      {isLoading ? (
        <div className="flex h-full items-center justify-center text-slate-400 text-xs font-bold uppercase tracking-widest animate-pulse">
           Generating Live Models...
        </div>
      ) : (
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={chartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
            <defs>
              <linearGradient id="colorEagles" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.3}/>
                <stop offset="95%" stopColor="#3b82f6" stopOpacity={0}/>
              </linearGradient>
              <linearGradient id="colorPhysical" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#10b981" stopOpacity={0.3}/>
                <stop offset="95%" stopColor="#10b981" stopOpacity={0}/>
              </linearGradient>
            </defs>
            <XAxis dataKey="month" stroke="#94a3b8" fontSize={12} tickLine={false} axisLine={false} />
            <YAxis stroke="#94a3b8" fontSize={12} tickLine={false} axisLine={false} />
            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
            <Tooltip contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }} />
            <Area type="monotone" dataKey="eaglesArena" name="Eagle's Arena Network" stroke="#3b82f6" strokeWidth={2} fillOpacity={1} fill="url(#colorEagles)" />
            <Area type="monotone" dataKey="attendance" name="PCI-KHT Obuasi" stroke="#10b981" strokeWidth={2} fillOpacity={1} fill="url(#colorPhysical)" />
          </AreaChart>
        </ResponsiveContainer>
      )}
    </div>
  );
}

export default AnalyticsChart;