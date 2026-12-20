<script setup lang="ts">
import { jsonLdScript, OPEN_DATA_LICENSE_URL, sitePublisher } from '~/lib/json-ld'

definePageMeta({
  pageTitle: 'Uso de los datos',
  pageDescription: 'Condiciones de uso de los datos abiertos de Compara Tasas.',
})

useSeoMeta({
  title: 'Uso de los datos',
  description:
    'Condiciones de uso de los datos abiertos de Compara Tasas: consulta libre, cita de la fuente y alcance de las estadísticas públicas.',
  ogTitle: 'Uso de los datos - Compara Tasas',
  ogDescription:
    'Condiciones de uso de los datos abiertos de Compara Tasas: consulta libre, cita de la fuente y alcance de las estadísticas públicas.',
  twitterTitle: 'Uso de los datos - Compara Tasas',
  twitterDescription:
    'Condiciones de uso de los datos abiertos de Compara Tasas: consulta libre, cita de la fuente y alcance de las estadísticas públicas.',
})

useHead({
  link: [
    { rel: 'canonical', href: OPEN_DATA_LICENSE_URL },
    { rel: 'alternate', hreflang: 'es-AR', href: OPEN_DATA_LICENSE_URL },
    { rel: 'alternate', hreflang: 'x-default', href: OPEN_DATA_LICENSE_URL },
  ],
  script: [
    jsonLdScript({
      '@context': 'https://schema.org',
      '@type': 'WebPage',
      name: 'Uso de los datos - Compara Tasas',
      url: OPEN_DATA_LICENSE_URL,
      description: 'Condiciones de uso de los datos abiertos de Compara Tasas.',
      publisher: sitePublisher,
    }),
  ],
})
</script>

<template>
  <div class="prose prose-neutral dark:prose-invert max-w-none space-y-6">
    <p>
      Esta página indica cómo se pueden usar las estadísticas públicas de
      <strong>comparatasas.ar</strong> publicadas en
      <NuxtLink to="/datos-abiertos">Datos abiertos</NuxtLink>.
    </p>

    <h2>Qué cubre</h2>
    <p>
      Cubre los archivos JSON de visitas y clics salientes del sitio: resúmenes, tendencias y
      rankings agregados por día, sección y proveedor. No incluye datos personales ni el detalle de
      una sesión individual.
    </p>

    <h2>Uso permitido</h2>
    <p>
      Se pueden consultar, descargar y reutilizar esos datos. Eso incluye conservar una copia local
      y publicar un trabajo basado en ellos, siempre que el uso no presente las cifras como una
      medición oficial de un banco, una billetera o un organismo público.
    </p>

    <h2>Cita</h2>
    <p>Una publicación que use estos datos tiene que citar el sitio:</p>
    <blockquote>Compara Tasas <a href="https://comparatasas.ar">https://comparatasas.ar</a></blockquote>

    <h2>Actualización</h2>
    <p>
      Los archivos se regeneran una vez por día. El último día puede figurar incompleto. Las
      condiciones de esta página pueden actualizarse; vale la versión publicada en esta URL.
    </p>

    <h2>Contacto</h2>
    <p>
      Consultas sobre el uso de los datos:
      <a href="mailto:hi@enzonotario.me">hi@enzonotario.me</a>
      o la página <NuxtLink to="/contact">Contacto</NuxtLink>.
    </p>
  </div>
</template>
