import { resolve } from 'node:path'
import { checkPassword, normalizeEmail, Sessions, Users } from './auth'
import { openDb } from './db'
import { HttpError } from './http'

/**
 * Administration en ligne de commande, dans le conteneur :
 *   bun server/cli.ts admin <email>     crée le super-admin, ou réinitialise son mot de passe (demandé au clavier)
 *   bun server/cli.ts users             liste les comptes
 * Le super-admin n'est jamais créé par l'inscription publique : quelqu'un pourrait réserver l'adresse avant lui.
 */
const db = openDb(`${resolve(process.env.DATA_DIR ?? './data')}/budji.sqlite`)
const users = new Users(db)
const [command, arg] = process.argv.slice(2)

async function readPassword(label: string): Promise<string> {
  // Sans écho : le mot de passe n'apparaît ni à l'écran ni dans l'historique.
  process.stdout.write(label)
  const tty = process.stdin.isTTY
  if (tty) process.stdin.setRawMode(true)
  let value = ''
  for await (const chunk of process.stdin) {
    for (const ch of new TextDecoder().decode(chunk)) {
      if (ch === '\r' || ch === '\n') {
        if (tty) process.stdin.setRawMode(false)
        process.stdout.write('\n')
        return value
      }
      if (ch === '\u0003') process.exit(130)
      if (ch === '\u007f') value = value.slice(0, -1)
      else value += ch
    }
  }
  return value
}

try {
  if (command === 'admin' && arg) {
    const email = normalizeEmail(arg)
    const password = checkPassword(await readPassword('Mot de passe : '))
    if ((await readPassword('Confirmer : ')) !== password) throw new Error('Les deux saisies diffèrent.')
    const existing = users.byEmail(email)
    if (existing) {
      await users.setPassword(existing.id, password, false)
      users.setRole(existing.id, 'admin')
      users.setStatus(existing.id, 'active')
      new Sessions(db).revokeAll(existing.id)
      console.log(`${email} : admin, mot de passe changé, sessions fermées.`)
    } else {
      await users.create(email, password, 'admin', 'active')
      console.log(`${email} : super-admin créé.`)
    }
  } else if (command === 'users') {
    for (const u of users.list()) console.log(`${u.status.padEnd(9)} ${u.role.padEnd(6)} ${u.email}`)
  } else {
    console.log('Usage : bun server/cli.ts admin <email> | users')
    process.exit(1)
  }
  process.exit(0)
} catch (error) {
  console.error(error instanceof HttpError ? `Refusé : ${error.code} ${JSON.stringify(error.extra)}` : (error as Error).message)
  process.exit(1)
}
