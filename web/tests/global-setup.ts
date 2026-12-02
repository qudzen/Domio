import { execSync } from 'node:child_process'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

export default function globalSetup(): void {
  const apiDir = resolve(dirname(fileURLToPath(import.meta.url)), '../../api')
  execSync('npm run seed', {
    cwd: apiDir,
    stdio: 'inherit',
    env: process.env,
  })
}
