import { useId, useRef, useState } from 'react'
import { relayModes } from './relayModes'
import { quickPasses } from '../../../../shared/relayRound.mjs'

const setupTabs = [
  { id: 'presets', title: 'Presets' },
  { id: 'settings', title: 'Custom settings' },
]

export default function RelayOptions({
  mode, length, playerCount, fullPasses = playerCount - 1, modes = relayModes, onModeChange, onLengthChange, children, readOnly,
}) {
  const idPrefix = useId()
  const tabList = useRef(null)
  const [activeTab, setActiveTab] = useState('presets')

  function handleTabKey(event, index) {
    const targetIndex = {
      ArrowLeft: 1 - index,
      ArrowRight: 1 - index,
      Home: 0,
      End: setupTabs.length - 1,
    }[event.key]
    if (targetIndex === undefined) return
    event.preventDefault()
    setActiveTab(setupTabs[targetIndex].id)
    tabList.current.children[targetIndex].focus()
  }

  return (
    <div className="doodle-relay-setup">
      <div className="doodle-relay-setup-tabs" role="tablist" aria-label="Doodle Relay setup" ref={tabList}>
        {setupTabs.map(({ id, title }, index) => (
          <button
            key={id}
            type="button"
            role="tab"
            id={`${idPrefix}-${id}-tab`}
            aria-selected={activeTab === id}
            aria-controls={`${idPrefix}-${id}`}
            tabIndex={activeTab === id ? 0 : -1}
            onClick={() => setActiveTab(id)}
            onKeyDown={event => handleTabKey(event, index)}
          >
            {title}
          </button>
        ))}
      </div>

      <div
        className="doodle-relay-presets"
        role="tabpanel"
        id={`${idPrefix}-presets`}
        aria-labelledby={`${idPrefix}-presets-tab`}
        hidden={activeTab !== 'presets'}
      >
        <fieldset className="doodle-relay-options">
          <legend className="sr-only">Choose a mode</legend>
          <div className="doodle-relay-preset-list">
            {Object.entries(modes).map(([id, { title, description, minPlayers }]) => (
              <label key={id} className="doodle-relay-preset">
                <input
                  className="sr-only"
                  type="radio"
                  name={`${idPrefix}-mode`}
                  value={id}
                  checked={mode === id}
                  disabled={readOnly}
                  aria-labelledby={`${idPrefix}-${id}-title`}
                  aria-describedby={`${idPrefix}-${id}-description`}
                  onChange={() => onModeChange(id)}
                />
                <span className="doodle-relay-preset-faces">
                  <span className="doodle-relay-preset-front">
                    <span className="doodle-relay-preset-art" aria-hidden="true">
                      <img src={new URL(`./art/${id}.webp`, import.meta.url).href} width="320" height="200" alt="" />
                    </span>
                    <span className="doodle-relay-preset-title" id={`${idPrefix}-${id}-title`}>{title}</span>
                  </span>
                  <span className="doodle-relay-preset-back">
                    <span className="doodle-relay-preset-title" aria-hidden="true">{title}</span>
                    <span className="doodle-relay-preset-description" id={`${idPrefix}-${id}-description`}>
                      {description}{minPlayers && ` For ${minPlayers}+ players.`}
                    </span>
                  </span>
                </span>
                <span className="doodle-relay-preset-check" aria-hidden="true">✓</span>
              </label>
            ))}
          </div>
        </fieldset>
      </div>

      <div
        className="doodle-relay-settings"
        role="tabpanel"
        id={`${idPrefix}-settings`}
        aria-labelledby={`${idPrefix}-settings-tab`}
        hidden={activeTab !== 'settings'}
      >
        <h2>{modes[mode].title}</h2>
        {children}
        {mode === 'everyone' && (
          <fieldset className="doodle-relay-options doodle-relay-length-setting">
            <legend>Relay length</legend>
            <div className="doodle-relay-choices">
              {[
                { id: 'quick', title: 'Quick', passes: quickPasses },
                { id: 'full', title: 'Full Table', passes: fullPasses },
              ].map(({ id, title, passes }) => (
                <label key={id}>
                  <input type="radio" name={`${idPrefix}-length`} value={id} checked={length === id} disabled={readOnly} onChange={() => onLengthChange(id)} />
                  <span>{title}</span>
                  <small>{passes} {passes === 1 ? 'pass' : 'passes'}</small>
                </label>
              ))}
            </div>
          </fieldset>
        )}
      </div>
    </div>
  )
}
