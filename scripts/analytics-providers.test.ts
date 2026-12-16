import { describe, expect, it } from 'vitest'
import { CATEGORY, getCategoryForProvider } from './analytics-categories'
import {
  canonicalProviderName,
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

describe('getProviderName: shared hosts and institution domains', () => {
  it('maps Banco del Sol files on the Webflow CDN by path prefix', () => {
    expect(
      getProviderName(
        'https://cdn.prod.website-files.com/69133e8918ffcd96da9873de/6913_Tarifario-Web_PF.pdf',
      ),
    ).toBe('Banco del Sol')
    expect(getCategoryForProvider('Banco del Sol')).toBe(CATEGORY.plazoFijo)
  })

  it('keeps other Webflow CDN paths on the hostname fallback', () => {
    expect(getProviderName('https://cdn.prod.website-files.com/otro-sitio/archivo.pdf')).toBe(
      'Cdn.prod.website-files',
    )
  })

  it('merges hostname-derived names into the known institution', () => {
    const cases: Array<[string, string]> = [
      ['https://www.bna.com.ar/Personas/PlazoFijo', 'Banco Nación'],
      ['https://bna.com.ar/', 'Banco Nación'],
      ['https://bancomeridian.com.ar/plazo-fijo', 'Banco Meridian'],
      ['https://bancocmf.com.ar/pf', 'Banco CMF'],
      ['https://www.bancocredicoop.coop/personas', 'Banco Credicoop'],
      ['https://www.bancodecomercio.com.ar/x', 'Banco de Comercio'],
      ['https://bancochubut.com.ar/x', 'Banco del Chubut'],
      ['https://www.bancomasventas.com.ar/x', 'Banco Masventas'],
      ['https://plazofijo.bancojulio.com.ar/', 'Banco Julio'],
      ['https://pfweb.mariva.com.ar/', 'Banco Mariva'],
      ['https://help.brubank.com/hc', 'Brubank'],
      ['https://ad-cap.com.ar/', 'Adcap'],
      ['https://asset.ad-cap.com.ar/fondos', 'Adcap'],
      ['https://doctacapital.com/', 'Docta Capital'],
      ['https://www.bezzapay.com.ar/', 'Bezza Pay'],
      ['https://www.sipago.coop/', 'Sipago'],
    ]
    for (const [url, provider] of cases) {
      expect(getProviderName(url), url).toBe(provider)
      expect(getCategoryForProvider(provider), provider).not.toBe(CATEGORY.sinClasificar)
    }
  })
})

describe('ARQ (formerly DolarApp)', () => {
  it('unifies the former names into ARQ, ignoring case', () => {
    for (const name of ['DolarApp', 'dolarapp', 'DOLARAPP', 'DolarApi', 'dolarapi', 'Arqfinance']) {
      expect(canonicalProviderName(name), name).toBe('ARQ')
    }
    expect(canonicalProviderName('Belo')).toBe('Belo')
  })

  it('resolves historical DolarApp and arqfinance URLs to ARQ', () => {
    for (const url of [
      'https://www.dolarapp.com/es-AR?utm_source=comparatasas&utm_medium=banner&utm_campaign=comparatasas_a',
      'https://dolarapp.com',
      'https://www.dolarapp.com/es-AR',
      'https://www.arqfinance.com/referrals/arr?referralCode=x',
      'https://arqfinance.com/?ref=comparatasas',
    ]) {
      expect(getProviderName(url), url).toBe('ARQ')
    }
  })
})

describe('legacy categories for late providers', () => {
  it('classifies Buhobank, Fivesa, Grupost and Uilo', () => {
    expect(getCategoryForProvider('Buhobank')).toBe(CATEGORY.plazoFijo)
    expect(getCategoryForProvider('Grupost')).toBe(CATEGORY.plazoFijo)
    expect(getCategoryForProvider('Fivesa')).toBe(CATEGORY.brokers)
    expect(getCategoryForProvider('Uilo')).toBe(CATEGORY.billetera)
  })
})
