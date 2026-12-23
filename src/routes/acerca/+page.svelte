<svelte:head>
	<title>Cómo funciona | Quito a la Vista</title>
	<meta
		name="description"
		content="Cómo se revisan los reportes, qué datos guardamos y cómo descargar los datos abiertos."
	/>
</svelte:head>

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
		<li><strong>Confirmado por vecinos:</strong> dos o más personas dijeron que sigue ahí.</li>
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
	<ul>
		<li>No pedimos tu nombre, correo ni teléfono, y no usamos analítica ni publicidad.</li>
		<li>
			Borramos los datos ocultos de cada foto, también las del arreglo. Al revisar, publicamos una
			copia con caras y placas cubiertas y eliminamos la original.
		</li>
		<li>
			Si marcas que estás en el lugar, tu ubicación no se envía: guardamos solo que la comprobación
			salió bien. «Cerca de mí» también ordena la lista en tu dispositivo.
		</li>
		<li>
			El enlace para seguir tu reporte es privado. No guardamos el enlace, solo un código que
			permite reconocerlo, así que no lo podemos recuperar.
		</li>
		<li>
			Para frenar abusos, guardamos por un máximo de un día un código que se calcula con tu
			dirección IP. No guardamos la dirección.
		</li>
		<li>
			Si confirmas un daño, una cookie evita contar dos veces tu respuesta. Dura 180 días y no sirve
			para saber quién eres.
		</li>
		<li>
			El sitio funciona en Cloudflare y el fondo del mapa viene de OpenFreeMap. Ambos reciben tu
			dirección IP para poder responderte.
		</li>
	</ul>
	<p>
		Para pedir que retiremos un reporte, abre un
		<a href="https://github.com/BenjaminG-dev-sys/quito-a-la-vista/issues">aviso en GitHub</a> con su
		enlace. No incluyas datos personales, porque los avisos son públicos.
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
