export default function Hero({ onVoiceClick }) {
  return (
    <main className="flex-1 flex flex-col items-center justify-center relative z-10 px-margin mt-20 pointer-events-none">
      {/* Hero Copy */}
      <div className="text-center max-w-3xl mb-stack-lg">
        <h1 className="font-mono text-5xl md:text-7xl font-bold text-white mb-6 tracking-tighter drop-shadow-lg">
          INVERTED <span style={{ color: '#61dca3', textShadow: '0 0 20px rgba(97,220,163,0.5)' }}>[AERO]</span> INDEX
        </h1>
        <p className="font-mono text-lg md:text-xl text-[#c4c5d7] bg-black/40 inline-block px-4 py-2 rounded border border-[#61dca3]/20 shadow-[0_0_15px_rgba(97,220,163,0.05)]">
          &gt; Querying over 100,000 URLs... providing answers within seconds<span className="animate-pulse text-[#61dca3]">_</span>
        </p>
      </div>

      {/* Massive Glassmorphism Search Bar */}
      <div className="w-full max-w-5xl relative">
        {/* Ambient Glow Behind Search */}
        <div className="absolute -inset-1 bg-gradient-to-r from-[#2b4539]/60 to-[#61dca3]/40 rounded-lg blur-lg opacity-60"></div>
        
        <div className="relative bg-black/50 backdrop-blur-md border border-[#61dca3]/30 rounded-lg p-2 shadow-[0_0_30px_rgba(97,220,163,0.15)] flex items-center gap-2 pointer-events-auto transition-all hover:border-[#61dca3]/60">
         
          
          {/* Main Input */}
           <div className="flex-1 flex   items-center px-4 relative">
            <span className="material-symbols-outlined text-[#61dca3] text-2xl absolute left-4">search</span>
            <input 
              className="w-full bg-transparent border-none focus:ring-0 font-mono text-headline-md text-white placeholder:text-[#61dca3]/40 pl-12 pr-4 h-full py-4 outline-none" 
              placeholder="> query_system_records..." 
              type="text"
            />
          </div> 
          
          {/* Voice Search Action Button */}
           <button 
            onClick={onVoiceClick}
            className="w-16 h-16 flex items-center justify-center rounded-md bg-[#2b4539]/80 border border-[#61dca3]/50 shadow-[0_0_15px_rgba(97,220,163,0.3)] hover:shadow-[0_0_25px_rgba(97,220,163,0.6)] hover:bg-[#61dca3]/20 transition-all cursor-pointer group"
          >
            <span className="material-symbols-outlined text-[#61dca3] text-[32px] group-hover:scale-110 transition-transform" style={{ fontVariationSettings: "'FILL' 1" }}>mic</span>
          </button> 
        </div>
      </div>

     
    </main>
  );
}
