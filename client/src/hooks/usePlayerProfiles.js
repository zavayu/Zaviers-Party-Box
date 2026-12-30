import { useState } from 'react'

import { playerAvatars } from '../../../shared/playerAvatars.mjs'

const playerIcons = playerAvatars.map(({ icon }) => icon)

export default function usePlayerProfiles() {
  const [profiles, setProfiles] = useState([])

  const updateProfile = (index, update) => {
    setProfiles(previous => {
      const next = [...previous]
      const profile = previous[index] ?? {}
      next[index] = { ...profile, ...update(profile) }
      return next
    })
  }

  const setPlayerName = (index, name) => updateProfile(index, () => ({ name }))

  const cyclePlayerIcon = index => {
    updateProfile(index, profile => {
      const first = index % playerIcons.length
      const current = playerIcons.indexOf(profile.icon)
      const next = current < 0 ? first : (current + 1) % playerIcons.length
      return { icon: current >= 0 && next === first ? undefined : playerIcons[next] }
    })
  }

  const playersForRound = count => Array.from({ length: count }, (_, index) => ({
    name: profiles[index]?.name?.trim() || `Player ${index + 1}`,
    icon: profiles[index]?.icon,
  }))

  const resetProfiles = () => setProfiles([])

  return { profiles, setPlayerName, cyclePlayerIcon, playersForRound, resetProfiles }
}
