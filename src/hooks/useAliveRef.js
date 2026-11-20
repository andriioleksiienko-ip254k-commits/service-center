import { useEffect, useRef } from 'react'

// Ознака, що компонент ще змонтований: після await не оновлюємо стан
// і не виконуємо перехід зі сторінки, з якої користувач уже пішов.
export default function useAliveRef() {
  const alive = useRef(false)

  useEffect(() => {
    alive.current = true
    return () => { alive.current = false }
  }, [])

  return alive
}
