import { themeStore, toggleTheme } from '../theme/theme'
import { MoonIcon, SunIcon } from './Icons'

export function ThemeButton() {
  const dark = themeStore.use() === 'dark'
  return (
    <button type="button" className="icon-btn theme-btn" aria-label={dark ? 'Thème clair' : 'Thème sombre'} onClick={toggleTheme}>
      {dark ? <SunIcon /> : <MoonIcon />}
    </button>
  )
}
