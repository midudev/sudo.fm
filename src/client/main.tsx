import { StrictMode, Suspense, lazy } from 'react'
import { createRoot } from 'react-dom/client'
import { tracks } from 'virtual:catalog'
import { startAnalytics } from './analytics/index.ts'
import { createLikes } from './likes.ts'
import { connectMediaSession } from './player/mediaSession.ts'
import { createRadio } from './player/radio.ts'
import { RadioApp } from './radio/RadioApp.tsx'
import './styles/global.css'

const AdminPage = lazy(() => import('./admin/AdminPage.tsx').then((m) => ({ default: m.AdminPage })))

const root = createRoot(document.getElementById('root')!)

if (/^\/admin\/?$/.test(window.location.pathname)) {
  root.render(
    <StrictMode>
      <Suspense fallback={<p className="admin-loading">loading…</p>}>
        <AdminPage />
      </Suspense>
    </StrictMode>,
  )
} else {
  // Created once, outside React: re-renders can never touch the <audio>.
  const radio = createRadio(tracks)
  const likes = createLikes()
  if (tracks.length > 0) {
    connectMediaSession(radio)
    startAnalytics(radio)
    void likes.load()
  }
  void radio.init()

  root.render(
    <StrictMode>
      <RadioApp radio={radio} likes={likes} />
    </StrictMode>,
  )
}
