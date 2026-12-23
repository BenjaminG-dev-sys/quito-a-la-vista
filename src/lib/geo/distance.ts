export interface Point {
	lat: number;
	lng: number;
}

export const METERS_PER_DEGREE = 111_320;

/** Quito está sobre la línea ecuatorial: un grado mide casi lo mismo en ambos ejes. */
export const metersBetween = (a: Point, b: Point) =>
	Math.round(Math.hypot(a.lat - b.lat, a.lng - b.lng) * METERS_PER_DEGREE);

export const formatMeters = (meters: number) =>
	meters < 1000 ? `${meters} m` : `${(meters / 1000).toFixed(1).replace('.', ',')} km`;

export interface Fix extends Point {
	/** Margen de error en metros. */
	accuracy: number;
}

export const ON_SITE_METERS = 150;
export const MAX_ACCURACY = 100;

export const isPrecise = (fix: Fix) => fix.accuracy <= MAX_ACCURACY;
export const isOnSite = (fix: Fix, point: Point) =>
	isPrecise(fix) && metersBetween(fix, point) <= ON_SITE_METERS;

/** Pide la ubicación al navegador. Falla si no existe o si la persona no da permiso. */
export const getFix = () =>
	new Promise<Fix>((resolve, reject) => {
		if (!navigator.geolocation) return reject(new Error('Sin geolocalización.'));
		navigator.geolocation.getCurrentPosition(
			({ coords }) =>
				resolve({ lat: coords.latitude, lng: coords.longitude, accuracy: coords.accuracy }),
			reject,
			{ enableHighAccuracy: true, timeout: 12_000 }
		);
	});
