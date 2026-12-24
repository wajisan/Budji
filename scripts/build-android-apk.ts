/**
 * Build de l'APK (coque WebView en Java, dossier android/) sur le poste de dev ou sur le VPS (`wajitech-apk budji`).
 *
 *   bun scripts/build-android-apk.ts
 *
 * Prérequis : JDK 17 et SDK Android (~/.bubblewrap/config.json, ou JAVA_HOME / ANDROID_HOME).
 * Écrit android/budji.apk (servi par /api/apk) et android/apk.json : commiter les deux.
 * Signature : ~/.config/budji/android/, hors du dépôt. Créée au premier build seulement ; la
 * sauvegarder et ne jamais la régénérer (une autre clé empêche la mise à jour par-dessus).
 */
import { randomBytes } from 'node:crypto'
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join, resolve } from 'node:path'

const ANDROID = resolve(import.meta.dir, '../android')
const KEYS = process.env.BUDJI_KEYS_DIR ?? join(homedir(), '.config/budji/android')
const KEYSTORE = join(KEYS, 'android.keystore')
const PASS_FILE = join(KEYS, 'keystore.pass')
const APK = join(ANDROID, 'budji.apk')
const INFO = join(ANDROID, 'apk.json')

function fail(message: string): never {
  console.error(message)
  process.exit(1)
}

function run(cmd: string[], env: Record<string, string>) {
  const result = Bun.spawnSync(cmd, { cwd: ANDROID, env: { ...process.env, ...env }, stdio: ['inherit', 'inherit', 'inherit'] })
  if (result.exitCode !== 0) fail(`${cmd[0]} a échoué (code ${result.exitCode}).`)
}

function toolchain() {
  const file = join(homedir(), '.bubblewrap/config.json')
  const config = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : {}
  const sdk: string | undefined = process.env.ANDROID_HOME ?? config.androidSdkPath
  const jdk: string | undefined = process.env.JAVA_HOME ?? config.jdkPath
  if (!sdk || !existsSync(sdk)) fail('SDK Android introuvable.')
  if (!jdk || !existsSync(jdk)) fail('JDK 17 introuvable.')
  return { ANDROID_HOME: sdk, JAVA_HOME: jdk }
}

function createKeystore(jdk: string) {
  if (existsSync(INFO)) fail(`Keystore absent (${KEYS}). Ne pas le recréer : le restaurer.`)
  mkdirSync(KEYS, { recursive: true, mode: 0o700 })
  const password = randomBytes(24).toString('base64url')
  writeFileSync(PASS_FILE, `${password}\n`, { mode: 0o600 })
  run([join(jdk, 'bin/keytool'), '-genkeypair', '-keystore', KEYSTORE, '-alias', 'budji',
    '-keyalg', 'RSA', '-keysize', '4096', '-validity', '10000', '-dname', 'CN=budji',
    '-storepass:env', 'KS_PASS', '-keypass:env', 'KS_PASS'], { KS_PASS: password })
  console.log(`Nouveau keystore dans ${KEYS} : à sauvegarder.`)
}

function sign(env: ReturnType<typeof toolchain>) {
  const tools = join(env.ANDROID_HOME, 'build-tools')
  const apksigner = join(tools, readdirSync(tools).sort().at(-1)!, 'apksigner')
  const signEnv = { ...env, KS_PASS: readFileSync(PASS_FILE, 'utf8').trim() }
  copyFileSync(join(ANDROID, 'app/build/outputs/apk/release/app-release-unsigned.apk'), APK)
  run([apksigner, 'sign', '--v4-signing-enabled', 'false', '--ks', KEYSTORE, '--ks-key-alias', 'budji',
    '--ks-pass', 'env:KS_PASS', '--key-pass', 'env:KS_PASS', APK], signEnv)
  run([apksigner, 'verify', APK], signEnv)
}

function writeInfo() {
  const properties = readFileSync(join(ANDROID, 'version.properties'), 'utf8')
  const read = (key: string) => properties.match(new RegExp(`^${key}=(.+)$`, 'm'))?.[1]?.trim() ?? ''
  writeFileSync(INFO, `${JSON.stringify({ version: read('versionName'), build: Number(read('versionCode')) })}\n`)
}

const env = toolchain()
if (!existsSync(KEYSTORE) || !existsSync(PASS_FILE)) createKeystore(env.JAVA_HOME)
writeFileSync(join(ANDROID, 'local.properties'), `sdk.dir=${env.ANDROID_HOME}\n`)
run(['./gradlew', 'assembleRelease', '--no-daemon', '--console=plain'], env)
sign(env)
writeInfo()
console.log(`APK écrit : ${APK}`)
