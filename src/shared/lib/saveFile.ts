/**
 * Enregistre un fichier texte sur l'appareil. Un navigateur télécharge l'URL `blob:` ; la WebView de l'app Android ne
 * sait pas le faire : sa coque l'écrit elle-même dans Téléchargements (pont `budjiAndroid`, depuis l'APK 1.1.0).
 */

type AndroidBridge = { saveFile: (name: string, mime: string, text: string) => boolean }

const bridge = () => (window as { budjiAndroid?: AndroidBridge }).budjiAndroid
const inApp = () => /budji-android\//.test(navigator.userAgent)

/** Message d'erreur à afficher, ou rien si le fichier est enregistré (ou son téléchargement lancé). */
export function saveFile(name: string, mime: string, text: string): string | undefined {
  const android = bridge()
  if (android) return android.saveFile(name, mime, text) ? undefined : 'Le fichier n’a pas pu être enregistré dans Téléchargements.'
  if (inApp()) return 'Cette version de l’app Android ne sait pas enregistrer de fichier : mettez-la à jour.'
  const url = URL.createObjectURL(new Blob([text], { type: `${mime};charset=utf-8` }))
  const link = document.createElement('a')
  link.href = url
  link.download = name
  link.click()
  URL.revokeObjectURL(url)
  return undefined
}
