import { createPersistedStore } from '../storage/persistedStore'

export type Theme = 'light' | 'dark'

const THEME_COLOR: Record<Theme, string> = { light: '#ffffff', dark: '#121212' }

/** Le script de `index.html` lit la même clé avant le premier affichage. */
export const themeStore = createPersistedStore<Theme>({
  key: 'theme',
  device: true,
  read: (raw) => (raw === 'dark' ? 'dark' : 'light'),
})

export function applyTheme(theme: Theme): void {
  const root = document.documentElement
  if (theme === 'dark') root.dataset.theme = 'dark'
  else delete root.dataset.theme
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', THEME_COLOR[theme])
}

export function toggleTheme(): void {
  themeStore.set((current) => (current === 'dark' ? 'light' : 'dark'))
}

/** À appeler une fois au démarrage : applique le thème et suit ses changements. */
export function startTheme(): void {
  applyTheme(themeStore.get())
  themeStore.subscribe(() => applyTheme(themeStore.get()))
}
