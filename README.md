<div align="center">

<a href="https://quito.integroecuador.dev"><img src="docs/marca.png" alt="Quito a la Vista" width="640"></a>

<h1>Quito a la Vista</h1>

Mapa público y abierto de baches, socavones, fugas de agua,<br>luminarias y contenedores dañados en Quito.

**[Abrir el mapa](https://quito.integroecuador.dev)** &nbsp;|&nbsp; [Reportar un daño o Problema](https://quito.integroecuador.dev/reportar) &nbsp;|&nbsp; [Descargar los datos](https://quito.integroecuador.dev/datos/reportes.csv)

[![CI](https://github.com/BenjaminG-dev-sys/quito-a-la-vista/actions/workflows/ci.yml/badge.svg)](https://github.com/BenjaminG-dev-sys/quito-a-la-vista/actions/workflows/ci.yml)
[![Licencia: AGPL-3.0](https://img.shields.io/badge/licencia-AGPL--3.0-1f1714)](LICENSE)
[![Datos: ODbL](https://img.shields.io/badge/datos-ODbL-f08a78)](https://opendatacommons.org/licenses/odbl/1-0/)

</div>

![Mapa de Quito con los daños marcados, junto a la lista de reportes y problemas](docs/portada.png)

## Qué puedes hacer

- Ver los daños en un mapa o en una lista, por tipo y por estado.
- Buscar por calle o barrio, u ordenar la lista por cercanía.
- Reportar desde el celular, sin crear una cuenta, y seguir tu reporte con un enlace privado.
- Confirmar si un daño sigue ahí o enviar una foto del arreglo.
- Ver el historial de cada daño, con el antes y el después.
- Borrar tu reporte cuando quieras, desde tu enlace.
- Ver el [panorama](https://quito.integroecuador.dev/panorama): cuántos daños hay y cuáles llevan más tiempo.
- Compartir un reporte por WhatsApp.
- Descargar todos los datos en CSV o GeoJSON.

Responde al [Problema 8](https://soluciones.redplanettribe.org/problemas/8) de la comunidad Red Planet Tribe.

> [!IMPORTANT]
> Quito a la Vista **no es un canal oficial** y no envía los reportes al Municipio.

## En el celular

|                                          Mapa                                           |                                            Reportar                                            |                                                   Ficha                                                   |                                          Panorama                                           |
| :-------------------------------------------------------------------------------------: | :--------------------------------------------------------------------------------------------: | :-------------------------------------------------------------------------------------------------------: | :-----------------------------------------------------------------------------------------: |
| <img src="docs/celular-mapa.png" alt="Mapa y lista de daños en un celular" width="200"> | <img src="docs/celular-reportar.png" alt="Formulario para elegir el tipo de daño" width="200"> | <img src="docs/celular-ficha.png" alt="Ficha de un daño arreglado, con sus fechas y fuentes" width="200"> | <img src="docs/celular-panorama.png" alt="Cantidad de daños por tipo y estado" width="200"> |

## De dónde salen los datos

El mapa empezó con daños informados por la prensa. Cada uno muestra el medio, el enlace y la fecha; su ubicación puede ser aproximada. Los demás los envían las personas y se revisan antes de publicarse.

Cada daño muestra cómo se verificó:

| Etiqueta                | Qué significa                                      |
| ----------------------- | -------------------------------------------------- |
| Confirmado por vecinos  | Dos o más personas dijeron que sigue ahí           |
| Informado por la prensa | Tiene el enlace a una nota                         |
| Revisado                | Una persona lo aprobó y nadie más lo ha confirmado |

Un daño que nadie confirma en 60 días pasa a «Sin confirmar». Más reportes en un barrio no significan que tenga más daños.

## Inicio rápido

Necesitas Node.js 24 y pnpm 10. No hace falta una cuenta de Cloudflare.

```bash
git clone https://github.com/BenjaminG-dev-sys/quito-a-la-vista.git
cd quito-a-la-vista
pnpm install
cp .dev.vars.example .dev.vars   # elige la contraseña del panel
pnpm db:migrate
pnpm dev
```

Abre <http://localhost:6767>. El panel de revisión está en `/revisar`.

Para cargar en tu copia los mismos reportes de prensa y sus arreglos:

```bash
pnpm wrangler d1 execute DB --local --file db/reportes-prensa.sql
pnpm wrangler d1 execute DB --local --file db/novedades-prensa.sql
```

| Comando                       | Qué hace                                                                  |
| ----------------------------- | ------------------------------------------------------------------------- |
| `pnpm lint` y `pnpm check`    | Revisan estilo, errores comunes y tipos                                   |
| `pnpm test`                   | Prueba las reglas con una base D1 local                                   |
| `pnpm build && pnpm test:e2e` | Prueba el recorrido, la accesibilidad, una red lenta y cinco dispositivos |
| `pnpm humo`                   | Comprueba el sitio publicado, sin escribir en él                          |
| `pnpm licenses:check`         | Falla si una dependencia no es abierta                                    |

## Cómo funciona

| Parte          | Tecnología                                                                                                                          |
| -------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| Web y API      | [SvelteKit](https://svelte.dev/docs/kit)                                                                                            |
| Datos          | SQLite, en [Cloudflare D1](https://developers.cloudflare.com/d1/)                                                                   |
| Fotos          | [Cloudflare R2](https://developers.cloudflare.com/r2/)                                                                              |
| Mapa           | [MapLibre](https://maplibre.org), [OpenFreeMap](https://openfreemap.org) y [OpenStreetMap](https://www.openstreetmap.org/copyright) |
| Letra e iconos | Host Grotesk, Geist Mono y [Lucide](https://lucide.dev)                                                                             |

Todo el código y sus dependencias son abiertos, sin Google Maps, Mapbox ni claves de API. El sitio público se aloja en Cloudflare, que es un servicio privado; el proyecto funciona completo en tu computadora sin él.

## Privacidad

- Un reporte es privado hasta que una persona lo aprueba. Toda lectura pública pasa por la vista `public_reports`.
- Las fotos, también las del arreglo, pierden sus metadatos. Quien revisa cubre caras y placas, y la original se borra al publicar.
- «Estoy en el lugar» y «Cerca de mí» comparan la ubicación en el dispositivo: el sitio no la recibe.
- El enlace de seguimiento no se guarda, solo un código irreversible.
- Se cuentan visitas, velocidad y errores en totales por día, sin cookies ni datos de quien visita.
- Quien reporta puede borrar su reporte y sus fotos desde su enlace.
- No hay cuentas ni publicidad. La dirección IP no se guarda.

El detalle está en [Privacidad](https://quito.integroecuador.dev/privacidad) y [Términos](https://quito.integroecuador.dev/terminos).

## Publicar tu propia copia

1. Crea los recursos con `pnpm wrangler d1 create quito-a-la-vista` y `pnpm wrangler r2 bucket create quito-a-la-vista-fotos`.
2. En `wrangler.jsonc`, cambia `database_id` y el dominio de `routes` por los tuyos.
3. Cambia la dirección en `scripts/humo.js` y publica con `pnpm run deploy`.
4. Define la contraseña del panel con `pnpm wrangler secret put ADMIN_PASSWORD`.

El respaldo, la restauración, la reversión y las alertas están en la [guía de operación](docs/OPERACION.md).

Para otra ciudad, cambia también el límite y el centro en `src/lib/geo/`, `maxBounds` en `src/lib/map/map.ts` y, antes de crear la base, los rangos de `lat` y `lng` en `db/migrations/0001_reports.sql`.

## Marca

El logo es el rombo de las señales del mapa con una Q adentro. Está en [`docs/logo.svg`](docs/logo.svg).

| Color                                                  | Hex       | Uso                             |
| ------------------------------------------------------ | --------- | ------------------------------- |
| ![](https://img.shields.io/badge/-1f1714-1f1714) Tinta | `#1f1714` | Texto, botones y daños abiertos |
| ![](https://img.shields.io/badge/-f8f4f1-f8f4f1) Papel | `#f8f4f1` | Fondo                           |
| ![](https://img.shields.io/badge/-f08a78-f08a78) Coral | `#f08a78` | Acento del logo                 |
| ![](https://img.shields.io/badge/-21763c-21763c) Verde | `#21763c` | Daños arreglados                |

## Contribuir

Las ideas y los errores se reciben en los [issues](https://github.com/BenjaminG-dev-sys/quito-a-la-vista/issues). Lee antes [CONTRIBUTING.md](CONTRIBUTING.md).

## Licencia

El código usa la licencia [AGPL-3.0](LICENSE). Los reportes se publican con la licencia [ODbL](https://opendatacommons.org/licenses/odbl/).

Creado por [BenjaminG-dev-sys](https://github.com/BenjaminG-dev-sys).
