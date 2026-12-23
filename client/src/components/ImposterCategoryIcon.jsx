const iconPaths = {
  Animals: 'M7 15c2-1 3-3 5-3s3 2 5 3c3 3 0 6-2 5l-3-1-3 1c-2 1-5-2-2-5Z M6 11a2 2 0 1 0 0-4 2 2 0 0 0 0 4Z M10 7a2 2 0 1 0 0-4 2 2 0 0 0 0 4Z M15 7a2 2 0 1 0 0-4 2 2 0 0 0 0 4Z M19 11a2 2 0 1 0 0-4 2 2 0 0 0 0 4Z',
  Food: 'M4 3v6a3 3 0 0 0 6 0V3M7 3v18m12 0V3c-3 2-5 5-5 9h5',
  Movies: 'M3 9h18v12H3zm0 0-1-5 17-3 1 5L3 9ZM6 3l4 4m2-5 4 4',
  Sports: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20ZM2 12h20M12 2v20M5 5c4 4 4 10 0 14m14-14c-4 4-4 10 0 14',
  Video_Games: 'M8 7h8c3 0 5 2 6 8 0 3-2 4-4 2l-2-2H8l-2 2c-2 2-4 1-4-2 1-6 3-8 6-8Zm-1 3v4m-2-2h4m6-1h.01m3 2h.01',
  Professions: 'M3 7h18v13H3zm5 0V4h8v3M3 12l7 2h4l7-2m-9 0v4',
  Celebrities: 'm12 2 3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1 3-6Z',
  Countries: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20ZM2 12h20M12 2c-5 4-5 16 0 20 5-4 5-16 0-20Z',
  Cities: 'M2 21h20M4 21V9h5v12m0 0V3h6v18m0 0V11h5v10M11 7h2m-2 4h2m-2 4h2',
  Superheroes: 'M12 2c3 2 6 3 9 3 0 8-3 13-9 17C6 18 3 13 3 5c3 0 6-1 9-3Zm1 5-4 6h4l-2 4 5-6h-4l1-4Z',
  Brands: 'M3 3h8l10 10-8 8L3 11V3Zm4 4h.01',
  Instruments: 'M10 18V5l10-2v13M10 18c0 3-6 4-6 1s6-4 6-1Zm10-2c0 3-6 4-6 1s6-4 6-1ZM10 9l10-2',
  Technology: 'M6 6h12v12H6zm3 3h6v6H9zM3 9h3m-3 6h3m12-6h3m-3 6h3M9 3v3m6-3v3m-6 12v3m6-3v3',
  Clothing: 'm8 3-6 4 3 5 3-2v11h8V10l3 2 3-5-6-4c0 4-8 4-8 0Z',
  School: 'm2 9 10-5 10 5-10 5-10-5Zm4 2v5c3 4 9 4 12 0v-5m4-2v7',
  Body: 'M12 7a2 2 0 1 0 0-4 2 2 0 0 0 0 4ZM4 10l8 2 8-2m-8 2v4l-4 5m4-5 4 5',
  Hobbies: 'M12 4c-4-2-10 1-10 7 0 5 4 9 9 9 3 0 4-2 2-4-1-1 0-2 2-2h3c4 0 5-6 1-9-2-2-5-2-7-1ZM6 11h.01m3-4h.01m5 0h.01m4 3h.01',
  Gen_Z: 'M7 3h10a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Zm3 15h4m-2-11 1.1 2.9L16 11l-2.9 1.1L12 15l-1.1-2.9L8 11l2.9-1.1L12 7Z',
  '1980s': 'M4 5h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2Zm2 14 2-4h8l2 4M10 10h4M10 10a2 2 0 1 1-4 0 2 2 0 0 1 4 0Zm8 0a2 2 0 1 1-4 0 2 2 0 0 1 4 0Z',
  Anime: 'M2 12c3-5 6-6 10-6s7 1 10 6c-3 5-6 6-10 6s-7-1-10-6Zm10 3a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM2 6l3 2m17-2-3 2',
  Clash_Royale: 'm3 7 5 4 4-7 4 7 5-4-2 11H5L3 7Zm2 14h14',
  TV_Shows: 'M3 7h18v13H3zm4-5 5 5 5-5m-4 2h.01M7 12h6m-6 4h6m4-4h.01m0 4h.01',
  Colors: 'M3 5h8v13a4 4 0 0 1-8 0V5Zm8 5 5-4 5 6-10 8M7 9h.01M7 13h.01M7 18h.01m8-6h.01m2-2h.01',
  Vehicles: 'm3 13 2-6h14l2 6v6h-3v-2H6v2H3v-6Zm0 0h18m-14 2h.01m10 0h.01',
  Furniture: 'M4 12V8a3 3 0 0 1 3-3h10a3 3 0 0 1 3 3v4M4 18v2m16-2v2M2 13a2 2 0 0 1 4 0v2h12v-2a2 2 0 0 1 4 0v5H2z',
  Weather: 'M6 16a4 4 0 0 1-.4-8 6 6 0 0 1 11.5 1.3A3.5 3.5 0 1 1 18 16H6Zm2 2-1 3m6-3-1 3m6-3-1 3',
  Nature: 'M12 22v-8m0 3c-6 0-9-3-9-8 4 0 8 2 9 8Zm0-2c0-7 3-11 9-12 0 7-3 11-9 12Z',
  'Board Games': 'M4 4h16v16H4zM8 8h.01m8 0h.01m-4 4h.01m-4 4h.01m8 0h.01',
  'School Supplies': 'm4 16-1 5 5-1L21 7l-4-4L4 16Zm0 0 4 4m6-14 4 4',
  'Kitchen Tools': 'M3 8h18v3H3zm2 3v6a3 3 0 0 0 3 3h8a3 3 0 0 0 3-3v-6M9 8V5h6v3',
  'Amusement Parks': 'M12 17a7 7 0 1 0 0-14 7 7 0 0 0 0 14ZM6 22l6-12 6 12M4 22h16M5 10h14M12 3v14',
  'Camping Gear': 'm2 21 10-17 10 17H2Zm6 0 4-8 4 8',
}

const surpriseIcon = 'M9 8a3 3 0 1 1 5 2c-1 1-2 2-2 4m0 4h.01'

export default function ImposterCategoryIcon({ category }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.45" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={iconPaths[category] ?? surpriseIcon} />
    </svg>
  )
}
