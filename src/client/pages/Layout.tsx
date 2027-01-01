import type { ReactNode } from 'react'
import { PAGE_LINKS } from '../../shared/site.ts'

interface Props {
  /** Path of this page, to leave it out of the links. */
  path?: string
  cover: string
  coverAlt: string
  heading: string
  lead: string
  action: { href: string; label: string }
  children?: ReactNode
}

export const coverUrl = (path: string): string => `/covers${path}.webp`

/** Plain pages: no JavaScript, one picture and text. */
export const Layout = ({ path, cover, coverAlt, heading, lead, action, children }: Props) => (
  <>
    <header className="cover">
      <img src={cover} width={480} height={270} alt={coverAlt} fetchPriority="high" />
      <a className="brand" href="/">
        sudo.fm
      </a>
      <div className="cover-text">
        <h1>{heading}</h1>
        <p>{lead}</p>
        <a className="solid-btn" href={action.href}>
          {action.label}
        </a>
      </div>
    </header>
    <main>{children}</main>
    <footer>
      <nav aria-label="Canales y canciones">
        <a href="/">Toda la radio</a>
        {PAGE_LINKS.filter((page) => page.path !== path).map((page) => (
          <a key={page.path} href={page.path}>
            {page.label}
          </a>
        ))}
      </nav>
    </footer>
  </>
)
