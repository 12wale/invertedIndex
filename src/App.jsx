import { useState } from 'react'

import Hero from './components/Hero'
import VoiceModal from './components/VoiceModal'
import LetterGlitch from './components/LetterGlitch';
function App() {
  const [isVoiceModalOpen, setIsVoiceModalOpen] = useState(false)
  
  return (
    <>
    
<div className="absolute inset-0 z-0 opacity-50">
  <LetterGlitch
    glitchSpeed={50}
    centerVignette={true}
    outerVignette={false}
    smooth={true}
  />
</div>
      <Hero onVoiceClick={() => setIsVoiceModalOpen(true)} />
      <VoiceModal isOpen={isVoiceModalOpen} onClose={() => setIsVoiceModalOpen(false)} />
    </>
  )
}

export default App
