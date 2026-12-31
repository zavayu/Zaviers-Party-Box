const paper = 'var(--card-paper)'
const blue = 'var(--table-blue)'
const red = 'var(--card-red)'
const gold = '#ebc77e'

function ClueCrewCards() {
  return (
    <>
      <g transform="rotate(-12 105 72)">
        <rect x="49" y="39" width="138" height="70" rx="9" fill={gold} />
        <rect x="55" y="45" width="126" height="58" rx="5" stroke={blue} />
      </g>
      <g transform="rotate(8 127 71)">
        <rect x="59" y="35" width="138" height="70" rx="9" fill={paper} />
        <rect x="65" y="41" width="126" height="58" rx="5" stroke={red} />
        <path d="M78 70l5-7 5 7-5 7Zm90 0 5-7 5 7-5 7Z" fill={red} />
        <text x="128" y="84" fill={red} fontSize="41">?</text>
      </g>
    </>
  )
}

const covers = {
  imposter: (
    <>
      <g transform="rotate(-15 103 75)">
        <rect x="70" y="21" width="64" height="104" rx="8" fill={blue} stroke={paper} strokeWidth="2" />
        <rect x="76" y="27" width="52" height="92" rx="4" fill="none" stroke={paper} />
      </g>
      <g transform="rotate(12 144 72)">
        <rect x="107" y="16" width="70" height="110" rx="8" fill={paper} />
        <rect x="113" y="22" width="58" height="98" rx="4" fill="none" stroke={red} strokeWidth="1.5" />
        <path d="m142 47 24 24-24 24-24-24z" fill={red} />
        <text x="142" y="80" fill={paper} fontSize="26">?</text>
      </g>
    </>
  ),
  outlier: (
    <>
      <g fill={paper} transform="rotate(-9 105 67)">
        <rect x="55" y="28" width="108" height="26" rx="5" />
        <rect x="52" y="60" width="108" height="26" rx="5" />
        <rect x="56" y="92" width="108" height="26" rx="5" />
        <path d="M65 41h53M62 73h53M66 105h53" stroke={blue} strokeWidth="2" />
      </g>
      <g transform="rotate(12 147 74)">
        <rect x="95" y="58" width="106" height="29" rx="6" fill={red} stroke={paper} strokeWidth="2" />
        <path d="M108 73h49m17-5 10 10m0-10-10 10" fill="none" stroke={paper} strokeWidth="2" strokeLinecap="round" />
      </g>
    </>
  ),
  clue: <ClueCrewCards />,
  wordle: (
    <g transform="rotate(-7 120 72)">
      {['S', 'T', 'A', 'R', 'E', 'P', 'L', 'A', 'Y', 'S'].map((letter, index) => {
        const x = 34 + (index % 5) * 35
        const y = index < 5 ? 40 : 77
        const fill = [2, 7].includes(index) ? gold : [5, 6, 8].includes(index) ? red : paper
        return (
          <g key={index}>
            <rect x={x} y={y} width="31" height="31" rx="4" fill={fill} />
            <text x={x + 15.5} y={y + 22} fill={fill === red ? paper : blue} fontSize="18">{letter}</text>
          </g>
        )
      })}
    </g>
  ),
  'word-chain': (
    <>
      <g transform="rotate(-11 87 57)">
        <rect x="35" y="29" width="103" height="55" rx="8" fill={paper} />
        <text x="86" y="65" fill={blue} fontSize="25">APP<tspan fill={red}>LE</tspan></text>
      </g>
      <g transform="rotate(8 151 97)">
        <rect x="89" y="71" width="123" height="55" rx="8" fill={gold} />
        <text x="151" y="107" fill={blue} fontSize="25"><tspan fill={red}>LE</tspan>MON</text>
      </g>
    </>
  ),
  hunt: (
    <g transform="rotate(7 120 72)">
      <rect x="65" y="16" width="110" height="112" rx="10" fill={blue} stroke={paper} />
      {['W', 'I', 'N', 'O', 'R', 'D', 'S', 'E', 'T'].map((letter, index) => {
        const x = 72 + (index % 3) * 33
        const y = 24 + Math.floor(index / 3) * 33
        const traced = [0, 3, 4, 5].includes(index)
        return (
          <g key={index}>
            <rect x={x} y={y} width="30" height="30" rx="4" fill={traced ? gold : paper} />
            <text x={x + 15} y={y + 21} fill={blue} fontSize="17">{letter}</text>
          </g>
        )
      })}
      <path d="M80 44v33h66" fill="none" stroke={red} strokeWidth="2" strokeLinecap="round" />
    </g>
  ),
  local: (
    <>
      <g transform="rotate(-18 105 75)" fill={gold}>
        <rect x="64" y="23" width="76" height="102" rx="8" />
        <rect x="70" y="29" width="64" height="90" rx="4" fill="none" stroke={blue} />
      </g>
      <g transform="rotate(13 140 67)">
        <rect x="105" y="17" width="70" height="105" rx="8" fill={paper} />
        <rect x="111" y="23" width="58" height="93" rx="4" fill="none" stroke={red} strokeWidth="1.5" />
        <path d="M140 86c-9-8-20-15-20-26 0-12 15-15 20-5 5-10 20-7 20 5 0 11-11 18-20 26Z" fill={red} />
      </g>
    </>
  ),
  online: (
    <>
      <path d="M75 90 120 40l45 50" fill="none" stroke={gold} strokeWidth="2" strokeDasharray="4 5" />
      {[[75, 91], [120, 41], [165, 91]].map(([x, y]) => (
        <g key={x} transform={`translate(${x} ${y})`}>
          <circle r="23" fill={paper} stroke={gold} strokeWidth="2" />
          <circle cy="-5" r="5" fill={red} />
          <path d="M-10 10a10 10 0 0 1 20 0" fill="none" stroke={red} strokeWidth="3" strokeLinecap="round" />
        </g>
      ))}
    </>
  ),
}

const iconBounds = {
  imposter: '52 4 142 134',
  outlier: '43 17 170 113',
  clue: '39 17 169 110',
  wordle: '23 29 194 91',
  'word-chain': '29 19 189 117',
  hunt: '54 7 132 130',
}

export function GameIcon({ kind, className }) {
  if (kind === 'sketch-party') {
    return <span className={`${className} game-sketch-mark`} aria-hidden="true" />
  }
  if (kind === 'doodle-relay') {
    return <span className={`${className} game-doodle-mark`} aria-hidden="true" />
  }

  return (
    <svg className={className} viewBox={iconBounds[kind]} fill="none" fontFamily="Georgia, serif" fontWeight="700" textAnchor="middle" aria-hidden="true">
      {covers[kind]}
    </svg>
  )
}

export default function GameCover({ kind }) {
  if (kind === 'sketch-party') {
    return <span className="game-cover game-sketch-mark" data-cover={kind} aria-hidden="true" />
  }
  if (kind === 'doodle-relay') {
    return <span className="game-cover game-doodle-mark" data-cover={kind} aria-hidden="true" />
  }

  return (
    <span className="game-cover" data-cover={kind} aria-hidden="true">
      <svg viewBox="0 0 240 144" fill="none" fontFamily="Georgia, serif" fontWeight="700" textAnchor="middle">
        <path d="M23 44v-20h20m154 0h20v20m0 56v20h-20m-154 0H23v-20" stroke={paper} opacity=".4" />
        {covers[kind]}
      </svg>
    </span>
  )
}
