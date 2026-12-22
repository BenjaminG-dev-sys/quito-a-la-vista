import postgres from 'postgres';
import { DATABASE_URL } from '$app/env/private';

export const sql = postgres(DATABASE_URL, { max: 10, connect_timeout: 5 });
