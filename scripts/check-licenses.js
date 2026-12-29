import { execSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

const open = new Set([
	'0BSD',
	'AGPL-3.0-only',
	'Apache-2.0',
	'BlueOak-1.0.0',
	'BSD-2-Clause',
	'BSD-3-Clause',
	'CC0-1.0',
	'GPL-2.0-or-later',
	'ISC',
	'LGPL-3.0-or-later',
	'MIT',
	'MIT-0',
	'OFL-1.1',
	'MPL-2.0',
	'Python-2.0',
	'Unlicense',
	'Zlib'
]);

/**
 * Con OR basta una licencia abierta; con AND deben serlo todas.
 * @param {string} expression
 */
export function isOpen(expression) {
	const tokens = expression.match(/[()]|[^\s()]+/g) ?? [];
	let i = 0;
	/** @returns {boolean} */
	const term = () => {
		if (tokens[i] !== '(') return open.has(tokens[i++]);
		i++;
		const value = either();
		i++;
		return value;
	};
	const all = () => {
		let value = term();
		while (tokens[i] === 'AND') {
			i++;
			value = term() && value;
		}
		return value;
	};
	const either = () => {
		let value = all();
		while (tokens[i] === 'OR') {
			i++;
			value = all() || value;
		}
		return value;
	};
	return either() && i === tokens.length;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
	/** @type {Record<string, { name: string }[]>} */
	const found = JSON.parse(execSync('pnpm licenses list --json', { encoding: 'utf8' }));
	const rejected = Object.entries(found).filter(([license]) => !isOpen(license));
	for (const [license, packages] of rejected) {
		console.error(`${license}: ${packages.map(({ name }) => name).join(', ')}`);
	}
	if (rejected.length) process.exit(1);
	console.log(`Todas las licencias son abiertas: ${Object.keys(found).join(', ')}`);
}
