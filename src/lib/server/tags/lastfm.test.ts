import { describe, it, expect } from 'vitest';
import { parseLastfmTags } from './lastfm';

describe('parseLastfmTags', () => {
	it('keeps the strongest tags, lowercased, capped', () => {
		const data = {
			toptags: {
				tag: [
					{ name: 'Mellow', count: 100 },
					{ name: 'chill', count: 80 },
					{ name: 'sad', count: 0 }, // dropped (count 0)
					{ name: 'Beautiful', count: 50 }
				]
			}
		};
		const tags = parseLastfmTags(data, 2);
		expect(tags).toEqual(['mellow', 'chill']); // top 2 by count, lowercased
	});

	it('returns [] for an error or empty response', () => {
		expect(parseLastfmTags({ error: 6 })).toEqual([]);
		expect(parseLastfmTags({})).toEqual([]);
		expect(parseLastfmTags({ toptags: {} })).toEqual([]);
	});
});
