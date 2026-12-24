# Guía de operación

Qué hacer para publicar, vigilar y recuperar Quito a la Vista.

## Publicar

```bash
pnpm deploy:pruebas   # sitio de pruebas, con su propia base y sus fotos
pnpm run deploy       # sitio público
```

`pnpm run deploy` respalda la base, comprueba que la copia se puede restaurar, construye, aplica las migraciones, despliega y revisa el sitio. Se detiene en el primer paso que falle.

La dirección del sitio de pruebas aparece al desplegarlo. No sale en los buscadores. Su panel necesita una contraseña distinta: `pnpm wrangler secret put ADMIN_PASSWORD --env pruebas`.

### Publicar desde GitHub

Está apagado. Para que cada cambio en `main` se publique solo cuando pasen las pruebas:

1. En Cloudflare, crea un token con permiso para editar Workers, D1 y R2.
2. En GitHub, en **Settings > Secrets and variables > Actions**, guarda los secretos `CLOUDFLARE_API_TOKEN` y `CLOUDFLARE_ACCOUNT_ID`.
3. Ahí mismo, crea la variable `PUBLICAR` con el valor `si`.

## Si una versión sale mal

1. Mira las versiones: `pnpm wrangler deployments list`.
2. Vuelve a la anterior: `pnpm wrangler rollback <id de la versión>`.
3. Comprueba el sitio: `pnpm humo`.

La reversión cambia el código, no la base. Por eso una migración solo debe agregar tablas o columnas: así la versión anterior sigue funcionando.

## Respaldo

`pnpm respaldo` guarda la base y las fotos públicas en `../respaldos`, y restaura la copia en una base temporal para comprobarla. Hazlo una vez por semana y antes de cada cambio grande.

El respaldo es privado: incluye reportes sin revisar y el secreto de la instalación. No lo subas a GitHub. Las fotos por revisar no se copian. Borra los respaldos viejos, porque pueden tener reportes que alguien ya eliminó.

## Recuperar datos

**Un error reciente.** D1 guarda el historial de la base: 7 días en el plan gratuito y 30 en el de pago. Vuelve a un momento exacto con:

```bash
pnpm wrangler d1 time-travel restore DB --timestamp=2026-12-24T15:00:00Z
```

Se pierde lo que llegó después de ese momento. El comando muestra una marca para deshacerlo.

**La base se perdió.** Crea una con `pnpm wrangler d1 create`, pon su `database_id` en `wrangler.jsonc` y carga la copia:

```bash
pnpm wrangler d1 execute DB --remote --file ../respaldos/<carpeta>/base.sql
```

**Fotos.** Sube cada una con `pnpm wrangler r2 object put quito-a-la-vista-fotos/publicas/<archivo> --file <archivo> --remote`.

## Vigilancia y alertas

- **Caídas y errores:** [vigilancia.yml](../.github/workflows/vigilancia.yml) revisa el sitio cada 30 minutos. Si algo falla, GitHub avisa por correo. GitHub puede retrasar estas revisiones y las apaga tras 60 días sin cambios en el repositorio.
- **Detalle:** en `/revisar/estado` están los errores, las visitas y la velocidad.
- **Registro completo:** en el panel de Cloudflare, o en vivo con `pnpm wrangler tail`.

## Gastos

- El sitio acepta 300 fotos al día en total, porque guardar fotos es lo único que cobra más allá de lo gratuito en ese plan.
- Con el plan gratuito, Workers y D1 dejan de responder al llegar a su límite diario; no cobran de más.
- En Cloudflare, en **Billing**, crea una alerta de presupuesto. Si pasas al plan de pago, pon también un límite en **Spend limits**. Ambos valen para toda la cuenta.

## Contraseñas y claves

- **Cambiar u olvidar la contraseña del panel:** `pnpm wrangler secret put ADMIN_PASSWORD`. Cierra todas las sesiones abiertas.
- **Si se filtra una clave:** cámbiala primero donde se creó y después revisa qué se hizo con ella. Quitarla del repositorio no basta.
- Las claves van en `.dev.vars`, que Git ignora, o en los secretos de Cloudflare y GitHub.

## Qué no aplica

- **Correo (SPF, DKIM, DMARC), verificación de correo y recuperación por correo:** el sitio no envía correos ni tiene cuentas.
- **Aviso de cookies:** solo hay cookies necesarias. Si se agrega una de medición o publicidad, hará falta.
- **Evaluaciones, inyección de instrucciones, límites de tokens y modelo de reserva:** el sitio no usa inteligencia artificial.
