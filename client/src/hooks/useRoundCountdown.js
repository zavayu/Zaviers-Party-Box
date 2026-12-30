import { useEffect, useState } from 'react'

export function useRoundCountdown(deadline) {
  const [sample, setSample] = useState(() => Date.now())
  useEffect(() => {
    const timer = setInterval(() => setSample(Date.now()), 200)
    return () => clearInterval(timer)
  }, [])
  return Math.max(0, Math.ceil((deadline - sample) / 1000))
}

export function formatCountdown(seconds) {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
}
