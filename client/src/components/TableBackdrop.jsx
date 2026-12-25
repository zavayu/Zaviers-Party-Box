export default function TableBackdrop() {
  return (
    <div className="game-table-backdrop" aria-hidden="true">
      <svg className="game-table-corner-card" viewBox="0 0 198 270">
        <rect x="3" y="3" width="192" height="264" rx="17" fill="currentColor" fillOpacity=".14" stroke="currentColor" strokeWidth="2" />
        <rect x="13" y="13" width="172" height="244" rx="10" fill="none" stroke="currentColor" strokeWidth="2" />
        <path d="M99 59l61 76-61 76-61-76zM99 73l51 62-51 62-51-62z" fill="none" stroke="currentColor" strokeWidth="1.5" />
        <path d="M99 99c4 22 13 32 31 36-18 4-27 14-31 36-4-22-13-32-31-36 18-4 27-14 31-36ZM29 24l8 11-8 11-8-11zM169 224l8 11-8 11-8-11z" fill="currentColor" />
      </svg>
      <svg className="game-table-corner-suits" viewBox="0 0 215 186" fill="none" stroke="currentColor" strokeWidth="2.25" strokeLinejoin="round">
        <path d="M60 34c-12 11-27 21-27 33 0 13 15 17 24 8l-5 15h16l-5-15c9 9 24 5 24-8 0-12-15-22-27-33Z" />
        <path d="m148 47 15 20-15 20-15-20z" />
        <path d="M112 111c-9-13-27-6-26 7 1 10 15 20 26 30 11-10 25-20 26-30 1-13-17-20-26-7Z" />
        <path d="m194 118 7 10-7 10-7-10z" fill="currentColor" stroke="none" />
      </svg>
    </div>
  )
}
