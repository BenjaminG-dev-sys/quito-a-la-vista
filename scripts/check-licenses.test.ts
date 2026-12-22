import { expect, test } from 'vitest';
import { isOpen } from './check-licenses.js';

test.each([
	['MIT', true],
	['(MIT OR Propietaria)', true],
	['Apache-2.0 AND GPL-2.0-or-later', true],
	['MIT AND Propietaria', false],
	['BUSL-1.1', false],
	['Unknown', false]
])('%s → %s', (license, expected) => expect(isOpen(license)).toBe(expected));
