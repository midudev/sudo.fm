import { PAGE_LINKS } from '../../shared/site.ts'

/** What this is, for somebody who just arrived. It leaves when the music starts. */
export const StartAbout = ({ trackCount }: { trackCount: number }) => (
  <div className="about">
    <h1 className="about-title">Radio lo-fi para estudiar y trabajar</h1>
    <p>{`${trackCount} canciones instrumentales, sin voces ni anuncios.`}</p>
    <nav className="about-links" aria-label="Canales y canciones">
      {PAGE_LINKS.map(({ path, label }) => (
        <a key={path} href={path}>
          {label}
        </a>
      ))}
    </nav>
  </div>
)
