import { withOutboundUtm } from '../outbound-url'

export interface InstitutionInfo {
  logo: string
  url?: string
}

export const institutions: Array<{
  names: string[]
  logo: string
  shortName: string
  url: string
}> = [
  {
    names: [
      'bna',
      'BNA',
      'banco nacion',
      'Banco de la Nación Argentina',
      'banco de la nacion argentina',
      'BANCO DE LA NACION ARGENTINA',
      'BANCO NACIÓN ARGENTINA',
    ],
    logo: 'https://api.argentinadatos.com/static/logos/banco-nacion.png',
    shortName: 'Banco Nación',
    url: 'https://bna.com.ar/Personas?ref=comparatasas',
  },
  {
    names: [
      'BANCO SANTANDER ARGENTINA S.A.',
      'Banco Santander',
      'Santander',
      'santander',
      'SANTANDER',
    ],
    logo: 'https://api.argentinadatos.com/static/logos/banco-santander.png',
    shortName: 'Banco Santander',
    url: 'https://www.santander.com.ar/personas?ref=comparatasas',
  },
  {
    names: [
      'BANCO DE GALICIA Y BUENOS AIRES S.A.',
      'BANCO DE GALICIA Y BUENOS AIRES S.A.U.',
      'Banco Galicia',
      'Galicia',
      'galicia',
      'GALICIA',
    ],
    logo: 'https://api.argentinadatos.com/static/logos/banco-galicia.png',
    shortName: 'Banco Galicia',
    url: 'https://www.galicia.ar/personas?ref=comparatasas',
  },
  {
    names: [
      'BANCO DE LA PROVINCIA DE BUENOS AIRES',
      'Banco Provincia',
      'provincia',
      'banco-provincia',
      'Cuenta DNI',
    ],
    logo: 'https://api.argentinadatos.com/static/logos/banco-provincia.png',
    shortName: 'Banco Provincia',
    url: 'https://www.bancoprovincia.com.ar/home/?ref=comparatasas',
  },
  {
    names: ['BBVA BANCO FRANCES S.A.', 'Banco BBVA Argentina S.A.', 'BBVA'],
    logo: 'https://api.argentinadatos.com/static/logos/bbva.png',
    shortName: 'BBVA',
    url: 'https://www.bbva.com.ar/?ref=comparatasas',
  },
  {
    names: ['BANCO MACRO S.A.', 'Banco Macro', 'Macro', 'MACRO'],
    logo: 'https://api.argentinadatos.com/static/logos/banco-macro.png',
    shortName: 'Banco Macro',
    url: 'https://www.macro.com.ar/home-page?ref=comparatasas',
  },
  {
    names: ['HSBC BANK ARGENTINA S.A.', 'HSBC'],
    logo: 'https://api.argentinadatos.com/static/logos/banco-hsbc.svg',
    shortName: 'HSBC',
    url: 'https://www.hsbc.com.ar/?ref=comparatasas',
  },
  {
    names: ['BANCO CREDICOOP COOPERATIVO LIMITADO', 'Banco Credicoop'],
    logo: 'https://api.argentinadatos.com/static/logos/banco-credicoop.png',
    shortName: 'Banco Credicoop',
    url: 'https://bancocredicoop.coop/?ref=comparatasas',
  },
  {
    names: ['INDUSTRIAL AND COMMERCIAL BANK OF CHINA (ARGENTINA) S.A.U.', 'ICBC'],
    logo: 'https://api.argentinadatos.com/static/logos/banco-icbc.png',
    shortName: 'ICBC',
    url: 'https://www.icbc.com.ar/personas?ref=comparatasas',
  },
  {
    names: ['BANCO DE LA CIUDAD DE BUENOS AIRES', 'Banco Ciudad', 'CIUDAD'],
    logo: 'https://api.argentinadatos.com/static/logos/banco-ciudad.png',
    shortName: 'Banco Ciudad',
    url: 'https://bancociudad.com.ar/institucional/?ref=comparatasas',
  },
  {
    names: ['Ualá', 'UALA', 'Uala'],
    logo: 'https://api.argentinadatos.com/static/logos/uala.png',
    shortName: 'Ualá',
    url: 'https://www.uala.com.ar/?ref=comparatasas',
  },
  {
    names: ['Ualá Fondos', 'UALA FONDOS', 'uala-fondos', 'Ualintec', 'UALINTEC'],
    logo: 'https://api.argentinadatos.com/static/logos/uala.png',
    shortName: 'Ualá Fondos',
    url: 'https://ualafondos.com.ar/ualintec-fal?ref=comparatasas',
  },
  {
    names: ['UALA PLUS'],
    logo: 'https://api.argentinadatos.com/static/logos/uala.png',
    shortName: 'Ualá Plus',
    url: 'https://www.uala.com.ar/?ref=comparatasas',
  },
  {
    names: ['UALA PLUS 1'],
    logo: 'https://api.argentinadatos.com/static/logos/uala.png',
    shortName: 'Ualá Plus 1',
    url: 'https://www.uala.com.ar/?ref=comparatasas',
  },
  {
    names: ['UALA PLUS 2'],
    logo: 'https://api.argentinadatos.com/static/logos/uala.png',
    shortName: 'Ualá Plus 2',
    url: 'https://www.uala.com.ar/?ref=comparatasas',
  },
  {
    names: ['Naranja X', 'NARANJA X', 'naranjax', 'Naranjax'],
    logo: 'https://api.argentinadatos.com/static/logos/naranja.png',
    shortName: 'Naranja X',
    url: 'https://www.naranjax.com/soluciones-de-cobro?ref=comparatasas',
  },
  {
    names: ['Mercado Fondo', 'Mercado Pago', 'MERCADO PAGO', 'MERCADOPAGO', 'mercadopago'],
    logo: 'https://api.argentinadatos.com/static/logos/mercado-pago.png',
    shortName: 'Mercado Pago',
    url: 'https://mercadopago.com.ar/?ref=comparatasas',
  },
  {
    names: ['Getnet', 'GETNET', 'getnet'],
    logo: 'https://api.argentinadatos.com/static/logos/getnet.png',
    shortName: 'Getnet',
    url: 'https://www.getnet.net/ar/?ref=comparatasas',
  },
  {
    names: ['Ualá Bis', 'UALA BIS', 'uala bis', 'ualabis'],
    logo: 'https://api.argentinadatos.com/static/logos/uala.png',
    shortName: 'Ualá Bis',
    url: 'https://www.ualabis.com.ar/?ref=comparatasas',
  },
  {
    names: ['Payway', 'PAYWAY', 'payway'],
    logo: 'https://api.argentinadatos.com/static/logos/payway.png',
    shortName: 'Payway',
    url: 'https://www.payway.com.ar/?ref=comparatasas',
  },
  {
    names: ['Fiserv', 'FISERV', 'fiserv', 'First Data', 'Posnet', 'POSNET'],
    logo: 'https://api.argentinadatos.com/static/logos/fiserv.svg',
    shortName: 'Fiserv',
    url: 'https://www.fiserv.com.ar/servicios/pagos-qr/?ref=comparatasas',
  },
  {
    names: ['Nave', 'NAVE', 'nave'],
    logo: 'https://api.argentinadatos.com/static/logos/nave.jpg',
    shortName: 'Nave',
    url: 'https://www.galicia.ar/empresas/tarjetas-y-cuentas/cuenta-comercio/nave?ref=comparatasas',
  },
  {
    names: ['Openpay', 'OPENPAY', 'openpay', 'Openpay by BBVA'],
    logo: 'https://api.argentinadatos.com/static/logos/openpay.svg',
    shortName: 'Openpay',
    url: 'https://www.openpayargentina.com.ar/comisiones?ref=comparatasas',
  },
  {
    names: ['Viumi', 'VIUMI', 'viumi', 'viüMi', 'ViüMi', 'Argenpay'],
    logo: 'https://api.argentinadatos.com/static/logos/viumi.png',
    shortName: 'Viumi',
    url: 'https://viumi.com.ar/?ref=comparatasas',
  },
  {
    names: [
      'maspagos',
      '+Pagos Nación',
      '+PAGOS Nación',
      '+pagos nación',
      'Pagos Nación',
      'Más Pagos Nación',
    ],
    logo: 'https://api.argentinadatos.com/static/logos/maspagos.webp',
    shortName: '+Pagos Nación',
    url: 'https://maspagos.com.ar/simulador-de-ventas?ref=comparatasas',
  },
  {
    names: ['Bezza Pay', 'Bezza', 'bezzapay', 'BEZZA', 'Taca Taca', 'tacataca'],
    logo: 'https://api.argentinadatos.com/static/logos/bezzapay.svg',
    shortName: 'Bezza Pay',
    url: 'https://www.bezzapay.com.ar/smartpos?ref=comparatasas',
  },
  {
    names: ['Sipago', 'SIPAGO', 'sipago'],
    logo: 'https://api.argentinadatos.com/static/logos/sipago.svg',
    shortName: 'Sipago',
    url: 'https://www.sipago.coop/comisiones?ref=comparatasas',
  },
  {
    names: ['Chytapay', 'ChytaPay', 'chytapay', 'CHYTAPAY', 'Chyta Pay'],
    logo: 'https://api.argentinadatos.com/static/logos/chytapay.svg',
    shortName: 'Chytapay',
    url: 'https://chytapay.com.ar/?ref=comparatasas',
  },
  {
    names: ['Personal Pay'],
    logo: 'https://api.argentinadatos.com/static/logos/personal-pay.png',
    shortName: 'Personal Pay',
    url: 'https://personalpay.com.ar/?ref=comparatasas',
  },
  {
    names: ['GLOBAL66', 'Global66', 'global66'],
    logo: 'https://api.argentinadatos.com/static/logos/global66.svg',
    shortName: 'Global66',
    url: 'https://share.global66.com/COMPARADOLAR?ref=comparatasas',
  },
  {
    names: ['Lemon', 'lemon', 'lemoncash'],
    logo: 'https://api.argentinadatos.com/static/logos/lemon.png',
    shortName: 'Lemon',
    url: 'https://lemon.me/?ref=comparatasas',
  },
  {
    names: ['Cocos', 'cocos'],
    logo: 'https://api.argentinadatos.com/static/logos/cocos.png',
    shortName: 'Cocos',
    url: 'https://cocos.capital/?ref=comparatasas',
  },
  {
    names: ['Nexo', 'NEXO'],
    logo: 'https://api.argentinadatos.com/static/logos/nexo.png',
    shortName: 'Nexo',
    url: 'https://nexo.go.link/5luH7',
  },
  {
    names: ['YouHodler', 'YOUHODLER', 'youhodler'],
    logo: 'https://api.argentinadatos.com/static/logos/youhodler.png',
    shortName: 'YouHodler',
    url: 'https://www.youhodler.com/?ref=comparatasas',
  },
  {
    names: ['Fiwind', 'FIWIND', 'fiwind'],
    logo: 'https://api.argentinadatos.com/static/logos/fiwind.png',
    shortName: 'Fiwind',
    url: 'https://www.fiwind.io/?ref=comparatasas',
  },
  {
    names: ['Letsbit', 'LETSBIT', 'letsbit', 'LB Finanzas', 'lbfinanzas', 'Lbfinanzas'],
    logo: 'https://api.argentinadatos.com/static/logos/letsbit.png',
    shortName: 'LB Finanzas',
    url: 'https://lbfinanzas.com/?ref=comparatasas',
  },
  {
    names: ['Belo', 'BELO'],
    logo: 'https://api.argentinadatos.com/static/logos/belo.png',
    shortName: 'Belo',
    url: 'https://simple.belo.app/app/referral?referralCode=FERMINR1&useMarket=true&ref=comparatasas',
  },
  {
    names: ['Prex', 'PREX'],
    logo: 'https://api.argentinadatos.com/static/logos/prex.png',
    shortName: 'Prex',
    url: 'https://www.prexcard.com.ar/?ref=comparatasas',
  },
  {
    names: ['Supervielle', 'BANCO SUPERVIELLE', 'supervielle', 'SUPERVIELLE'],
    logo: 'https://api.argentinadatos.com/static/logos/banco-supervielle.png',
    shortName: 'Supervielle',
    url: 'https://www.supervielle.com.ar/?ref=comparatasas',
  },
  {
    names: ['SUPERVIELLE HIT IOL'],
    logo: 'https://api.argentinadatos.com/static/logos/banco-supervielle.png',
    shortName: 'Supervielle Hit IOL',
    url: 'https://www.supervielle.com.ar/?ref=comparatasas',
  },
  {
    names: ['Banza'],
    logo: 'https://api.argentinadatos.com/static/logos/banza.png',
    shortName: 'Banza',
    url: 'https://www.banza.com.ar/?ref=comparatasas',
  },
  {
    names: ['Balanz', 'balanz'],
    logo: 'https://api.argentinadatos.com/static/logos/balanz.svg',
    shortName: 'Balanz',
    url: 'https://balanz.com/?ref=comparatasas',
  },
  {
    names: ['ieb', 'IEB', 'iebmas', 'IEB+', 'IEB MAS', 'iebmas.com.ar'],
    logo: 'https://api.argentinadatos.com/static/logos/ieb.png',
    shortName: 'IEB+',
    url: 'https://www.iebmas.com.ar/?ref=comparatasas',
  },
  {
    names: ['macro', 'Macro Securities', 'Macro'],
    logo: 'https://api.argentinadatos.com/static/logos/banco-macro-acciones.svg',
    shortName: 'Macro Securities',
    url: 'https://www.macro.com.ar/macrosecurities/home?ref=comparatasas',
  },
  {
    names: ['Ripio', 'RIPIO'],
    logo: 'https://api.argentinadatos.com/static/logos/ripio.png',
    shortName: 'Ripio',
    url: 'https://auth.ripio.com/?ref=comparatasas#/register/',
  },
  {
    names: ['BANCO COMAFI S.A.', 'Banco Comafi', 'COMAFI', 'BANCO COMAFI SOCIEDAD ANONIMA'],
    logo: 'https://api.argentinadatos.com/static/logos/banco-comafi.svg',
    shortName: 'Banco Comafi',
    url: 'https://www.comafi.com.ar/?ref=comparatasas',
  },
  {
    names: ['BANCO DE CORRIENTES S.A.', 'Banco de Corrientes', 'BANCO DE CORRIENTES'],
    logo: 'https://api.argentinadatos.com/static/logos/banco-corrientes.svg',
    shortName: 'Banco de Corrientes',
    url: 'https://www.bancodecorrientes.com.ar/inicio/ref/comparatasas?ref=comparatasas',
  },
  {
    names: ['BANCO DE LA PROVINCIA DE CORDOBA S.A.', 'Banco de Córdoba', 'BANCOR', 'Bancor'],
    logo: 'https://api.argentinadatos.com/static/logos/bancor.svg',
    shortName: 'Bancor',
    url: 'https://www.bancor.com.ar/?ref=comparatasas',
  },
  {
    names: ['BANCO HIPOTECARIO S.A.', 'Banco Hipotecario', 'BHIP', 'HIPOTECARIO'],
    logo: 'https://api.argentinadatos.com/static/logos/banco-hipotecario.svg',
    shortName: 'Banco Hipotecario',
    url: 'https://www.hipotecario.com.ar/?ref=comparatasas',
  },
  {
    names: ['BANCO DEL SOL S.A.', 'Banco del Sol', 'BANCO DEL SOL'],
    logo: 'https://api.argentinadatos.com/static/logos/banco-del-sol.svg',
    shortName: 'Banco del Sol',
    url: 'https://www.bancodelsol.com/?ref=comparatasas',
  },
  {
    names: ['BANCO BICA S.A.', 'Banco BICA', 'BANCO BICA'],
    logo: 'https://api.argentinadatos.com/static/logos/banco-bica.svg',
    shortName: 'Banco BICA',
    url: 'https://bancobica.com.ar/?ref=comparatasas',
  },
  {
    names: ['BICA CUENTA POSITIVA 1'],
    logo: 'https://api.argentinadatos.com/static/logos/banco-bica.svg',
    shortName: 'Banco BICA Cuenta Positiva 1',
    url: 'https://www.bancobica.com.ar/soluciones/cuentaspositivas.aspx?ref=comparatasas#C+1',
  },
  {
    names: ['BICA CUENTA POSITIVA 2'],
    logo: 'https://api.argentinadatos.com/static/logos/banco-bica.svg',
    shortName: 'Banco BICA Cuenta Positiva 2',
    url: 'https://www.bancobica.com.ar/soluciones/cuentaspositivas.aspx?ref=comparatasas#C+1',
  },
  {
    names: ['BICA CUENTA POSITIVA 3'],
    logo: 'https://api.argentinadatos.com/static/logos/banco-bica.svg',
    shortName: 'Banco BICA Cuenta Positiva 3',
    url: 'https://www.bancobica.com.ar/soluciones/cuentaspositivas.aspx?ref=comparatasas#C+1',
  },
  {
    names: ['BICA CUENTA POSITIVA 4'],
    logo: 'https://api.argentinadatos.com/static/logos/banco-bica.svg',
    shortName: 'Banco BICA Cuenta Positiva 4',
    url: 'https://www.bancobica.com.ar/soluciones/cuentaspositivas.aspx?ref=comparatasas#C+1',
  },
  {
    names: ['CRÉDITO REGIONAL COMPAÑÍA FINANCIERA S.A.U.', 'Crédito Regional', 'CREDITO REGIONAL'],
    logo: 'https://api.argentinadatos.com/static/logos/credito-regional.jpg',
    shortName: 'Crédito Regional',
    url: 'https://creditoregional.com.ar/?ref=comparatasas',
  },
  {
    names: ['BANCO MERIDIAN S.A.', 'Banco Meridian', 'BANCO MERIDIAN'],
    logo: 'https://api.argentinadatos.com/static/logos/banco-meridian.jpg',
    shortName: 'Banco Meridian',
    url: 'https://bancomeridian.com.ar/?ref=comparatasas',
  },
  {
    names: ['BANCO VOII S.A.', 'Banco Voii', 'BANCO VOII', 'VOII'],
    logo: 'https://api.argentinadatos.com/static/logos/banco-voii.jpg',
    shortName: 'Banco Voii',
    url: 'https://www.voii.com.ar/?ref=comparatasas',
  },
  {
    names: ['REBA COMPAÑIA FINANCIERA S.A.', 'REBA'],
    logo: 'https://api.argentinadatos.com/static/logos/reba.png',
    shortName: 'Reba',
    url: 'https://reba.com.ar/?ref=comparatasas',
  },
  {
    names: ['BANCO CMF S.A.', 'Banco CMF', 'BANCO CMF'],
    logo: 'https://api.argentinadatos.com/static/logos/banco-cmf.jpg',
    shortName: 'Banco CMF',
    url: 'https://bancocmf.com.ar/?ref=comparatasas',
  },
  {
    names: ['Banco Mariva', 'Banco Mariva S.A.', 'Mariva'],
    logo: 'https://api.argentinadatos.com/static/logos/banco-mariva.png',
    shortName: 'Banco Mariva',
    url: 'https://mariva.com.ar/?ref=comparatasas',
  },
  {
    names: ['BANCO DEL CHUBUT S.A.', 'Banco del Chubut', 'BANCO DEL CHUBUT', 'CHUBUT'],
    logo: 'https://api.argentinadatos.com/static/logos/banco-chubut.png',
    shortName: 'Banco del Chubut',
    url: 'https://bancochubut.com.ar/?ref=comparatasas',
  },
  {
    names: ['BIBANK S.A.', 'Bibank', 'BIBANK'],
    logo: 'https://api.argentinadatos.com/static/logos/bibank.jpeg',
    shortName: 'Bibank',
    url: 'https://bibank.com.ar/?ref=comparatasas',
  },
  {
    names: ['BANCO JULIO SOCIEDAD ANONIMA', 'Banco Julio', 'BANCO JULIO'],
    logo: 'https://api.argentinadatos.com/static/logos/banco-julio.jpeg',
    shortName: 'Banco Julio',
    url: 'https://www.bancojulio.com.ar/?ref=comparatasas',
  },
  {
    names: ['BANCO DINO S.A.', 'Banco Dino', 'BANCO DINO'],
    logo: 'https://api.argentinadatos.com/static/logos/banco-dino.png',
    shortName: 'Banco Dino',
    url: 'https://bancodino.com/?ref=comparatasas',
  },
  {
    names: ['BANCO DE COMERCIO S.A.', 'Banco de Comercio'],
    logo: '/assets/logos/banco-de-comercio.png',
    shortName: 'Banco de Comercio',
    url: 'https://www.bancodecomercio.com.ar/?ref=comparatasas',
  },
  {
    names: ['BANCO MASVENTAS S.A.', 'Banco Masventas', 'BANCO MASVENTAS', 'BMV'],
    logo: 'https://api.argentinadatos.com/static/logos/banco-masventas.jpeg',
    shortName: 'Banco Masventas',
    url: 'https://masventas.com.ar/?ref=comparatasas',
  },
  {
    names: ['IOL', 'Iol', 'iol', 'InvertirOnline', 'invertironline'],
    logo: 'https://api.argentinadatos.com/static/logos/iol.jpg',
    shortName: 'IOL',
    url: 'https://www.invertironline.com/?ref=comparatasas',
  },
  {
    names: ['arq', 'ARQ', 'Arq', 'dolarapp', 'DolarApp'],
    logo: 'https://api.argentinadatos.com/static/logos/arq.png',
    shortName: 'ARQ',
    url: 'https://arqfinance.com/?ref=comparatasas',
  },
  {
    names: ['airtm', 'Airtm', 'AirTM'],
    logo: 'https://api.argentinadatos.com/static/logos/airtm.svg',
    shortName: 'Airtm',
    url: 'https://www.airtm.com/?ref=comparatasas',
  },
  {
    names: ['astropay', 'Astropay', 'AstroPay'],
    logo: 'https://api.argentinadatos.com/static/logos/astropay.png',
    shortName: 'AstroPay',
    url: 'https://www.astropay.com/?ref=comparatasas',
  },
  {
    names: ['grabrfi', 'GrabrFi', 'grabr'],
    logo: 'https://api.argentinadatos.com/static/logos/grabr.svg',
    shortName: 'GrabrFi',
    url: 'https://grabrfi.com/?ref=comparatasas',
  },
  {
    names: ['payoneer', 'Payoneer'],
    logo: 'https://api.argentinadatos.com/static/logos/payoneer.svg',
    shortName: 'Payoneer',
    url: 'https://www.payoneer.com/?ref=comparatasas',
  },
  {
    names: ['takenos', 'Takenos'],
    logo: 'https://api.argentinadatos.com/static/logos/takenos.svg',
    shortName: 'Takenos',
    url: 'https://www.takenos.com/?ref=comparatasas',
  },
  {
    names: ['wise', 'Wise'],
    logo: 'https://api.argentinadatos.com/static/logos/wise.svg',
    shortName: 'Wise',
    url: 'https://wise.com/?ref=comparatasas',
  },
  {
    names: ['wallbit', 'Wallbit'],
    logo: 'https://api.argentinadatos.com/static/logos/wallbit.png',
    shortName: 'Wallbit',
    url: 'https://www.wallbit.io/en?ref=comparatasas',
  },
  {
    names: ['peanut', 'Peanut'],
    logo: 'https://api.argentinadatos.com/static/logos/peanut.svg',
    shortName: 'Peanut',
    url: 'https://peanut.me/?ref=comparatasas',
  },
  {
    names: ['vitawallet', 'Vita Wallet', 'VitaWallet'],
    logo: 'https://api.argentinadatos.com/static/logos/vitawallet.svg',
    shortName: 'Vita Wallet',
    url: 'https://vitawallet.io/ar?ref=comparatasas',
  },

  {
    names: ['SBS', 'SBS Fondos', 'SBS Asset Management'],
    logo: 'https://api.argentinadatos.com/static/logos/sbs.jpg',
    shortName: 'SBS',
    url: 'https://sbsfondos.com/?ref=comparatasas',
  },
  {
    names: ['YPF', 'ypf', 'Ypf'],
    logo: 'https://api.argentinadatos.com/static/logos/ypf.svg',
    shortName: 'YPF',
    url: 'https://app.ypf.com/?ref=comparatasas',
  },
  {
    names: ['Adcap', 'adcap', 'ADCAP'],
    logo: 'https://api.argentinadatos.com/static/logos/adcap.svg',
    shortName: 'Adcap',
    url: 'https://asset.ad-cap.com.ar/?ref=comparatasas',
  },
  {
    names: ['Allaria', 'allaria', 'Allaria Inversiones'],
    logo: 'https://api.argentinadatos.com/static/logos/allaria.png',
    shortName: 'Allaria',
    url: 'https://allariainversiones.com.ar/?ref=comparatasas',
  },
  {
    names: ['Brubank', 'BRUBANK'],
    logo: 'https://api.argentinadatos.com/static/logos/brubank.png',
    shortName: 'Brubank',
    url: 'https://www.brubank.com/?ref=comparatasas',
  },
  {
    names: ['BRUBANK CUENTA MAX'],
    logo: 'https://api.argentinadatos.com/static/logos/brubank.png',
    shortName: 'Brubank Cuenta Max',
    url: 'https://www.brubank.com/?ref=comparatasas',
  },
  {
    names: ['BRUBANK CUENTA MAX SELECCIONADA'],
    logo: 'https://api.argentinadatos.com/static/logos/brubank.png',
    shortName: 'Brubank Cuenta Max (cartera seleccionada)',
    url: 'https://www.brubank.com/?ref=comparatasas',
  },
  {
    names: ['satoshitango', 'SatoshiTango', 'SATOSHITANGO'],
    logo: 'https://api.argentinadatos.com/static/logos/satoshitango.jpg',
    shortName: 'SatoshiTango',
    url: 'https://www.satoshitango.com/?ref=comparatasas',
  },
  {
    names: ['stonex', 'StoneX', 'STONEX'],
    logo: 'https://api.argentinadatos.com/static/logos/stonex.jpg',
    shortName: 'StoneX',
    url: 'https://www.stonex.com/en/?ref=comparatasas',
  },
  {
    names: ['Bull Market', 'bullmarket', 'Bull Market Brokers'],
    logo: 'https://api.argentinadatos.com/static/logos/bull-market.png',
    shortName: 'Bull Market',
    url: 'https://bullmarketbrokers.com/?ref=comparatasas',
  },
  {
    names: ['PPI', 'ppi', 'Portfolio Personal', 'Portfolio Personal Inversiones'],
    logo: 'https://api.argentinadatos.com/static/logos/ppi.png',
    shortName: 'PPI',
    url: 'https://www.portfoliopersonal.com/?ref=comparatasas',
  },
  {
    names: ['ecovalores', 'Eco Valores', 'eco valores'],
    logo: 'https://api.argentinadatos.com/static/logos/ecovalores.svg',
    shortName: 'Eco Valores',
    url: 'https://www.ecovalores.com.ar/?ref=comparatasas',
  },
  {
    names: ['puente', 'Puente'],
    logo: 'https://api.argentinadatos.com/static/logos/puente.svg',
    shortName: 'Puente',
    url: 'https://www.puentenet.com/?ref=comparatasas',
  },
  {
    names: ['Galicia Securities', 'galicia securities'],
    logo: 'https://api.argentinadatos.com/static/logos/galicia.png',
    shortName: 'Galicia Securities',
    url: 'https://www.galiciasecurities.com.ar/?ref=comparatasas',
  },
  {
    names: ['rava', 'Rava', 'Rava Bursátil', 'Rava Bursatil'],
    logo: 'https://api.argentinadatos.com/static/logos/rava.png',
    shortName: 'Rava',
    url: 'https://www.rava.com/?ref=comparatasas',
  },
  {
    names: ['Galileo'],
    logo: 'https://api.argentinadatos.com/static/logos/galileo.png',
    shortName: 'Galileo',
    url: '#',
  },
  {
    names: ['Consultatio'],
    logo: 'https://api.argentinadatos.com/static/logos/consultatio.png',
    shortName: 'Consultatio',
    url: 'https://www.consultatio.com.ar/?ref=comparatasas',
  },
  {
    names: ['Delta'],
    logo: 'https://api.argentinadatos.com/static/logos/delta.png',
    shortName: 'Delta',
    url: '#',
  },
  {
    names: ['Cresium', 'cresium', 'CRESIUM'],
    logo: 'https://api.argentinadatos.com/static/logos/cresium.jpg',
    shortName: 'Cresium',
    url: 'https://cresium.com/?ref=comparatasas',
  },
  {
    names: ['Nuez App', 'Nuez', 'nuez'],
    logo: 'https://api.argentinadatos.com/static/logos/nuez.svg',
    shortName: 'Nuez App',
    url: 'https://nuez.app/?ref=comparatasas',
  },
  {
    names: ['Talo Pay', 'Talo', 'talo'],
    logo: 'https://api.argentinadatos.com/static/logos/talo.png',
    shortName: 'Talo Pay',
    url: 'https://talo.com.ar/?ref=comparatasas',
  },
  {
    names: ['toronto'],
    logo: 'https://api.argentinadatos.com/static/logos/toronto.png',
    shortName: 'Toronto',
    url: 'https://www.torontotrust.com.ar/?ref=comparatasas',
  },
  {
    names: ['BINANCE', 'Binance', 'binance'],
    logo: 'https://api.argentinadatos.com/static/logos/binance.png',
    shortName: 'Binance',
    url: 'https://www.binance.com/',
  },
  {
    names: ['BYBIT', 'Bybit', 'bybit'],
    logo: 'https://api.argentinadatos.com/static/logos/bybit.png',
    shortName: 'Bybit',
    url: 'https://www.bybit.com/',
  },
  {
    names: ['OKEX', 'OKX', 'okex', 'okx'],
    logo: 'https://api.argentinadatos.com/static/logos/okx.png',
    shortName: 'OKX',
    url: 'https://www.okx.com/',
  },
  {
    names: ['BITGET', 'Bitget', 'bitget'],
    logo: 'https://api.argentinadatos.com/static/logos/bitget.png',
    shortName: 'Bitget',
    url: 'https://www.bitget.com/',
  },
  {
    names: ['CRYPTO_COM', 'Crypto.com', 'crypto.com', 'CRYPTO.COM'],
    logo: 'https://api.argentinadatos.com/static/logos/crypto-com.png',
    shortName: 'Crypto.com',
    url: 'https://crypto.com/',
  },
  {
    names: ['KUCOIN', 'KuCoin', 'kucoin'],
    logo: 'https://api.argentinadatos.com/static/logos/kucoin.png',
    shortName: 'KuCoin',
    url: 'https://www.kucoin.com/',
  },
  {
    names: ['Claro Pay', 'CLARO PAY'],
    logo: 'https://api.argentinadatos.com/static/logos/claropay.svg',
    shortName: 'Claro Pay',
    url: 'https://claropay.com.ar/?ref=comparatasas',
  },
  {
    names: ['CencoPay', 'CENCOPAY'],
    logo: 'https://api.argentinadatos.com/static/logos/cencopay.svg',
    shortName: 'CencoPay',
    url: 'https://cencopay.ar/?ref=comparatasas',
  },
  {
    names: ['CARREFOUR BANCO'],
    logo: 'https://api.argentinadatos.com/static/logos/carrefour-banco.png',
    shortName: 'Carrefour Banco',
    url: 'https://www.bancodeserviciosfinancieros.com.ar/?ref=comparatasas.ar',
  },
  {
    names: ['lucamoney', 'LucaMoney', 'LUCA MONEY'],
    logo: 'https://api.argentinadatos.com/static/logos/lucamoney.png',
    shortName: 'LucaMoney',
    url: 'https://www.lucamoney.com/?ref=comparatasas',
  },
  {
    names: ['BANCO PATAGONIA S.A.', 'Banco Patagonia', 'Patagonia', 'PATAGONIA'],
    logo: 'https://api.argentinadatos.com/static/logos/banco-patagonia.svg',
    shortName: 'Banco Patagonia',
    url: 'https://www.bancopatagonia.com.ar/?ref=comparatasas.ar',
  },
  {
    names: ['decrypto', 'Decrypto', 'DECRYPTO'],
    logo: 'https://api.argentinadatos.com/static/logos/decrypto.svg',
    shortName: 'Decrypto',
    url: 'https://www.decrypto.la/?ref=comparatasas',
  },
  {
    names: ['vesseo', 'Vesseo', 'VESSEO'],
    logo: 'https://api.argentinadatos.com/static/logos/vesseo.svg',
    shortName: 'Vesseo',
    url: 'https://vesseoapp.com/?ref=comparatasas.ar',
  },
  {
    names: ['capyfi', 'CapyFi', 'CAPYFI'],
    logo: 'https://api.argentinadatos.com/static/logos/capyfi.png',
    shortName: 'CapyFi',
    url: 'https://capyfi.com/?ref=comparatasas',
  },
  {
    names: ['KPK_ETHEREUM', 'KPK · Ethereum', 'KPK Ethereum'],
    logo: 'https://api.argentinadatos.com/static/logos/morpho.png',
    shortName: 'KPK · Ethereum',
    url: 'https://app.morpho.org/ethereum/vault/0xb5ce3CA2C774b72955C25875022FdD91f7a7B938/kpk-wars-yield',
  },
  {
    names: ['KPK_ARC', 'KPK · Arc', 'KPK Arc'],
    logo: 'https://api.argentinadatos.com/static/logos/morpho.png',
    shortName: 'KPK · Arc',
    url: 'https://app.morpho.org/arc/vault/0xF0943081f646f21cF5BFBa8e0F670C4248ab0ba5/kpk-wars-yield',
  },
  {
    names: ['ARGT_PRIME', 'ARGt Prime', 'ARGt Prime · Arbitrum'],
    logo: 'https://api.argentinadatos.com/static/logos/morpho.png',
    shortName: 'ARGt Prime · Arbitrum',
    url: 'https://app.morpho.org/arbitrum/vault/0x9Dd3F844747AB78d616BF76DB92756E17A064aDD/argt-prime',
  },
  {
    names: ['Morpho', 'MORPHO'],
    logo: 'https://api.argentinadatos.com/static/logos/morpho.png',
    shortName: 'Morpho',
    url: 'https://app.morpho.org/',
  },
  {
    names: ['Lune.fi', 'LUNE.FI', 'lunefi'],
    logo: 'https://api.argentinadatos.com/static/logos/lune.png',
    shortName: 'Lune.fi',
    url: 'https://lune.fi/investments?ref=comparatasas',
  },
  {
    names: ['berry', 'Berry', 'BERRY'],
    logo: 'https://api.argentinadatos.com/static/logos/berry.svg',
    shortName: 'Berry',
    url: 'https://berryinvesting.com/',
  },
  {
    names: ['Banco Coinag', 'Coinag', 'BANCO COINAG S.A.'],
    logo: 'https://api.argentinadatos.com/static/logos/banco-coinag.png',
    shortName: 'Banco Coinag',
    url: 'https://www.bancocoinag.com/',
  },
  {
    names: ['Banco Columbia', 'Columbia', 'BANCO COLUMBIA S.A.'],
    logo: 'https://api.argentinadatos.com/static/logos/banco-columbia.svg',
    shortName: 'Banco Columbia',
    url: 'https://www.bancocolumbia.com.ar/',
  },
  {
    names: ['Banco de La Pampa', 'BANCO DE LA PAMPA SA'],
    logo: 'https://api.argentinadatos.com/static/logos/banco-de-la-pampa.png',
    shortName: 'Banco de La Pampa',
    url: 'https://www.bancodelapampa.com.ar/',
  },
  {
    names: ['Banco República (BROU)', 'BROU', 'BANCO DE LA REPUBLICA ORIENTAL DEL URUGUAY'],
    logo: 'https://api.argentinadatos.com/static/logos/brou.png',
    shortName: 'Banco República (BROU)',
    url: 'https://www.brou.com.uy/',
  },
  {
    names: ['Banco San Juan', 'BANCO DE SAN JUAN S.A.'],
    logo: 'https://api.argentinadatos.com/static/logos/banco-san-juan.png',
    shortName: 'Banco San Juan',
    url: 'https://www.bancosanjuan.com/',
  },
  {
    names: ['Banco Santa Cruz', 'BANCO DE SANTA CRUZ S.A.'],
    logo: 'https://api.argentinadatos.com/static/logos/banco-santa-cruz.png',
    shortName: 'Banco Santa Cruz',
    url: 'https://www.bancosantacruz.com/',
  },
  {
    names: ['Banco Santiago del Estero', 'BSE', 'BANCO DE SANTIAGO DEL ESTERO S.A.'],
    logo: 'https://api.argentinadatos.com/static/logos/banco-santiago-del-estero.png',
    shortName: 'Banco Santiago del Estero',
    url: 'https://www.bse.com.ar/',
  },
  {
    names: ['BST', 'BANCO DE SERVICIOS Y TRANSACCIONES SAU'],
    logo: 'https://api.argentinadatos.com/static/logos/bst.svg',
    shortName: 'BST',
    url: 'https://www.bst.com.ar/',
  },
  {
    names: ['VALO', 'Banco de Valores', 'BANCO DE VALORES S.A.'],
    logo: 'https://api.argentinadatos.com/static/logos/banco-de-valores.svg',
    shortName: 'VALO',
    url: 'https://www.valo.ar/',
  },
  {
    names: ['BIND', 'Banco Industrial', 'BIND Banco Industrial', 'BANCO INDUSTRIAL S.A.'],
    logo: 'https://api.argentinadatos.com/static/logos/bind.png',
    shortName: 'BIND',
    url: 'https://www.bind.com.ar/',
  },
  {
    names: ['Banco Municipal de Rosario', 'BMR', 'Banco Municipal'],
    logo: 'https://api.argentinadatos.com/static/logos/banco-municipal-rosario.svg',
    shortName: 'Banco Municipal de Rosario',
    url: 'https://www.bmros.com.ar/',
  },
  {
    names: ['Banco Provincia del Neuquén', 'BPN', 'BANCO PROVINCIA DEL NEUQUÉN SOCIEDAD ANÓNIMA'],
    logo: 'https://api.argentinadatos.com/static/logos/bpn.png',
    shortName: 'Banco Provincia del Neuquén',
    url: 'https://www.bpn.com.ar/',
  },
  {
    names: ['Banco Rioja', 'BANCO RIOJA SOCIEDAD ANONIMA UNIPERSONAL'],
    logo: 'https://api.argentinadatos.com/static/logos/banco-rioja.png',
    shortName: 'Banco Rioja',
    url: 'https://www.bancorioja.com.ar/',
  },
  {
    names: ['Banco Roela', 'BANCO ROELA S.A.'],
    logo: 'https://api.argentinadatos.com/static/logos/banco-roela.png',
    shortName: 'Banco Roela',
    url: 'https://www.bancoroela.com.ar/',
  },
  {
    names: ['Banco Sucrédito', 'Banco Sucrédito Regional', 'BANCO SUCREDITO REGIONAL S.A.U.'],
    logo: 'https://api.argentinadatos.com/static/logos/banco-sucredito.png',
    shortName: 'Banco Sucrédito',
    url: 'https://www.bancosucredito.com.ar/',
  },
  {
    names: [
      'Efectivo Sí',
      'EFECTIVOSI',
      'Compañía Financiera Argentina',
      'COMPAÑIA FINANCIERA ARGENTINA S.A.',
    ],
    logo: 'https://api.argentinadatos.com/static/logos/efectivo-si.png',
    shortName: 'Efectivo Sí',
    url: 'https://www.efectivosi.com.ar/',
  },
  {
    names: ['Banco Entre Ríos', 'Nuevo Banco de Entre Ríos', 'NUEVO BANCO DE ENTRE RÍOS S.A.'],
    logo: 'https://api.argentinadatos.com/static/logos/banco-entre-rios.png',
    shortName: 'Banco Entre Ríos',
    url: 'https://www.bancoentrerios.com.ar/',
  },
  {
    names: [
      'Banco Santa Fe',
      'Nuevo Banco de Santa Fe',
      'NUEVO BANCO DE SANTA FE SOCIEDAD ANONIMA',
    ],
    logo: 'https://api.argentinadatos.com/static/logos/banco-santa-fe.png',
    shortName: 'Banco Santa Fe',
    url: 'https://www.bancosantafe.com.ar/',
  },
  {
    names: ['Nuevo Banco del Chaco', 'NBCH', 'NUEVO BANCO DEL CHACO S. A.'],
    logo: 'https://api.argentinadatos.com/static/logos/banco-chaco.png',
    shortName: 'Nuevo Banco del Chaco',
    url: 'https://www.nbch.com.ar/',
  },
  {
    names: ['Banco Piano', 'BANCO PIANO S.A.'],
    logo: 'https://api.argentinadatos.com/static/logos/banco-piano.png',
    shortName: 'Banco Piano',
    url: 'https://www.bancopiano.com.ar/',
  },
  {
    names: ['Banco de Formosa', 'BANCO DE FORMOSA S.A.'],
    logo: 'https://api.argentinadatos.com/static/logos/banco-formosa.png',
    shortName: 'Banco de Formosa',
    url: 'https://www.bancoformosa.com.ar/',
  },
  {
    names: ['Banco Tierra del Fuego', 'BTF', 'BANCO PROVINCIA DE TIERRA DEL FUEGO'],
    logo: 'https://api.argentinadatos.com/static/logos/banco-tierra-del-fuego.png',
    shortName: 'BTF',
    url: 'https://www.btf.com.ar/',
  },
  {
    names: ['Montemar Pay', 'Montemar', 'MONTEMAR COMPAÑIA FINANCIERA S.A.'],
    logo: 'https://api.argentinadatos.com/static/logos/montemar.svg',
    shortName: 'Montemar Pay',
    url: 'https://www.montemar.com.ar/',
  },
]

export function getInstitutionLogo(name: string): string | undefined {
  const key = name.trim().toLowerCase()

  for (const inst of institutions) {
    if (inst.names.map((n) => n.toLowerCase()).includes(key)) {
      return inst.logo
    }
  }

  return undefined
}

export function getInstitutionShortName(name: string): string {
  const key = name.trim().toLowerCase()

  for (const inst of institutions) {
    if (inst.names.map((n) => n.toLowerCase()).includes(key)) {
      return inst.shortName
    }
  }

  return name
}

export function getInstitutionUrl(name: string, medium = 'referral'): string | undefined {
  const key = name.trim().toLowerCase()

  for (const inst of institutions) {
    if (inst.names.map((n) => n.toLowerCase()).includes(key)) {
      if (!inst.url || inst.url === '#') return inst.url
      return withOutboundUtm(inst.url, medium)
    }
  }

  return undefined
}
