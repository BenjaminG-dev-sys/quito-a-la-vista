import { expect, test } from 'vitest';
import { isOpen } from './check-licenses.js';

test.each([
	['MIT', true],
	['(MIT OR Propietaria)', true],
	['Apache-2.0 AND GPL-2.0-or-later', true],
	['MIT AND Propietaria', false],
	['Propietaria AND (MIT OR ISC)', false],
	['MIT AND (Propietaria OR ISC)', true],
	['BUSL-1.1', false],
	['Unknown', false]
])('%s → %s', (license, expected) => expect(isOpen(license)).toBe(expected));
