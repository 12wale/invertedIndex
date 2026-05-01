import { useState, useEffect, useRef } from 'react';

export default function Hero({ onVoiceClick }) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [displayedResults, setDisplayedResults] = useState([]);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const [suggestions, setSuggestions] = useState([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [activeSuggestion, setActiveSuggestion] = useState(-1);
  const [isListening, setIsListening] = useState(false);
  const [voiceError, setVoiceError] = useState('');
  const RESULTS_PER_PAGE = 5;

  const requestIdRef = useRef(0);
  const inputRef = useRef(null);
  const suggestionsRef = useRef(null);

  // ── Search ──────────────────────────────────────────────
  const fetchResults = async (searchQuery) => {
    if (!searchQuery.trim()) {
      setResults([]);
      setDisplayedResults([]);
      setLoading(false);
      return;
    }
    const currentId = ++requestIdRef.current;
    setLoading(true);
    try {
      const url = `http://127.0.0.1:5000/search?q=${encodeURIComponent(searchQuery.trim())}`;
      const response = await fetch(url);
      const data = await response.json();
      if (currentId === requestIdRef.current) {
        setResults(data);
        setDisplayedResults(data.slice(0, RESULTS_PER_PAGE));
        setPage(1);
        setLoading(false);
      }
    } catch (error) {
      if (currentId === requestIdRef.current) {
        console.error('Search error:', error);
        setLoading(false);
      }
    }
  };

  useEffect(() => {
    if (!query.trim()) {
      setResults([]);
      setDisplayedResults([]);
      setLoading(false);
      return;
    }
    const timer = setTimeout(() => {
      fetchResults(query);
    }, 500);
    return () => clearTimeout(timer);
  }, [query]);

  // ── Autocomplete ────────────────────────────────────────
  const fetchSuggestions = async (searchQuery) => {
    if (!searchQuery.trim()) {
      setSuggestions([]);
      setShowSuggestions(false);
      return;
    }
    try {
      const url = `http://127.0.0.1:5000/autocomplete?q=${encodeURIComponent(searchQuery.trim())}`;
      const response = await fetch(url);
      const data = await response.json();
      setSuggestions(data);
      setShowSuggestions(data.length > 0);
      setActiveSuggestion(-1);
    } catch (e) {
      setSuggestions([]);
      setShowSuggestions(false);
    }
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchSuggestions(query);
    }, 200); // faster than search debounce
    return () => clearTimeout(timer);
  }, [query]);

  // Close suggestions when clicking outside
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (
        suggestionsRef.current && !suggestionsRef.current.contains(e.target) &&
        inputRef.current && !inputRef.current.contains(e.target)
      ) {
        setShowSuggestions(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleSelectSuggestion = (suggestion) => {
    setQuery(suggestion);
    setSuggestions([]);
    setShowSuggestions(false);
    setActiveSuggestion(-1);
    fetchResults(suggestion);
    inputRef.current?.focus();
  };

  const handleKeyDown = (e) => {
    if (!showSuggestions || suggestions.length === 0) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveSuggestion((prev) => Math.min(prev + 1, suggestions.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveSuggestion((prev) => Math.max(prev - 1, -1));
    } else if (e.key === 'Enter' && activeSuggestion >= 0) {
      e.preventDefault();
      handleSelectSuggestion(suggestions[activeSuggestion]);
    } else if (e.key === 'Escape') {
      setShowSuggestions(false);
      setActiveSuggestion(-1);
    }
  };

  // ── WAV Encoder (no external library needed) ───────────────
  const encodeWAV = (pcmChunks, sampleRate) => {
    const totalSamples = pcmChunks.reduce((s, c) => s + c.length, 0);
    const int16 = new Int16Array(totalSamples);
    let offset = 0;
    for (const chunk of pcmChunks) {
      for (let i = 0; i < chunk.length; i++) {
        int16[offset++] = Math.max(-32768, Math.min(32767, chunk[i] * 32768));
      }
    }
    const buf = new ArrayBuffer(44 + int16.byteLength);
    const view = new DataView(buf);
    const writeStr = (o, s) => { for (let i = 0; i < s.length; i++) view.setUint8(o + i, s.charCodeAt(i)); };
    writeStr(0, 'RIFF');
    view.setUint32(4, 36 + int16.byteLength, true);
    writeStr(8, 'WAVE'); writeStr(12, 'fmt ');
    view.setUint32(16, 16, true); view.setUint16(20, 1, true);
    view.setUint16(22, 1, true); view.setUint32(24, sampleRate, true);
    view.setUint32(28, sampleRate * 2, true); view.setUint16(32, 2, true);
    view.setUint16(34, 16, true); writeStr(36, 'data');
    view.setUint32(40, int16.byteLength, true);
    new Uint8Array(buf, 44).set(new Uint8Array(int16.buffer));
    return new Blob([buf], { type: 'audio/wav' });
  };

  // ── Voice Search ─────────────────────────────────────────
  const startVoiceSearch = async () => {
    if (isListening) {
      setIsListening(false);
      return;
    }

    setVoiceError('');
    let stream, audioContext, processor, source;

    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch (e) {
      setVoiceError('Microphone access denied. Please allow microphone in browser settings.');
      setTimeout(() => setVoiceError(''), 5000);
      return;
    }

    audioContext = new (window.AudioContext || window.webkitAudioContext)({ sampleRate: 16000 });
    source = audioContext.createMediaStreamSource(stream);
    processor = audioContext.createScriptProcessor(4096, 1, 1);
    const pcmChunks = [];

    processor.onaudioprocess = (e) => {
      pcmChunks.push(new Float32Array(e.inputBuffer.getChannelData(0)));
    };

    source.connect(processor);
    processor.connect(audioContext.destination);
    setIsListening(true);

    // Auto-stop after 6 seconds
    setTimeout(async () => {
      processor.disconnect(); source.disconnect();
      stream.getTracks().forEach(t => t.stop());
      audioContext.close();
      setIsListening(false);

      if (pcmChunks.length === 0) {
        setVoiceError('No audio captured. Please try again.');
        setTimeout(() => setVoiceError(''), 4000);
        return;
      }

      const wavBlob = encodeWAV(pcmChunks, 16000);
      const formData = new FormData();
      formData.append('audio', wavBlob, 'voice.wav');

      try {
        const res = await fetch('http://127.0.0.1:5000/transcribe', { method: 'POST', body: formData });
        const data = await res.json();
        if (data.text) {
          setQuery(data.text);
          fetchResults(data.text);
        } else {
          setVoiceError(data.error || 'Could not understand. Please speak clearly.');
          setTimeout(() => setVoiceError(''), 5000);
        }
      } catch (err) {
        setVoiceError('Could not reach transcription server. Is the backend running?');
        setTimeout(() => setVoiceError(''), 5000);
      }
    }, 6000);
  };

  // ── Pagination ──────────────────────────────────────────
  const handleShowMore = () => {
    const nextPage = page + 1;
    setDisplayedResults(results.slice(0, nextPage * RESULTS_PER_PAGE));
    setPage(nextPage);
  };

  const createHighlightLink = (url, searchQuery) => {
    const encodedUrl = encodeURIComponent(url);
    const encodedQuery = encodeURIComponent(searchQuery.trim());
    return `http://127.0.0.1:5000/view?url=${encodedUrl}&q=${encodedQuery}`;
  };

  return (
    <main className="flex-1 flex flex-col items-center justify-center relative z-10 px-margin mt-20 pointer-events-none">
      {/* Hero Copy */}
      {results.length === 0 && !loading && (
        <div className="text-center max-w-3xl mb-stack-lg transition-all duration-500 ease-in-out">
          <h1 className="font-mono text-5xl md:text-7xl font-bold text-white mb-6 tracking-tighter drop-shadow-lg">
            INVERTED <span style={{ color: '#61dca3', textShadow: '0 0 20px rgba(97,220,163,0.5)' }}>[AERO]</span> INDEX
          </h1>
          <p className="font-mono text-lg md:text-xl text-[#c4c5d7] bg-black/40 inline-block px-4 py-2 rounded border border-[#61dca3]/20 shadow-[0_0_15px_rgba(97,220,163,0.05)]">
            &gt; Querying over 100,000 URLs... providing answers within seconds<span className="animate-pulse text-[#61dca3]">_</span>
          </p>
        </div>
      )}

      {/* Search Bar */}
      <div className="w-full max-w-5xl relative pointer-events-auto">
        {/* Ambient Glow */}
        <div className="absolute -inset-1 bg-gradient-to-r from-[#2b4539]/60 to-[#61dca3]/40 rounded-lg blur-lg opacity-60"></div>

        <div className="relative bg-black/50 backdrop-blur-md border border-[#61dca3]/30 rounded-lg p-2 shadow-[0_0_30px_rgba(97,220,163,0.15)] flex items-center gap-2 transition-all hover:border-[#61dca3]/60">
          {/* Input */}
          <div className="flex-1 flex items-center px-4 relative">
            <span className="material-symbols-outlined text-[#61dca3] text-2xl absolute left-4">search</span>
            <input
              ref={inputRef}
              className="w-full bg-transparent border-none focus:ring-0 font-mono text-headline-md text-white placeholder:text-[#61dca3]/40 pl-12 pr-4 h-full py-4 outline-none"
              placeholder="> query_system_records..."
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={handleKeyDown}
              onFocus={() => suggestions.length > 0 && setShowSuggestions(true)}
              autoComplete="off"
            />
          </div>

          {/* Voice Button */}
          <button
            onClick={startVoiceSearch}
            title={isListening ? 'Click to stop' : 'Click to speak'}
            className={`relative w-16 h-16 flex items-center justify-center rounded-md border transition-all cursor-pointer group ${
              isListening
                ? 'bg-red-500/30 border-red-400 shadow-[0_0_20px_rgba(239,68,68,0.5)]'
                : 'bg-[#2b4539]/80 border-[#61dca3]/50 shadow-[0_0_15px_rgba(97,220,163,0.3)] hover:shadow-[0_0_25px_rgba(97,220,163,0.6)] hover:bg-[#61dca3]/20'
            }`}
          >
            {isListening && (
              <span className="absolute inset-0 rounded-md border-2 border-red-400 animate-ping opacity-60" />
            )}
            <span
              className={`material-symbols-outlined text-[32px] transition-transform ${
                isListening ? 'text-red-400 scale-110' : 'text-[#61dca3] group-hover:scale-110'
              }`}
              style={{ fontVariationSettings: "'FILL' 1" }}
            >
              {isListening ? 'mic_off' : 'mic'}
            </span>
          </button>
        </div>

        {/* Voice Error / Listening Banner */}
        {(voiceError || isListening) && (
          <div className={`mt-2 px-4 py-2 rounded font-mono text-sm flex items-center gap-2 ${
            voiceError ? 'bg-red-900/40 border border-red-500/40 text-red-400' : 'bg-[#1a1a2e]/80 border border-[#61dca3]/30 text-[#61dca3] animate-pulse'
          }`}>
            <span className="material-symbols-outlined text-base" style={{ fontVariationSettings: "'FILL' 1" }}>
              {voiceError ? 'error' : 'mic'}
            </span>
            {voiceError || '> Listening... speak now'}
          </div>
        )}

        {/* Autocomplete Dropdown */}
        {showSuggestions && suggestions.length > 0 && (
          <div
            ref={suggestionsRef}
            className="absolute left-0 right-0 mt-1 z-50 bg-black/90 backdrop-blur-md border border-[#61dca3]/40 rounded-lg shadow-[0_0_25px_rgba(97,220,163,0.2)] overflow-hidden"
          >
            {suggestions.map((suggestion, idx) => (
              <button
                key={idx}
                onMouseDown={(e) => { e.preventDefault(); handleSelectSuggestion(suggestion); }}
                className={`w-full text-left px-5 py-3 font-mono text-sm flex items-center gap-3 transition-all border-b border-[#61dca3]/10 last:border-b-0 ${
                  idx === activeSuggestion
                    ? 'bg-[#61dca3]/20 text-[#61dca3]'
                    : 'text-[#c4c5d7] hover:bg-[#2b4539]/50 hover:text-[#61dca3]'
                }`}
              >
                <span className="material-symbols-outlined text-base opacity-60">history</span>
                {suggestion}
              </button>
            ))}
          </div>
        )}

        {/* Search Results */}
        {(loading || (query.trim() && results.length >= 0)) && query.trim() !== '' && (
          <div className="mt-4 bg-black/70 backdrop-blur-md border border-[#61dca3]/30 rounded-lg p-4 shadow-[0_0_30px_rgba(97,220,163,0.1)] w-full max-h-[60vh] overflow-y-auto pointer-events-auto scrollbar-thin scrollbar-thumb-[#61dca3]/50 scrollbar-track-transparent">
            {loading ? (
              <div className="text-center text-[#61dca3] font-mono py-8 animate-pulse">
                &gt; searching_index...
              </div>
            ) : results.length > 0 ? (
              <div className="flex flex-col gap-3">
                <div className="text-[#c4c5d7] font-mono text-sm mb-2 border-b border-[#61dca3]/20 pb-2">
                  &gt; Found {results.length} matches
                </div>
                {displayedResults.map((result, idx) => (
                  <a
                    key={idx}
                    href={createHighlightLink(result.url, query)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="block p-3 rounded bg-[#2b4539]/30 border border-transparent hover:border-[#61dca3]/40 hover:bg-[#2b4539]/50 transition-all group"
                  >
                    <div className="font-mono text-[#61dca3] text-sm md:text-base break-all group-hover:underline">
                      {result.url}
                    </div>
                    <div className="font-mono text-[#c4c5d7]/60 text-xs mt-1 flex justify-between">
                      <span>Score: {result.score}</span>
                      <span className="opacity-0 group-hover:opacity-100 transition-opacity">Open &gt;</span>
                    </div>
                  </a>
                ))}

                {results.length > displayedResults.length && (
                  <button
                    onClick={handleShowMore}
                    className="mt-4 py-2 px-4 w-full md:w-auto mx-auto rounded border border-[#61dca3]/40 text-[#61dca3] font-mono hover:bg-[#61dca3]/10 transition-all focus:outline-none"
                  >
                    [ SHOW_MORE ]
                  </button>
                )}
              </div>
            ) : (
              <div className="text-center text-[#c4c5d7]/80 font-mono py-8">
                &gt; No matches found for "{query}"
              </div>
            )}
          </div>
        )}
      </div>
    </main>
  );
}
