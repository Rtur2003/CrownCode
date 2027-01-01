/**
 * Someone who finds a vulnerability looks in two places: security.txt on the
 * site (RFC 9116) and SECURITY.md where GitHub shows it. Both must name the
 * same address and point at this repository.
 */

import fs from 'fs'
import path from 'path'
import { SITE_URL } from '@/config/site'

const repo = path.resolve(__dirname, '../../..')
const read = (file: string) => fs.readFileSync(path.join(repo, file), 'utf8')

const lines = read('platform/public/.well-known/security.txt').trim().split(/\r?\n/)
const values = (name: string) => lines.filter(line => line.startsWith(`${name}: `)).map(line => line.slice(name.length + 2))

describe('security.txt', () => {
  it('has a mail contact that the security policy names too', () => {
    const [contact = ''] = values('Contact')
    expect(contact).toMatch(/^mailto:[^@\s]+@[^@\s]+$/)
    expect(read('SECURITY.md')).toContain(contact.replace('mailto:', ''))
  })

  it('has exactly one expiry date, in the format the standard asks for', () => {
    expect(values('Expires')).toHaveLength(1)
    expect(values('Expires')[0]).toMatch(/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/)
  })

  it('names its own address on this site', () => {
    expect(values('Canonical')).toEqual([`${new URL(SITE_URL).origin}/.well-known/security.txt`])
  })

  it('links to the policy of this repository', () => {
    expect(values('Policy')).toEqual(['https://github.com/Rtur2003/CrownCode/security/policy'])
  })
})

describe('SECURITY.md', () => {
  it('sends private reports to this repository only', () => {
    const repositories = [...read('SECURITY.md').matchAll(/github\.com\/([\w-]+\/[\w-]+)\/security/g)].map(match => match[1])
    expect(repositories).toEqual(['Rtur2003/CrownCode'])
  })
})
