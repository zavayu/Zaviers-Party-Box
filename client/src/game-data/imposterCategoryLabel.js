export function categoryLabel(category) {
  if (category === 'VideoGames') return 'Video Games'
  if (category === 'Animes') return 'Anime'
  if (category === 'Board Games') return 'Tabletop Games'
  return category?.replace(/_/g, ' ')
}
