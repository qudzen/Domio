import { execSync } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import {
  copyFileSync,
  existsSync,
  readFileSync,
  writeFileSync,
} from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const apiDir = resolve(root, 'api')
const webDir = resolve(root, 'web')

const run = (command, cwd = root) => {
  console.log(`\n> ${command}`)
  execSync(command, { cwd, stdio: 'inherit', shell: true })
}

const sleep = (ms) => new Promise((resolveSleep) => setTimeout(resolveSleep, ms))

function ensureEnvFile(dir, example, target) {
  const targetPath = resolve(dir, target)
  const examplePath = resolve(dir, example)
  if (!existsSync(targetPath) && existsSync(examplePath)) {
    copyFileSync(examplePath, targetPath)
    console.log(`Создан ${target} из ${example}`)
  }
}

function ensureJwtSecret() {
  const envPath = resolve(apiDir, '.env')
  if (!existsSync(envPath)) return
  let content = readFileSync(envPath, 'utf8')
  const match = content.match(/^JWT_ACCESS_SECRET=(.*)$/m)
  const current = match?.[1]?.trim() ?? ''
  const weak =
    !current ||
    current.startsWith('change-me') ||
    current.includes('replace-with')

  if (weak) {
    const secret = randomBytes(48).toString('hex')
    content = match
      ? content.replace(/^JWT_ACCESS_SECRET=.*$/m, `JWT_ACCESS_SECRET=${secret}`)
      : `${content.trimEnd()}\nJWT_ACCESS_SECRET=${secret}\n`
    writeFileSync(envPath, content, 'utf8')
    console.log('Сгенерирован JWT_ACCESS_SECRET (48 байт)')
  }
}

function ensureDependencies() {
  for (const dir of [apiDir, webDir]) {
    if (!existsSync(resolve(dir, 'node_modules'))) {
      run('npm install', dir)
    }
  }
}

async function upDatabase() {
  try {
    run('docker compose up -d')
  } catch {
    console.warn(
      '\nНе удалось запустить Docker. Если используете локальный PostgreSQL, продолжим без него.',
    )
    return false
  }

  for (let attempt = 1; attempt <= 30; attempt += 1) {
    try {
      execSync('docker exec domio-postgres pg_isready -U domio -d domio', {
        stdio: 'ignore',
      })
      console.log('PostgreSQL готов')
      return true
    } catch {
      await sleep(1000)
    }
  }

  console.warn('PostgreSQL не ответил за 30 секунд, продолжаю...')
  return false
}

async function main() {
  ensureEnvFile(apiDir, '.env.example', '.env')
  ensureEnvFile(webDir, '.env.example', '.env')
  ensureJwtSecret()

  await upDatabase()
  ensureDependencies()

  run('npm run migration:run', apiDir)
  run('npm run seed', apiDir)

  console.log(
    '\nГотово. Запуск приложения одной командой: npm run dev\n' +
      'API: http://localhost:3000/api/docs · Web: http://localhost:5173\n' +
      'Аккаунты: admin@domio.local / Admin12345, host1@domio.local / Password123',
  )
}

main().catch((error) => {
  console.error('\nНастройка не завершена:', error.message)
  process.exitCode = 1
})
