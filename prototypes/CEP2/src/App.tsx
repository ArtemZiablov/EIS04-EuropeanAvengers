import { useCallback, useEffect, useState } from 'react'
import AnalyzingScreen from './components/AnalyzingScreen'
import ChooseScreen from './components/ChooseScreen'
import FeedbackScreen from './components/FeedbackScreen'
import SessionScreen from './components/SessionScreen'
import { packById } from './data/packs'

type Screen = 'choose' | 'session' | 'analyzing' | 'feedback'

const SCREENS: Screen[] = ['choose', 'session', 'analyzing', 'feedback']
const PACK_KEY = 'cep2-pack'

function screenFromHash(): Screen {
  const hash = window.location.hash.replace('#', '') as Screen
  return SCREENS.includes(hash) ? hash : 'choose'
}

function storedPackId(): string | null {
  try {
    return localStorage.getItem(PACK_KEY)
  } catch {
    return null
  }
}

export default function App() {
  const [screen, setScreen] = useState<Screen>(screenFromHash)
  // Kept in localStorage so a reload mid-session does not lose the topic.
  const [packId, setPackId] = useState<string | null>(storedPackId)

  useEffect(() => {
    const sync = () => setScreen(screenFromHash())
    window.addEventListener('hashchange', sync)
    return () => window.removeEventListener('hashchange', sync)
  }, [])

  const selectPack = useCallback((id: string) => {
    setPackId(id)
    try {
      localStorage.setItem(PACK_KEY, id)
    } catch {
      /* the session still works without persistence */
    }
  }, [])

  const go = useCallback((next: Screen) => {
    window.location.hash = next
    setScreen(next)
  }, [])

  const pack = packById(packId)

  // Deep-linking past the chooser without a topic lands back on it.
  if (!pack && screen !== 'choose') {
    return <ChooseScreen selected={undefined} onSelect={selectPack} onStart={() => go('session')} />
  }

  switch (screen) {
    case 'session':
      return <SessionScreen pack={pack!} onFinish={() => go('analyzing')} />
    case 'analyzing':
      return <AnalyzingScreen onDone={() => go('feedback')} />
    case 'feedback':
      return <FeedbackScreen pack={pack!} onRestart={() => go('choose')} />
    default:
      return <ChooseScreen selected={pack} onSelect={selectPack} onStart={() => go('session')} />
  }
}
