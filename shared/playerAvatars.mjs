export const playerAvatars = [
  { icon: '🐯', label: 'Tiger' },
  { icon: '🐱', label: 'Cat' },
  { icon: '🦊', label: 'Fox' },
  { icon: '🐸', label: 'Frog' },
  { icon: '🐼', label: 'Panda' },
  { icon: '🐙', label: 'Octopus' },
  { icon: '🦉', label: 'Owl' },
  { icon: '🐵', label: 'Monkey' },
]

export function isPlayerAvatar(icon) {
  return playerAvatars.some(avatar => avatar.icon === icon)
}
