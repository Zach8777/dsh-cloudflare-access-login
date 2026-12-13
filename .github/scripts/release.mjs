import { execSync } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { appendFileSync, readFileSync } from 'node:fs'
import { setTimeout as delay } from 'node:timers/promises'

const { name, version } = JSON.parse(readFileSync('package.json', 'utf8'))
const tag = process.env.GITHUB_REF_NAME
const stable = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/
if (!stable.test(version) || tag !== `v${version}`) {
  throw new Error(`Expected a stable tag matching package.json (v${version}), got ${tag}`)
}

const [pack] = JSON.parse(execSync('npm pack --dry-run --json', { encoding: 'utf8' }))

async function isPublished() {
  const response = await fetch(`https://registry.npmjs.org/${name}/${version}`, {
    signal: AbortSignal.timeout(15000),
  })
  if (response.status === 404) return false
  if (!response.ok) throw new Error(`npm registry returned HTTP ${response.status}`)

  const metadata = await response.json()
  if (!pack.integrity || metadata.dist?.integrity !== pack.integrity) {
    throw new Error(`${name}@${version} already exists with different contents`)
  }
  return true
}

if (process.argv[2] === 'prepare') {
  const changelog = readFileSync('CHANGELOG.md', 'utf8')
  const section = changelog.split(/^## /m).find(entry => entry.split(/\r?\n/, 1)[0] === version)
  const notes = section?.slice(version.length).trim()
  if (!notes) throw new Error(`Missing release notes under "## ${version}" in CHANGELOG.md`)

  const published = await isPublished()
  const delimiter = randomUUID()
  appendFileSync(process.env.GITHUB_OUTPUT,
    `published=${published}\nnotes<<${delimiter}\n${notes}\n${delimiter}\n`)
} else if (process.argv[2] === 'verify') {
  // npm may accept a publish before the version is visible to clients.
  const deadline = Date.now() + 10 * 60 * 1000
  while (!await isPublished()) {
    if (Date.now() >= deadline) throw new Error(`Timed out waiting for ${name}@${version}`)
    await delay(15000)
  }
  console.log(`Verified ${name}@${version} on npm`)
} else {
  throw new Error('Expected prepare or verify')
}
