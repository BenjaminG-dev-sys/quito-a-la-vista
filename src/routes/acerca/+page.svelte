<script lang="ts">
	import { page } from '$app/state';
	import Seo from '#lib/components/Seo.svelte';

	const { origin } = page.url;
</script>

<Seo
	title="Cómo funciona"
	description="Cómo se revisan los reportes, cómo se verifica un daño y cómo descargar los datos abiertos."
	data={{
		'@type': 'Dataset',
		name: 'Daños en las calles de Quito',
		description:
			'Baches, socavones, fugas de agua, luminarias y contenedores dañados en Quito, con ubicación, fechas, estado y fuente. Reúne notas de prensa y reportes de personas, revisados antes de publicarse.',
		url: `${origin}/acerca`,
		inLanguage: 'es-EC',
		isAccessibleForFree: true,
		license: 'https://opendatacommons.org/licenses/odbl/1-0/',
		spatialCoverage: 'Quito, Ecuador',
		creator: {
			'@type': 'Person',
			name: 'BenjaminG-dev-sys',
			url: 'https://github.com/BenjaminG-dev-sys'
		},
		distribution: [
			{
				'@type': 'DataDownload',
				encodingFormat: 'text/csv',
				contentUrl: `${origin}/datos/reportes.csv`
			},
			{
				'@type': 'DataDownload',
				encodingFormat: 'application/geo+json',
				contentUrl: `${origin}/datos/reportes.geojson`
			}
		]
	}}
/>

<div class="page prose">
	<h1>Cómo funciona</h1>
	<p>
		Quito a la Vista muestra en un solo mapa los daños que ven las personas. Es un proyecto
		independiente: <strong>no es del Municipio ni le envía los reportes</strong>.
	</p>

	<ol>
		<li>Marcas el lugar y el tipo de daño. Puedes agregar una foto.</li>
		<li>Recibes un enlace privado para ver qué pasa con tu reporte.</li>
		<li>Una persona revisa el reporte. Hasta entonces, nadie más lo ve.</li>
		<li>El daño aparece en el mapa, con los días que lleva abierto.</li>
		<li>Otras personas confirman si sigue ahí o envían una foto del arreglo.</li>
	</ol>
	<p>
		Si nadie confirma un daño en 60 días, pasa a «Sin confirmar». Más reportes en un barrio no
		significan que tenga más daños: puede que allí más personas usen el mapa.
	</p>

	<h2 id="verificacion">Cómo se verifica un daño</h2>
	<ul>
		<li>
			<strong>Confirmado por vecinos:</strong> dos o más personas dijeron que sigue ahí. Contamos una
			respuesta nueva por conexión al día.
		</li>
		<li><strong>Informado por la prensa:</strong> tiene el enlace a una nota.</li>
		<li><strong>Revisado:</strong> una persona lo aprobó, pero nadie más lo ha confirmado.</li>
	</ul>
	<p>
		Al reportar o confirmar puedes marcar «Estoy en el lugar ahora». Tu dispositivo compara tu
		ubicación con el punto, y cuenta si estás a menos de 150 metros. Es una pista, no una prueba: la
		ubicación de un celular se puede falsificar.
	</p>

	<h2 id="fuentes">De dónde salen los reportes</h2>
	<p>
		El mapa empezó con daños informados por la prensa. Cada uno nombra el medio y enlaza la nota. Su
		ubicación puede ser aproximada y el daño pudo cambiar desde entonces. Los demás los envían las
		personas desde este sitio.
	</p>

	<h2 id="canales">Canales oficiales</h2>
	<p>Para pedir un arreglo, usa el canal de la entidad responsable:</p>
	<ul>
		<li>
			<a
				href="https://www.gob.ec/gaddmq/tramites/reparacion-redes-publicas-agua-potable-alcantarillado-distrito-metropolitano-quito-empresa-publica-metropolitana-agua-potable-saneamiento-epmaps"
			>
				Fugas de agua (EPMAPS)
			</a>
		</li>
		<li>
			<a
				href="https://www.gob.ec/gaddmq/tramites/solicitud-mantenimiento-epmmop-infraestructura-vial-espacios-publicos-senalizacion-vertical-horizontal"
			>
				Vías y parques (EPMMOP)
			</a>
		</li>
	</ul>
	<p>Si hay peligro inmediato, llama al 911.</p>

	<h2 id="normas">Qué no publicamos</h2>
	<ul>
		<li>Caras, placas, nombres, teléfonos o el interior de casas.</li>
		<li>Acusaciones contra personas, insultos o publicidad.</li>
		<li>Lugares fuera de Quito o daños que no se pueden identificar.</li>
	</ul>

	<h2 id="privacidad">Privacidad</h2>
	<p>
		No pedimos tu nombre, correo ni teléfono. Las fotos pierden sus datos ocultos y se publican con
		caras y placas cubiertas. Mira <a href="/privacidad">qué guardamos</a> y
		<a href="/privacidad#borrar">cómo borrar tu reporte</a>.
	</p>

	<h2 id="datos">Datos abiertos</h2>
	<p>
		Puedes usar y compartir los reportes publicados con la licencia
		<a href="https://opendatacommons.org/licenses/odbl/1-0/">ODbL</a>, citando a Quito a la Vista.
	</p>
	<div class="row">
		<a class="btn" href="/datos/reportes.csv" download>Descargar CSV</a>
		<a class="btn" href="/datos/reportes.geojson" download>Descargar GeoJSON</a>
	</div>
	<p>
		El mapa usa datos de <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>,
		servidos por <a href="https://openfreemap.org">OpenFreeMap</a>.
	</p>
</div>
