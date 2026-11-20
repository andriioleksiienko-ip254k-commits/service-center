import { useEffect } from 'react'
import { useLocation } from 'react-router'

// Л 4: нова сторінка відкривається з початку.
// Залежність лише від pathname: зміна параметрів пошуку (?q, ?tag, ?available)
// сторінку не прокручує, користувач лишається в тій самій частині каталогу.
// behavior: 'instant' — без анімації прокрутки.
export default function ScrollToTop() {
  const { pathname } = useLocation()

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' })
  }, [pathname])

  return null
}
