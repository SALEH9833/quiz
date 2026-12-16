import { useEffect, useRef, useState } from 'react'

// Le contenu apparaît en glissant quand il arrive à l'écran (une seule fois).
// Sans animation si le système demande moins de mouvements.
export function Apparition({ children, delai = 0, className = '', as: Balise = 'div', ...reste }) {
  const ref = useRef(null)
  const [visible, setVisible] = useState(() => !('IntersectionObserver' in window)
    || Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches))
  useEffect(() => {
    const el = ref.current
    if (!el || visible) return
    const obs = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) { setVisible(true); obs.disconnect() }
    }, { rootMargin: '0px 0px -8% 0px' })
    obs.observe(el)
    return () => obs.disconnect()
  }, [visible])
  return (
    <Balise ref={ref} className={`apparition${visible ? ' visible' : ''} ${className}`.trim()} style={{ '--delai': `${delai}ms` }} {...reste}>
      {children}
    </Balise>
  )
}
