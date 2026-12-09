import { describe, expect, it } from 'vitest'
import { THEME_KEY, applyTheme, nextTheme, readTheme } from './theme'

describe('theme', () => {
  it('reads saved choice and falls back to system', () => {
    expect(readTheme()).toBe('system')
    localStorage.setItem(THEME_KEY, 'dark')
    expect(readTheme()).toBe('dark')
    localStorage.setItem(THEME_KEY, 'neon')
    expect(readTheme()).toBe('system')
    expect(readTheme({ getItem: () => { throw new Error('blocked') } })).toBe('system')
  })
  it('cycles system → light → dark → system', () => {
    expect(nextTheme('system')).toBe('light')
    expect(nextTheme('light')).toBe('dark')
    expect(nextTheme('dark')).toBe('system')
  })
  it('applies and persists', () => {
    applyTheme('dark')
    expect(document.documentElement.dataset.theme).toBe('dark')
    expect(localStorage.getItem(THEME_KEY)).toBe('dark')
    applyTheme('system')
    expect(document.documentElement.hasAttribute('data-theme')).toBe(false)
    expect(localStorage.getItem(THEME_KEY)).toBeNull()
  })
})
