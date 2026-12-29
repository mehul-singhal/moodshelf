import type { MoodDimension } from '../../db/schema';
import type { ProviderTrack } from '../types';

/**
 * A demo song = a provider track plus the "ground truth" a real library would NOT hand us
 * directly (mood, invented lyrics, crowd tags). The demo fabricates these so the whole
 * multi-signal engine and UI can be exercised with zero accounts or network. All lyric
 * text here is original, deliberately synthetic filler — never real copyrighted lyrics.
 */
export interface DemoSong extends ProviderTrack {
	mood: MoodDimension;
	instrumental: boolean;
	tags: string[];
	lyrics: string | null;
	lyricsStatus: 'found' | 'not_found' | 'instrumental';
}

interface MoodProfile {
	genres: string[];
	langs: string[];
	tags: string[];
	titles: string[];
	lyrics: string[];
}

const MOODS: Record<MoodDimension, MoodProfile> = {
	happy: {
		genres: ['Pop', 'Funk', 'Afrobeat'],
		langs: ['english', 'spanish'],
		tags: ['feel-good', 'upbeat', 'sunny', 'dance'],
		titles: ['Golden Hour', 'Confetti Streets', 'Bright Side', 'Lemonade Days', 'Rooftop Morning'],
		lyrics: [
			'Throw the windows open, let the morning in',
			'We are dancing barefoot on the kitchen floor',
			'Every little worry turning into light'
		]
	},
	chill: {
		genres: ['Lo-fi', 'Downtempo', 'Indie'],
		langs: ['english', 'instrumental'],
		tags: ['chill', 'mellow', 'late-night', 'study'],
		titles: ['Slow Tide', 'Paper Moon', 'Cassette Rain', 'Evening Drift', 'Soft Static'],
		lyrics: [
			'Slow the evening down and let the quiet stay',
			'Steam on the window, nowhere left to be',
			'Half a cup of warm and half a thought'
		]
	},
	sad: {
		genres: ['Ballad', 'Indie', 'Acoustic'],
		langs: ['english', 'hindi'],
		tags: ['melancholy', 'heartbreak', 'rainy', 'emotional'],
		titles: ['After the Rain', 'Empty Platform', 'Letters I Kept', 'Grey Minutes', 'Long Way Home'],
		lyrics: [
			'I keep your umbrella by a door you will not use',
			'The platform empties and the train forgets my name',
			'All the grey minutes I spend not calling you'
		]
	},
	romantic: {
		genres: ['R&B', 'Bollywood', 'Soul'],
		langs: ['hindi', 'english', 'punjabi'],
		tags: ['romantic', 'love', 'slow-dance', 'wedding'],
		titles: [
			'Two Teacups',
			'Henna and Rain',
			'Closer Than Breath',
			'First Monsoon',
			'Name in Gold'
		],
		lyrics: [
			'Two teacups and a long slow afternoon',
			'I would learn every language just to say your name',
			'The first monsoon and your hand finds mine'
		]
	},
	energetic: {
		genres: ['EDM', 'Hip-Hop', 'Rock', 'Bhangra'],
		langs: ['english', 'punjabi'],
		tags: ['workout', 'hype', 'gym', 'party'],
		titles: ['Redline', 'Full Throttle', 'Night Sprint', 'Dhol Drop', 'Adrenaline Avenue'],
		lyrics: [
			'Lace them up, we run until the street lights quit',
			'Heart like a drum machine, we do not slow down',
			'Drop the dhol and let the whole block move'
		]
	},
	focus: {
		// Focus is instrumental-leaning: no lyrics, used to exercise the no-lyrics path.
		genres: ['Ambient', 'Classical', 'Piano'],
		langs: ['instrumental'],
		tags: ['focus', 'deep-work', 'calm', 'instrumental'],
		titles: ['Deep Current', 'Reading Room', 'Quiet Engine', 'Morning Fog', 'Steady Hands'],
		lyrics: []
	},
	playful: {
		genres: ['Funk', 'Pop', 'Swing'],
		langs: ['english', 'spanish'],
		tags: ['playful', 'funky', 'quirky', 'fun'],
		titles: [
			'Bubblegum Parade',
			'Silly Little Dance',
			'Tiptoe Trouble',
			'Jellybean Jump',
			'Wiggle Room'
		],
		lyrics: [
			'We play hopscotch with the afternoon and laugh',
			'Snap your fingers, do a silly little spin',
			'Nothing serious today, just groove and grin'
		]
	},
	confident: {
		genres: ['Hip-Hop', 'Pop', 'Trap'],
		langs: ['english', 'punjabi'],
		tags: ['confident', 'swagger', 'empowering', 'anthem'],
		titles: ['Crown Me', 'Walk In Like That', 'No Permission', 'Top Floor', 'Mirror Talk'],
		lyrics: [
			'Walk in like I built the whole room myself',
			'Crown on crooked and I wear it anyway',
			'I do not ask permission to take up the light'
		]
	},
	dreamy: {
		genres: ['Dream Pop', 'Shoegaze', 'Synthwave'],
		langs: ['english', 'instrumental'],
		tags: ['dreamy', 'ethereal', 'atmospheric', 'hazy'],
		titles: ['Weightless Blue', 'Cloudbank', 'Soft Focus Sky', 'Slow Comet', 'Velvet Static'],
		lyrics: [
			'We float a little higher than the streetlights reach',
			'Everything is soft focus and far away',
			'Stars spill slow across a weightless sky'
		]
	},
	nostalgic: {
		genres: ['Oldies', 'Bollywood', 'Classic Rock'],
		langs: ['hindi', 'english'],
		tags: ['nostalgia', 'retro', 'throwback', 'wistful'],
		titles: [
			'Those Summers',
			'Cassette in the Drawer',
			'Back When',
			'Grandmother’s Radio',
			'Faded Photographs'
		],
		lyrics: [
			'We used to know the words to every old song',
			'Back then the evenings felt a little longer',
			'I keep those summers folded in a drawer'
		]
	},
	dark: {
		genres: ['Darkwave', 'Industrial', 'Phonk'],
		langs: ['english', 'instrumental'],
		tags: ['dark', 'moody', 'brooding', 'nocturnal'],
		titles: ['Low Ceiling', 'Shadow Work', 'Cold Spine', 'After Midnight', 'Concrete Bloom'],
		lyrics: [
			'Something follows softly through the cold',
			'The city hums a low and broken note',
			'Shadows learn the shape of what I hide'
		]
	},
	angry: {
		genres: ['Metal', 'Punk', 'Hardcore'],
		langs: ['english'],
		tags: ['angry', 'aggressive', 'cathartic', 'heavy'],
		titles: ['Teeth', 'Burn the Script', 'Not Your Quiet', 'Snap', 'Red Static'],
		lyrics: [
			'I am done being the quiet in your room',
			'Burn the script you wrote for who I am',
			'Every no you buried comes back as a scream'
		]
	}
};

