import { defineEnvVars } from '@sveltejs/kit/env';

export const variables = defineEnvVars({
	DATABASE_URL: {
		description: 'Conexión a PostgreSQL con PostGIS',
		schema: (value) => {
			if (!value) throw new Error('Falta DATABASE_URL. Copia .env.example como .env.');
			return value;
		}
	}
});
