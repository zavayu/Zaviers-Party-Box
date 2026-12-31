import { useId, useLayoutEffect, useRef, useState } from 'react'
import ImposterCategoryIcon from './ImposterCategoryIcon'
import ImposterPlayerIcon from './ImposterPlayerIcon'
import { categoryDefinitions } from '../game-data/imposterCatalog'
import { categoryLabel } from '../game-data/imposterCategoryLabel'

function preventSubmit(event) {
  if (event.key === 'Enter') event.preventDefault()
}

function scrollToCategory(scroller, index, isGrid, behavior = 'instant') {
  const card = scroller.children[index]
  if (!card) return
  scroller.scrollTo({
    left: isGrid ? 0 : card.offsetLeft + (card.offsetWidth - scroller.clientWidth) / 2,
    top: isGrid ? Math.max(0, card.offsetTop - 12) : 0,
    behavior,
  })
}

function fitCategoryNames(scroller, measure) {
  scroller.querySelectorAll('.imposter-category-name').forEach(label => {
    const width = label.clientWidth
    if (!width) return

    const { fontSize, fontWeight, fontFamily } = getComputedStyle(label.parentElement)
    measure.font = `${fontWeight} ${fontSize} ${fontFamily}`
    const longestWord = Math.max(...label.textContent.trim().split(/\s+/u).map(word => measure.measureText(word).width))
    if (longestWord > width) {
      label.style.fontSize = `${parseFloat(fontSize) * (width - 1) / longestWord}px`
    } else {
      label.style.removeProperty('font-size')
    }
  })
}

export function SetupCounter({ label, value, min, max = Infinity, onChange }) {
  return (
    <div className="imposter-setup-counter" role="group" aria-label={label}>
      <p className="imposter-setup-counter-label">{label}</p>
      <div className="imposter-setup-stepper">
        <button
          type="button"
          aria-label={`Decrease ${label.toLowerCase()}`}
          aria-disabled={value <= min}
          onClick={() => {
            if (value > min) onChange(value - 1)
          }}
        >
          −
        </button>
        <output aria-label={label}>{value}</output>
        <button
          type="button"
          aria-label={`Increase ${label.toLowerCase()}`}
          aria-disabled={value >= max}
          onClick={() => {
            if (value < max) onChange(value + 1)
          }}
        >
          +
        </button>
      </div>
    </div>
  )
}

export function PlayerNameSettings({ count, profiles, onNameChange, onIconChange, startOpen }) {
  const activeProfiles = profiles.slice(0, count)
  const namedCount = activeProfiles.filter(profile => profile?.name?.trim()).length
  const iconCount = activeProfiles.filter(profile => profile?.icon).length
  const summary = [
    namedCount ? `${namedCount} named` : '',
    iconCount ? `${iconCount} ${iconCount === 1 ? 'icon' : 'icons'}` : '',
  ].filter(Boolean).join(', ')

  return (
    <details className="imposter-setup-drawer" open={startOpen}>
      <summary>
        <span>Player names</span>
        <span className="imposter-setup-summary">{summary || 'Optional'}</span>
      </summary>
      <div className="imposter-name-fields">
        <p>Tap an icon to change it.</p>
        {Array.from({ length: count }, (_, index) => {
          const profile = profiles[index]
          const label = `Player ${index + 1}`
          return (
            <div className="imposter-name-row" key={index}>
              <button
                type="button"
                className="imposter-player-icon-button"
                aria-label={`Change icon for ${label}: ${profile?.icon || 'none'}`}
                onClick={() => onIconChange(index)}
              >
                <ImposterPlayerIcon icon={profile?.icon} showPlaceholder />
              </button>
              <input
                type="text"
                aria-label={label}
                value={profile?.name ?? ''}
                placeholder={label}
                maxLength={24}
                autoComplete="off"
                onChange={event => onNameChange(index, event.target.value)}
                onKeyDown={preventSubmit}
              />
            </div>
          )
        })}
      </div>
    </details>
  )
}

