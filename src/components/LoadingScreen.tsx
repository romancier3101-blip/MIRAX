export function LoadingScreen() {
  return (
    <div className="fixed inset-0 bg-mirax-bg flex flex-col items-center justify-center gap-6">
      {/* Logo animé */}
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="80" height="80" className="animate-pulse-slow">
        <polygon points="32,4 56,18 56,46 32,60 8,46 8,18" fill="#0a0a0f" stroke="#3b82f6" strokeWidth="1.5"/>
        <line x1="32" y1="14" x2="32" y2="50" stroke="#3b82f6" strokeWidth="1.5" strokeLinecap="round"/>
        <line x1="14" y1="32" x2="50" y2="32" stroke="#3b82f6" strokeWidth="1.5" strokeLinecap="round"/>
        <circle cx="32" cy="32" r="6" fill="none" stroke="#3b82f6" strokeWidth="2"/>
        <circle cx="32" cy="32" r="2" fill="#3b82f6"/>
        <path d="M32,14 L32,20" stroke="#dc2626" strokeWidth="2" strokeLinecap="round"/>
        <path d="M50,32 L44,32" stroke="#dc2626" strokeWidth="2" strokeLinecap="round"/>
        <path d="M32,50 L32,44" stroke="#166534" strokeWidth="2" strokeLinecap="round"/>
        <path d="M14,32 L20,32" stroke="#166534" strokeWidth="2" strokeLinecap="round"/>
      </svg>
      <div className="text-center">
        <h1 className="text-2xl font-bold text-white tracking-widest">MIRAX</h1>
        <p className="text-sm text-gray-500 mt-1">Chargement...</p>
      </div>
      {/* Barre de progression */}
      <div className="w-48 h-0.5 bg-mirax-border rounded-full overflow-hidden">
        <div className="h-full bg-accent-blue rounded-full animate-[loading_1.5s_ease-in-out_infinite]"
          style={{ animation: 'loading 1.5s ease-in-out infinite' }}
        />
      </div>
      <style>{`
        @keyframes loading {
          0% { width: 0%; margin-left: 0; }
          50% { width: 60%; margin-left: 20%; }
          100% { width: 0%; margin-left: 100%; }
        }
      `}</style>
    </div>
  )
}
