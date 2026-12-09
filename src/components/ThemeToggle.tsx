import { useEffect, useState } from 'react'
import { applyTheme, nextTheme, readTheme, type ThemeChoice } from '../lib/theme'
import { Icon } from './Icon'

const LABEL: Record<ThemeChoice, string> = { system: 'System', light: 'Light', dark: 'Dark' }
const ICON = { system: 'monitor', light: 'sun', dark: 'moon' } as const

export function ThemeToggle() {
  const [theme, setTheme] = useState<ThemeChoice>(() => readTheme())
  useEffect(() => applyTheme(theme), [theme])
  return (
    <button
      type="button"
      className="btn btn--ghost btn--small"
      onClick={() => setTheme(nextTheme(theme))}
      aria-label={`Theme: ${LABEL[theme]}. Switch to ${LABEL[nextTheme(theme)]}`}
      data-testid="theme-toggle"
    >
      <Icon name={ICON[theme]} size={18} />
      <span className="hide-narrow">{LABEL[theme]}</span>
    </button>
  )
}
