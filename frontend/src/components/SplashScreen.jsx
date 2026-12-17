export default function SplashScreen() {
  return (
    <div className="fixed inset-0 z-50 bg-teal-800 text-white flex flex-col items-center justify-center p-6">
      <div className="w-24 h-24 rounded-3xl bg-teal-900/60 border border-teal-500/50 flex items-center justify-center shadow-xl mb-5">
        <img src="/icon.svg" alt="SirkularNusantara" className="w-16 h-16" />
      </div>
      <h1 className="text-2xl font-extrabold tracking-tight">SirkularNusantara</h1>
      <p className="text-xs text-teal-100 mt-1.5">Ekosistem Pengelolaan Sampah Terpadu</p>
      <div className="mt-8 w-8 h-8 border-3 border-teal-200 border-t-transparent rounded-full animate-spin" />
    </div>
  );
}
