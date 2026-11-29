import { useEffect, useRef } from 'react'

export default function useAliveRef() {
  const alive = useRef(false)

  useEffect(() => {
    alive.current = true
    return () => { alive.current = false }
  }, [])

  return alive
}