export function CategoryDeck({ categories, value, onChange }) {
  const [query, setQuery] = useState('')
  const [centeredIndex, setCenteredIndex] = useState(0)
  const [isGrid, setIsGrid] = useState(false)
  const pane = useRef(null)
  const heading = useRef(null)
  const trigger = useRef(null)
  const deck = useRef(null)
  const viewAnchor = useRef(0)
  const paneId = useId()
  const selectedLabel = value ? categoryLabel(value) : 'Surprise Me'
  const options = ['', ...categories].filter(category => (
    (category ? categoryLabel(category) : 'Surprise Me').toLowerCase().includes(query.trim().toLowerCase())
  ))

  const centerCard = (index, behavior = 'instant') => {
    scrollToCategory(deck.current, index, isGrid, behavior)
    if (behavior === 'instant') setCenteredIndex(index)
  }

  useLayoutEffect(() => {
    if (pane.current.open) scrollToCategory(deck.current, viewAnchor.current, isGrid)
  }, [isGrid])

  useLayoutEffect(() => {
    const scroller = deck.current
    const measure = document.createElement('canvas').getContext('2d')
    if (!measure) return

    const fit = () => fitCategoryNames(scroller, measure)
    fit()
    const observer = new ResizeObserver(fit)
    observer.observe(scroller)
    return () => observer.disconnect()
  }, [isGrid, query])

  const updateCenteredCard = () => {
    const scroller = deck.current
    const [first, second] = scroller.children
    if (!second) return
    const center = scroller.scrollLeft + scroller.clientWidth / 2
    const step = second.offsetLeft - first.offsetLeft
    if (step <= 0) return
    const index = Math.round((center - first.offsetLeft - first.offsetWidth / 2) / step)
    setCenteredIndex(Math.max(0, Math.min(index, options.length - 1)))
  }

  const browse = direction => {
    const index = centeredIndex + direction
    if (index < 0 || index >= options.length) return
    centerCard(index, window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth')
  }

  const switchView = () => {
    const scroller = deck.current
    const inView = card => card
      && card.offsetTop + card.offsetHeight > scroller.scrollTop + 12
      && card.offsetTop < scroller.scrollTop + scroller.clientHeight
    const index = isGrid && !inView(scroller.children[centeredIndex])
      ? Math.max(0, Array.from(scroller.children).findIndex(inView))
      : centeredIndex
    viewAnchor.current = index
    setCenteredIndex(index)
    setIsGrid(grid => !grid)
  }

  const viewLabel = isGrid ? 'Switch to deck view' : 'Switch to grid view'

  return (
    <>
      <button
        ref={trigger}
        type="button"
        className="imposter-category-trigger"
        aria-haspopup="dialog"
        aria-controls={paneId}
        onClick={() => {
          pane.current.showModal()
          heading.current.focus({ preventScroll: true })
          centerCard(Math.max(0, options.indexOf(value)))
        }}
      >
        <span>Categories</span>
        <span className="imposter-setup-summary">{selectedLabel}</span>
      </button>
      <dialog
        ref={pane}
        id={paneId}
        className="imposter-category-pane"
        aria-labelledby={`${paneId}-title`}
        onClose={() => {
          setQuery('')
          trigger.current?.focus({ preventScroll: true })
        }}
      >
        <div className="imposter-category-header">
          <button type="button" className="page-back" onClick={() => pane.current.close()}>← Setup</button>
          <button type="button" className="imposter-category-view" aria-label={viewLabel} title={viewLabel} onClick={switchView}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d={isGrid ? 'M8 4h8v16H8zM5 6H2v12h3m14-12h3v12h-3' : 'M4 4h6v6H4zm10 0h6v6h-6zM4 14h6v6H4zm10 0h6v6h-6z'} />
            </svg>
          </button>
          <h2 ref={heading} id={`${paneId}-title`} tabIndex={-1}>Pick a category</h2>
          <input
            type="search"
            aria-label="Find a category"
            placeholder="Find a category"
            value={query}
            onChange={event => {
              setQuery(event.target.value)
              deck.current.scrollTo({ left: 0, top: 0, behavior: 'instant' })
              setCenteredIndex(0)
            }}
            onKeyDown={preventSubmit}
          />
        </div>
        <div className="imposter-category-deck" data-view={isGrid ? 'grid' : 'deck'} ref={deck} onScroll={isGrid ? undefined : updateCenteredCard}>
          {options.map((category, index) => (
            <button
              key={category}
              type="button"
              className="imposter-category-card"
              data-centered={!isGrid && centeredIndex === index}
              aria-pressed={value === category}
              onFocus={event => {
                if (!isGrid && event.currentTarget.matches(':focus-visible')) centerCard(index)
              }}
              onClick={() => onChange(category)}
            >
              <ImposterCategoryIcon category={category} />
              <span className="imposter-category-name">{category ? categoryLabel(category) : 'Surprise Me'}</span>
              <span className="imposter-category-selected" aria-hidden={value === category}>{value === category ? 'Selected' : categoryDefinitions[category]?.specialty ? 'Specialty' : ''}</span>
            </button>
          ))}
          {!options.length && <p role="status">No categories match. Try a different search.</p>}
        </div>
        {!isGrid && options.length > 1 && (
          <div className="imposter-category-nav" role="group" aria-label="Browse category cards">
            <button type="button" aria-label="Previous category" aria-disabled={centeredIndex === 0} onClick={() => browse(-1)}>←</button>
            <span>{centeredIndex + 1} / {options.length}</span>
            <button type="button" aria-label="Next category" aria-disabled={centeredIndex === options.length - 1} onClick={() => browse(1)}>→</button>
          </div>
        )}
      </dialog>
    </>
  )
}
