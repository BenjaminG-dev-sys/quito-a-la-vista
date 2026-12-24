/// <reference types="@cloudflare/workers-types" />

declare global {
	namespace App {
		interface Locals {
			isReviewer: boolean;
		}
	}
	namespace Cloudflare {
		interface Env {
			DB: D1Database;
			PHOTOS: R2Bucket;
			LIMIT: RateLimit;
			ADMIN_PASSWORD?: string;
			/** Solo en el sitio de pruebas: lo oculta de los buscadores. */
			IS_STAGING?: string;
		}
	}
}

export {};
