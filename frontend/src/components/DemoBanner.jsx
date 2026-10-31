// frontend/src/components/DemoBanner.jsx
export default function DemoBanner() {
  if (import.meta.env.VITE_DEMO_MODE !== 'true') return null;
  return (
    <>
      <style>{`body { padding-top: 24px; }`}</style>
      <div className="fixed top-0 left-0 md:left-[200px] right-0 z-[90] h-6 bg-amber-500 text-white text-[10px] font-bold uppercase tracking-widest flex items-center justify-center shadow-sm select-none">
        🎭 Demo Mode · Sample data only · Refresh resets all changes · real website https://pcikht.delofy.com
      </div>
    </>
  );
}