/**
 * Historical short links (dub.link / dub.sh) used by the site, mapped to the provider they
 * pointed to. Outbound clicks were tracked with the short URL as `provider_name`, so without
 * this map historical clicks (~13k) are attributed to "Dub.link" / "Dub.sh".
 *
 * Generated once from git history (not at runtime):
 * - bbe7681 "refactor(url): use original urls" replaced each short link with its original URL
 *   line by line; each removed line is paired with its replacement (`target`), and the
 *   provider is resolved with `getProviderName` (institutions shortName / URL maps).
 * - Codes removed earlier (`git log -G 'dub\.(link|sh|co)'`) are resolved from the entry
 *   they belonged to (`source` commit, `note`).
 *
 * Keys are `host/code` without scheme, query string or trailing slash.
 */
export interface ShortLinkEntry {
  provider: string
  /** Original URL that replaced the short link, when known. */
  target?: string
  /** Commit where the mapping was derived. */
  source: string
  note?: string
}

export const SHORT_LINKS: Readonly<Record<string, ShortLinkEntry>> = {
  'dub.link/sSLvNxm': {
    provider: 'Cocos',
    target: 'https://rs710.app.link/app-cocos-capital?ref=comparatasas',
    source: 'bbe7681',
  },
  'dub.link/asxwg8M': {
    provider: 'dolarya.info',
    target: 'https://www.dolarya.info/?ref=comparatasas',
    source: 'bbe7681',
  },
  'dub.link/l58DNjJ': {
    provider: 'argentinadatos.com',
    target: 'https://argentinadatos.com/?ref=comparatasas',
    source: 'bbe7681',
  },
  'dub.link/cCOI35S': {
    provider: 'dolarito.ar',
    target: 'https://www.dolarito.ar/?ref=comparatasas',
    source: 'bbe7681',
  },
  'dub.link/dh8pB0R': {
    provider: 'impuestito.org',
    target: 'https://www.impuestito.org/?ref=comparatasas',
    source: 'bbe7681',
  },
  'dub.link/06hKI5u': {
    provider: 'Banco Nación',
    target: 'https://bna.com.ar/Personas?ref=comparatasas',
    source: 'bbe7681',
  },
  'dub.link/O84uvr0': {
    provider: 'Banco Santander',
    target: 'https://www.santander.com.ar/personas?ref=comparatasas',
    source: 'bbe7681',
  },
  'dub.link/MJadlcT': {
    provider: 'Banco Galicia',
    target: 'https://www.galicia.ar/personas?ref=comparatasas',
    source: 'bbe7681',
  },
  'dub.link/HoBi0ZE': {
    provider: 'Banco Provincia',
    target: 'https://www.bancoprovincia.com.ar/home/?ref=comparatasas',
    source: 'bbe7681',
  },
  'dub.link/HhNEEaJ': {
    provider: 'BBVA',
    target: 'https://www.bbva.com.ar/?ref=comparatasas',
    source: 'bbe7681',
  },
  'dub.link/WOxBUix': {
    provider: 'Banco Macro',
    target: 'https://www.macro.com.ar/home-page?ref=comparatasas',
    source: 'bbe7681',
  },
  'dub.link/15s98QO': {
    provider: 'HSBC',
    target: 'https://www.hsbc.com.ar/?ref=comparatasas',
    source: 'bbe7681',
  },
  'dub.link/8l1W3Zh': {
    provider: 'Banco Credicoop',
    target: 'https://bancocredicoop.coop/?ref=comparatasas',
    source: 'bbe7681',
  },
  'dub.link/oBX56Oo': {
    provider: 'ICBC',
    target: 'https://www.icbc.com.ar/personas?ref=comparatasas',
    source: 'bbe7681',
  },
  'dub.link/wLvJ5ex': {
    provider: 'Banco Ciudad',
    target: 'https://bancociudad.com.ar/institucional/?ref=comparatasas',
    source: 'bbe7681',
  },
  'dub.link/xxanS0I': {
    provider: 'Ualá',
    target: 'https://www.uala.com.ar/?ref=comparatasas',
    source: 'bbe7681',
  },
  'dub.link/5SOTJy7': {
    provider: 'Naranja X',
    target: 'https://www.naranjax.com/?ref=comparatasas',
    source: 'bbe7681',
  },
  'dub.link/H7438WE': {
    provider: 'Mercado Pago',
    target: 'https://mercadopago.com.ar/?ref=comparatasas',
    source: 'bbe7681',
  },
  'dub.link/UOuDEBV': {
    provider: 'Personal Pay',
    target: 'https://personalpay.com.ar/?ref=comparatasas',
    source: 'bbe7681',
  },
  'dub.link/AnVgzoc': {
    provider: 'Lemon',
    target: 'https://lemon.me/?ref=comparatasas',
    source: 'bbe7681',
  },
  'dub.link/RBrqEXt': {
    provider: 'Cocos',
    target: 'https://cocos.capital/?ref=comparatasas',
    source: 'bbe7681',
  },
  'dub.link/4hbGuN0': {
    provider: 'Fiwind',
    target: 'https://www.fiwind.io/?ref=comparatasas',
    source: 'bbe7681',
  },
  'dub.link/85b8upH': {
    provider: 'LB Finanzas',
    target: 'https://lbfinanzas.com/?ref=comparatasas',
    source: 'bbe7681',
  },
  'dub.link/cFeuDyC': {
    provider: 'Belo',
    target:
      'https://simple.belo.app/app/referral?referralCode=FERMINR1&useMarket=true&ref=comparatasas',
    source: 'bbe7681',
  },
  'dub.link/sSXjtaY': {
    provider: 'Prex',
    target: 'https://www.prexcard.com.ar/?ref=comparatasas',
    source: 'bbe7681',
  },
  'dub.link/vIFomxq': {
    provider: 'Supervielle',
    target: 'https://www.supervielle.com.ar/?ref=comparatasas',
    source: 'bbe7681',
  },
  'dub.link/fejKmwk': {
    provider: 'Banza',
    target: 'https://www.banza.com.ar/?ref=comparatasas',
    source: 'bbe7681',
  },
  'dub.link/58UWnJ0': {
    provider: 'Balanz',
    target: 'https://balanz.com/?ref=comparatasas',
    source: 'bbe7681',
  },
  'dub.link/WRpp6ov': {
    provider: 'IEB+',
    target: 'https://www.iebmas.com.ar/?ref=comparatasas',
    source: 'bbe7681',
  },
  'dub.link/BOUZvK6': {
    provider: 'Ripio',
    target: 'https://auth.ripio.com/?ref=comparatasas#/register/',
    source: 'bbe7681',
  },
  'dub.link/EFKFjvO': {
    provider: 'Banco Comafi',
    target: 'https://www.comafi.com.ar/?ref=comparatasas',
    source: 'bbe7681',
  },
  'dub.link/sLxOTTB': {
    provider: 'Banco de Corrientes',
    target: 'https://www.bancodecorrientes.com.ar/inicio/ref/comparatasas?ref=comparatasas',
    source: 'bbe7681',
  },
  'dub.link/Q8dfyWO': {
    provider: 'Bancor',
    target: 'https://www.bancor.com.ar/?ref=comparatasas',
    source: 'bbe7681',
  },
  'dub.link/Y8FLTWY': {
    provider: 'Banco Hipotecario',
    target: 'https://www.hipotecario.com.ar/?ref=comparatasas',
    source: 'bbe7681',
  },
  'dub.link/W2JuZJh': {
    provider: 'Banco del Sol',
    target: 'https://bancodelsol.com/?ref=comparatasas',
    source: 'bbe7681',
  },
  'dub.link/MAEXBeS': {
    provider: 'Banco BICA',
    target: 'https://bancobica.com.ar/?ref=comparatasas',
    source: 'bbe7681',
  },
  'dub.link/oTmsX4N': {
    provider: 'Crédito Regional',
    target: 'https://creditoregional.com.ar/?ref=comparatasas',
    source: 'bbe7681',
  },
  'dub.link/xCCBwDF': {
    provider: 'Banco Meridian',
    target: 'https://bancomeridian.com.ar/?ref=comparatasas',
    source: 'bbe7681',
  },
  'dub.link/0oR2xZa': {
    provider: 'Banco Voii',
    target: 'https://www.voii.com.ar/?ref=comparatasas',
    source: 'bbe7681',
  },
  'dub.link/5kwwwTo': {
    provider: 'Reba',
    target: 'https://reba.com.ar/?ref=comparatasas',
    source: 'bbe7681',
  },
  'dub.link/yYawPyT': {
    provider: 'Banco CMF',
    target: 'https://bancocmf.com.ar/?ref=comparatasas',
    source: 'bbe7681',
  },
  'dub.link/DKz4zWf': {
    provider: 'Banco Mariva',
    target: 'https://mariva.com.ar/?ref=comparatasas',
    source: 'bbe7681',
  },
  'dub.link/V5kMIMU': {
    provider: 'Banco del Chubut',
    target: 'https://bancochubut.com.ar/?ref=comparatasas',
    source: 'bbe7681',
  },
  'dub.link/ozYgR75': {
    provider: 'Bibank',
    target: 'https://bibank.com.ar/?ref=comparatasas',
    source: 'bbe7681',
  },
  'dub.link/wURLmB2': {
    provider: 'Banco Julio',
    target: 'https://www.bancojulio.com.ar/?ref=comparatasas',
    source: 'bbe7681',
  },
  'dub.link/GrnlYMi': {
    provider: 'Banco Dino',
    target: 'https://bancodino.com/?ref=comparatasas',
    source: 'bbe7681',
  },
  'dub.link/wFScf4J': {
    provider: 'Banco Masventas',
    target: 'https://masventas.com.ar/?ref=comparatasas',
    source: 'bbe7681',
  },
  'dub.link/VhlkWOd': {
    provider: 'IOL',
    target: 'https://www.invertironline.com/?ref=comparatasas',
    source: 'bbe7681',
  },
  'dub.link/BgFIde3': {
    provider: 'AstroPay',
    target: 'https://www.astropay.com/?ref=comparatasas',
    source: 'bbe7681',
  },
  'dub.link/v7RDk9z': {
    provider: 'SBS',
    target: 'https://sbsfondos.com/?ref=comparatasas',
    source: 'bbe7681',
  },
  'dub.link/cfE5Tod': {
    provider: 'Adcap',
    target: 'https://asset.ad-cap.com.ar/?ref=comparatasas',
    source: 'bbe7681',
  },
  'dub.link/W1o0MGQ': {
    provider: 'Allaria',
    target: 'https://allaria.com.ar/?ref=comparatasas',
    source: 'bbe7681',
  },
  'dub.link/QV9AM5y': {
    provider: 'Brubank',
    target: 'https://www.brubank.com/?ref=comparatasas',
    source: 'bbe7681',
  },
  'dub.link/XxT0Vnd': {
    provider: 'SatoshiTango',
    target: 'https://www.satoshitango.com/?ref=comparatasas',
    source: 'bbe7681',
  },
  'dub.link/zAOjY0f': {
    provider: 'StoneX',
    target: 'https://www.stonex.com/en/?ref=comparatasas',
    source: 'bbe7681',
  },
  'dub.link/kRnfnkM': {
    provider: 'Bull Market',
    target: 'https://bullmarketbrokers.com/?ref=comparatasas',
    source: 'bbe7681',
  },
  'dub.link/tWlaUch': {
    provider: 'Consultatio',
    target: 'https://www.consultatio.com.ar/?ref=comparatasas',
    source: 'bbe7681',
  },
  'dub.link/KXLtT0o': {
    provider: 'Cresium',
    target: 'https://cresium.com/?ref=comparatasas',
    source: 'bbe7681',
  },
  'dub.sh/nRrN2Nz': {
    provider: 'Toronto',
    target: 'https://www.torontotrust.com.ar/?ref=comparatasas',
    source: 'bbe7681',
  },
  'dub.link/srw0LHY': {
    provider: 'BTF',
    target: 'https://www.btf.com.ar/?ref=comparatasas',
    source: 'bbe7681',
  },
  'dub.link/5tVftQu': {
    provider: 'Buenbit',
    source: '699c92c',
    note: 'Buenbit entry replaced by Nexo in institutions.ts',
  },
  'dub.sh/letsbit': {
    provider: 'LB Finanzas',
    source: '3237169',
    note: 'Letsbit (now LB Finanzas)',
  },
  'dub.sh/dolarito-ar': {
    provider: 'dolarito.ar',
    source: '2316571',
    note: 'dolarito banner in src/data/ads.json',
  },
  'dub.sh/v7NyZjv': {
    provider: 'Offramp',
    source: 'd4d9ec4',
    note: 'Offramp banner in src/data/ads.json',
  },
  'dub.sh/miraprecios': {
    provider: 'MiraPrecios',
    source: '784de18',
    note: 'MiraPrecios banner in src/data/ads.json',
  },
}
