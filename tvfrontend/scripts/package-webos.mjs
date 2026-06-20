import { existsSync, mkdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { spawnSync } from 'node:child_process'

function run(command, args) {
  const result = spawnSync(command, args, {
    stdio: 'inherit',
    shell: process.platform === 'win32',
  })

  if (result.status !== 0) process.exit(result.status ?? 1)
}

run('npm', ['run', 'build'])
mkdirSync('ipk', { recursive: true })

const packageResult = spawnSync('ares-package', ['dist', '-o', './ipk'], {
  encoding: 'utf8',
  shell: process.platform === 'win32',
})

process.stdout.write(packageResult.stdout ?? '')
process.stderr.write(packageResult.stderr ?? '')

if (packageResult.status === 0) process.exit(0)

const appInfo = JSON.parse(readFileSync('dist/appinfo.json', 'utf8'))
const expectedIpk = join('ipk', `${appInfo.id}_${appInfo.version}_all.ipk`)
const output = `${packageResult.stdout ?? ''}\n${packageResult.stderr ?? ''}`

const hasExpectedIpk = existsSync(expectedIpk) && statSync(expectedIpk).size > 0

if (hasExpectedIpk && (output.includes('rimraf is not a function') || packageResult.status === 255)) {
  console.warn(`ares-package exited after creating ${expectedIpk}; continuing.`)
  process.exit(0)
}

process.exit(packageResult.status ?? 1)