const ARTISTS = [
	'The Paper Lanterns',
	'Neon Harbour',
	'Rhea Kaur',
	'Midnight Tram',
	'Aarav Sethi',
	'Lo-Fi Llama',
	'The Velvet Hours',
	'Sunder and the Monsoon',
	'Echo Mirage',
	'Dawnline',
	'Marigold Avenue',
	'Zoya Blue',
	'The Tuesday Club',
	'Kabir Rourke',
	'Static Orchard',
	'Mira Del Sol',
	'The Brass Kites',
	'Nightjar',
	'Simran Vale',
	'Paper Boats',
	'The Low Country',
	'Anaya Frost',
	'Cassette Society',
	'The Harbourmasters'
];

const ALBUM_WORDS = [
	'Sessions',
	'Afterglow',
	'Volume One',
	'Late Reply',
	'Blue Hour',
	'Field Notes',
	'Monsoon Tapes',
	'City Lights',
	'The Long EP',
	'Northbound'
];

/** Deterministic PRNG so the catalog is identical on every run (stable demo + tests). */
function mulberry32(seed: number): () => number {
	let s = seed;
	return () => {
		s |= 0;
		s = (s + 0x6d2b79f5) | 0;
		let t = Math.imul(s ^ (s >>> 15), 1 | s);
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

const MOOD_KEYS = Object.keys(MOODS) as MoodDimension[];

/** Fixed reference date for the demo catalog's play/add timestamps. Using a constant
 *  (not Date.now()) keeps buildDemoCatalog() a pure function of its seed — identical on
 *  every run, so tests and screenshots are reproducible. */
const DEMO_EPOCH = Date.UTC(2026, 11, 29);

/** Build the full, deterministic demo catalog of ~200 songs. */
export function buildDemoCatalog(count = 200): DemoSong[] {
	const rng = mulberry32(20261229);
	const pick = <T>(arr: T[]): T => arr[Math.floor(rng() * arr.length)];
	const songs: DemoSong[] = [];

	for (let i = 0; i < count; i++) {
		const mood = MOOD_KEYS[i % MOOD_KEYS.length];
		const profile = MOODS[mood];
		const artist = pick(ARTISTS);
		const title = pick(profile.titles);
		let genre = pick(profile.genres);
		const language = pick(profile.langs);
		const instrumental = language === 'instrumental';

		const durationSec = 90 + Math.floor(rng() * 270);
		const year = 1985 + Math.floor(rng() * 40);
		let playCount = Math.floor(rng() * 40);
		let skipCount = Math.floor(rng() * 12);
		const daysAgoPlayed = Math.floor(rng() * 200);
		const lastPlayedAt = playCount > 0 ? DEMO_EPOCH - daysAgoPlayed * 86_400_000 : null;
		const dateAdded = DEMO_EPOCH - Math.floor(rng() * 1000) * 86_400_000;

		let lyrics: string | null;
		let lyricsStatus: DemoSong['lyricsStatus'];
		if (instrumental) {
			lyrics = null;
			lyricsStatus = 'instrumental';
		} else if (rng() < 0.12) {
			// ~12% have no findable lyrics — exercises the fallback/Unsorted path.
			lyrics = null;
			lyricsStatus = 'not_found';
		} else {
			lyrics = profile.lyrics.slice(0, 3).join('\n');
			lyricsStatus = 'found';
		}

		let tags = [...profile.tags.slice(0, 3), genre.toLowerCase()];
		if (language !== 'english' && language !== 'instrumental') tags.push(language);

		// Inject realistic ambiguity so the engine exercises every path, not just
		// confident sorts: a slice has conflicting signals (→ Review) and a smaller
		// slice has no signal at all (→ Unsorted). Deterministic via the seeded rng.
		const ambiguity = rng();
		if (ambiguity < 0.06) {
			// No signal: no tags, an unmapped genre, no lyrics, no listening history.
			tags = [];
			genre = 'World';
			lyrics = null;
			lyricsStatus = 'not_found';
			playCount = 0;
			skipCount = 0;
		} else if (ambiguity < 0.2) {
			// Conflicting: two tags pulling toward opposite moods, and no genre/lyric
			// vote to break the tie → low confidence → lands in Review.
			const other = MOOD_KEYS[(MOOD_KEYS.indexOf(mood) + 3) % MOOD_KEYS.length];
			tags = [profile.tags[0], MOODS[other].tags[0]];
			genre = 'World';
			lyrics = null;
			lyricsStatus = 'not_found';
		}

		songs.push({
			providerTrackId: `demo-${i}`,
			title,
			artist,
			album: `${pick(ALBUM_WORDS)}`,
			genre,
			year,
			durationSec,
			language,
			cloudStatus: 'demo',
			playCount,
			skipCount,
			lastPlayedAt,
			dateAdded,
			mood,
			instrumental,
			tags,
			lyrics,
			lyricsStatus
		});
	}

	return songs;
}
