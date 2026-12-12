import { describe, expect, it } from 'vitest'
import { CATEGORY, getCategoryForProvider } from './analytics-categories'
import {
  getProviderName,
  resolveShortLink,
  UNRESOLVED_SHORT_LINK_PROVIDER,
} from './analytics-providers'
import { SHORT_LINKS } from './data/short-links'

describe('resolveShortLink', () => {
  it('maps historical dub.link codes to their provider', () => {
    expect(resolveShortLink('https://dub.link/06hKI5u')).toBe('Banco Nación')
    expect(resolveShortLink('https://dub.link/xxanS0I')).toBe('Ualá')
    expect(resolveShortLink('https://dub.link/sSLvNxm')).toBe('Cocos')
    expect(resolveShortLink('https://dub.link/asxwg8M')).toBe('dolarya.info')
  })

  it('maps dub.sh codes, including ones removed before bbe7681', () => {
    expect(resolveShortLink('https://dub.sh/nRrN2Nz')).toBe('Toronto')
    expect(resolveShortLink('https://dub.sh/letsbit')).toBe('LB Finanzas')
    expect(resolveShortLink('https://dub.link/5tVftQu')).toBe('Buenbit')
  })

  it('ignores query strings, hashes, trailing slashes, www and scheme', () => {
    expect(resolveShortLink('https://dub.link/06hKI5u/')).toBe('Banco Nación')
    expect(resolveShortLink('https://dub.link/06hKI5u?utm_source=comparatasas&utm_medium=x')).toBe(
      'Banco Nación',
    )
    expect(resolveShortLink('http://www.dub.link/06hKI5u#top')).toBe('Banco Nación')
    expect(resolveShortLink(' https://DUB.LINK/06hKI5u ')).toBe('Banco Nación')
  })

  it('sends unknown codes to a neutral bucket instead of "Dub.link"', () => {
    expect(resolveShortLink('https://dub.link/unknown1')).toBe(UNRESOLVED_SHORT_LINK_PROVIDER)
    expect(resolveShortLink('https://dub.sh/')).toBe(UNRESOLVED_SHORT_LINK_PROVIDER)
    expect(getCategoryForProvider(UNRESOLVED_SHORT_LINK_PROVIDER)).toBe(CATEGORY.sinClasificar)
  })

  it('returns null for regular URLs and non-URLs', () => {
    expect(resolveShortLink('https://www.uala.com.ar/?ref=comparatasas')).toBeNull()
    expect(resolveShortLink('not a url')).toBeNull()
  })
})

describe('getProviderName', () => {
  it('merges provider subdomains into the provider', () => {
    expect(getProviderName('https://share.global66.com/OTRO?ref=x')).toBe('Global66')
    expect(getProviderName('https://help.bullmarketbrokers.com/hc/es')).toBe('Bull Market')
    expect(
      getProviderName('https://app.doctacapital.com.ar/?utm_source=comparatasas&utm_medium=lecaps'),
    ).toBe('Docta Capital')
  })

  it('never returns the shortener as provider', () => {
    for (const url of ['https://dub.link/06hKI5u', 'https://dub.link/zzz', 'https://dub.sh/zzz']) {
      expect(getProviderName(url)).not.toMatch(/^dub\./i)
    }
  })

  it('resolves the original URLs that replaced short links', () => {
    expect(getProviderName('https://bancodelsol.com/?ref=comparatasas')).toBe('Banco del Sol')
    expect(getProviderName('https://www.btf.com.ar/?ref=comparatasas')).toBe('BTF')
    expect(getProviderName('https://rs710.app.link/app-cocos-capital?ref=comparatasas')).toBe(
      'Cocos',
    )
  })
})

describe('SHORT_LINKS', () => {
  it('uses normalized host/code keys', () => {
    for (const key of Object.keys(SHORT_LINKS)) {
      expect(key).toMatch(/^dub\.(link|sh|co)\/[\w-]+$/)
    }
  })

  it('maps every code to a categorized provider', () => {
    const unclassified = Object.entries(SHORT_LINKS)
      .filter(([, entry]) => getCategoryForProvider(entry.provider) === CATEGORY.sinClasificar)
      .map(([key, entry]) => `${key} -> ${entry.provider}`)
    expect(unclassified).toEqual([])
  })
})
