# Quito a la Vista

[![CI](https://github.com/BenjaminG-dev-sys/quito-a-la-vista/actions/workflows/ci.yml/badge.svg)](https://github.com/BenjaminG-dev-sys/quito-a-la-vista/actions/workflows/ci.yml)
[![Licencia: AGPL-3.0](https://img.shields.io/badge/licencia-AGPL--3.0-blue)](LICENSE)

Mapa público y abierto de daños urbanos en Quito: baches, socavones, fugas de agua, luminarias y contenedores de basura dañados.

> [!NOTE]
> El proyecto está en construcción. Hoy existe la base técnica; todavía no hay mapa ni se reciben reportes.

## Por qué

En Quito, cada entidad recibe los reportes de daños por su propio canal. No encontramos un lugar público que muestre qué se reportó, dónde y cuánto tiempo lleva sin arreglo.

Este proyecto responde al [Problema 8](https://soluciones.redplanettribe.org/problemas/8) de la comunidad Red Planet Tribe.

## Qué hará

- [x] Base del proyecto
- [ ] Mapa de Quito con filtros y vista de lista
- [ ] Reportar un daño desde el celular, sin crear cuenta
- [ ] Revisar cada reporte antes de publicarlo
- [ ] Confirmar, compartir y descargar los datos
- [ ] Sitio público

Quito a la Vista **no es un canal oficial** y no enviará los reportes al Municipio.

## Inicio rápido

Necesitas [Docker](https://docs.docker.com/get-started/get-docker/).

```bash
git clone https://github.com/BenjaminG-dev-sys/quito-a-la-vista.git
cd quito-a-la-vista
docker compose up --build
```

Abre <http://localhost:3000>. Para comprobar la base de datos, abre <http://localhost:3000/salud>.

## Desarrollo

Necesitas Node.js 24 y pnpm 10.

```bash
cp .env.example .env
docker compose up -d db
pnpm install
node --env-file=.env scripts/migrate.js
pnpm dev
```

| Comando                       | Qué hace                                                 |
| ----------------------------- | -------------------------------------------------------- |
| `pnpm lint`                   | Revisa estilo y errores comunes                          |
| `pnpm check`                  | Revisa los tipos                                         |
| `pnpm test`                   | Prueba las reglas y la base de datos; no necesita Docker |
| `pnpm build && pnpm test:e2e` | Prueba el sitio en un navegador                          |
| `pnpm licenses:check`         | Falla si una dependencia no es abierta                   |

## Cómo funciona

| Parte                | Tecnología                                                                                                                          |
| -------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| Web y API            | [SvelteKit](https://svelte.dev/docs/kit)                                                                                            |
| Base de datos        | [PostgreSQL](https://www.postgresql.org) con [PostGIS](https://postgis.net)                                                         |
| Mapa (próxima etapa) | [MapLibre](https://maplibre.org), [OpenFreeMap](https://openfreemap.org) y [OpenStreetMap](https://www.openstreetmap.org/copyright) |

Todo el software es de código abierto. No usa Google Maps, Mapbox ni claves de API.

## Privacidad

Estas reglas guían el diseño:

- Un reporte es privado hasta que una persona lo aprueba. La base de datos lo separa en la vista `public_reports`.
- No habrá cuentas para vecinos ni analítica de terceros.
- Las fotos perderán sus metadatos, y las caras y placas se difuminarán antes de publicar.

## Contribuir

Las ideas y los errores se reciben en los [issues](https://github.com/BenjaminG-dev-sys/quito-a-la-vista/issues). Lee antes [CONTRIBUTING.md](CONTRIBUTING.md).

## Licencia

El código usa la licencia [AGPL-3.0](LICENSE). Los reportes se publicarán con la licencia [ODbL](https://opendatacommons.org/licenses/odbl/).

Creado por [BenjaminG-dev-sys](https://github.com/BenjaminG-dev-sys).
