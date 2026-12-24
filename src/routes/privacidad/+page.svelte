<script lang="ts">
	import Seo from '#lib/components/Seo.svelte';
</script>

<Seo
	title="Privacidad"
	description="Qué guarda Quito a la Vista, por cuánto tiempo y cómo borrar tu reporte."
/>

<div class="page prose">
	<h1>Privacidad</h1>
	<p>
		Vigente desde el 24 de diciembre de 2026. No pedimos tu nombre, correo ni teléfono. No hay
		cuentas, publicidad ni rastreo entre sitios.
	</p>

	<h2>Lo que envías</h2>
	<ul>
		<li>
			<strong>Reporte:</strong> tipo de daño, punto en el mapa, referencia, descripción y foto. Es privado
			hasta que una persona lo aprueba. Si lo rechazamos, borramos su texto y su foto.
		</li>
		<li>
			<strong>Fotos:</strong> borramos sus datos ocultos, también en las del arreglo. Al revisar, publicamos
			una copia con caras y placas cubiertas y eliminamos la original.
		</li>
		<li>
			<strong>Ubicación:</strong> si marcas que estás en el lugar, tu ubicación no se envía. Guardamos
			solo que la comprobación salió bien. «Cerca de mí» también ordena la lista en tu dispositivo.
		</li>
		<li>
			<strong>Enlace de seguimiento:</strong> no lo guardamos, solo un código que permite reconocerlo.
			Por eso no lo podemos recuperar.
		</li>
	</ul>

	<h2 id="borrar">Borra tu reporte</h2>
	<p>
		Abre tu enlace de seguimiento y elige «Borrar mi reporte». Se borran el reporte, sus fotos y las
		respuestas de otras personas. Las copias de seguridad privadas pueden conservarlos un tiempo
		más.
	</p>
	<p>
		Si perdiste el enlace o quieres que retiremos otro reporte, abre un
		<a href="https://github.com/BenjaminG-dev-sys/quito-a-la-vista/issues">aviso en GitHub</a> con la
		dirección del reporte. No incluyas datos personales, porque los avisos son públicos.
	</p>

	<h2 id="medicion">Qué medimos</h2>
	<p>
		Contamos cuántas veces se abre cada página, qué tan rápido carga y qué errores ocurren.
		Guardamos solo totales por día, durante 400 días, y los errores durante 30. No guardamos quién
		eres, tu dispositivo ni la dirección completa que abriste, y no usamos cookies para esto.
	</p>
	<p>Si tu navegador pide no ser rastreado, no contamos tu visita.</p>

	<h2 id="cookies">Cookies</h2>
	<p>
		No mostramos un aviso de cookies porque solo usamos las necesarias para funciones que tú pides:
	</p>
	<ul>
		<li>
			Si confirmas un daño, una cookie evita contar dos veces tu respuesta. Dura 180 días y no sirve
			para saber quién eres.
		</li>
		<li>El panel de revisión usa una cookie de sesión de 12 horas. Solo la recibe quien revisa.</li>
	</ul>

	<h2>Dirección IP</h2>
	<p>
		Para frenar abusos, guardamos por un máximo de un día un código que se calcula con tu dirección
		IP. No guardamos la dirección.
	</p>
	<p>
		El sitio funciona en Cloudflare y el fondo del mapa viene de OpenFreeMap. Ambos reciben tu
		dirección IP para poder responderte.
	</p>
</div>
