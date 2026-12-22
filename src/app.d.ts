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
			ADMIN_PASSWORD?: string;
		}
	}
}

export {};
