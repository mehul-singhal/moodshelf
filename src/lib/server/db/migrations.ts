/**
 * Ordered database migrations. Each is applied once, in order, inside a transaction.
 * SQL is kept inline (rather than loose .sql files) so it bundles reliably through
 * Vite/SvelteKit and vitest with zero path or loader configuration.
 *
 * Design notes:
 * - Every user-owned table carries `user_id` from day one (hosting-ready).
 * - `lyrics` is the one deliberate exception: it is a shared cache of external
 *   reference data keyed by a normalized track identity, identical across users,
 *   so it is global rather than user-scoped.
 * - Timestamps are INTEGER Unix-epoch milliseconds. Booleans are INTEGER 0/1.
 *   JSON-shaped columns are TEXT holding JSON, parsed in the repository layer.
 */
export interface Migration {
	id: string;
	sql: string;
}

export const migrations: Migration[] = [
	{
		id: '0001_init',
		sql: `
CREATE TABLE users (
  id TEXT PRIMARY KEY,
  display_name TEXT,
  created_at INTEGER NOT NULL
);

CREATE TABLE connections (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  provider_type TEXT NOT NULL,
  display_name TEXT NOT NULL,
  auth_ref TEXT,
  capabilities_json TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'connected',
  last_sync_at INTEGER,
  created_at INTEGER NOT NULL
);
CREATE INDEX idx_connections_user ON connections(user_id);

CREATE TABLE tracks (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  connection_id TEXT NOT NULL REFERENCES connections(id) ON DELETE CASCADE,
  provider_track_id TEXT NOT NULL,
  title TEXT NOT NULL,
  artist TEXT NOT NULL,
  album TEXT,
  genre TEXT,
  year INTEGER,
  duration_sec INTEGER,
  language TEXT,
  cloud_status TEXT,
  identity_hash TEXT NOT NULL,
  play_count INTEGER NOT NULL DEFAULT 0,
  skip_count INTEGER NOT NULL DEFAULT 0,
  last_played_at INTEGER,
  date_added INTEGER,
  first_seen_at INTEGER NOT NULL,
  created_at INTEGER NOT NULL,
  UNIQUE(connection_id, provider_track_id)
);
CREATE INDEX idx_tracks_user ON tracks(user_id);
CREATE INDEX idx_tracks_identity ON tracks(identity_hash);

-- Shared external-data cache (NOT user-scoped by design; keyed by track identity).
CREATE TABLE lyrics (
  identity_hash TEXT PRIMARY KEY,
  source TEXT NOT NULL,
  plain_text TEXT,
  has_synced INTEGER NOT NULL DEFAULT 0,
  instrumental INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL,
  fetched_at INTEGER NOT NULL
);

CREATE TABLE signals (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  track_id TEXT NOT NULL REFERENCES tracks(id) ON DELETE CASCADE,
  kind TEXT NOT NULL,
  payload_json TEXT NOT NULL,
  fetched_at INTEGER NOT NULL,
  UNIQUE(track_id, kind)
);
CREATE INDEX idx_signals_user ON signals(user_id);

CREATE TABLE mood_scores (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  track_id TEXT NOT NULL REFERENCES tracks(id) ON DELETE CASCADE,
  dimension TEXT NOT NULL,
  score REAL NOT NULL,
  confidence REAL NOT NULL,
  rationale TEXT,
  contributing_signals_json TEXT,
  model TEXT,
  created_at INTEGER NOT NULL,
  UNIQUE(track_id, dimension)
);
CREATE INDEX idx_mood_user ON mood_scores(user_id);

CREATE TABLE category_groups (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  kind TEXT NOT NULL DEFAULT 'custom',
  position INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
);
CREATE INDEX idx_catgroups_user ON category_groups(user_id);

CREATE TABLE categories (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  group_id TEXT NOT NULL REFERENCES category_groups(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  emoji TEXT,
  color TEXT,
  description TEXT,
  hidden INTEGER NOT NULL DEFAULT 0,
  kind TEXT NOT NULL DEFAULT 'custom',
  position INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
);
CREATE INDEX idx_categories_user ON categories(user_id);

CREATE TABLE rules (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  category_id TEXT NOT NULL REFERENCES categories(id) ON DELETE CASCADE,
  field TEXT NOT NULL,
  operator TEXT NOT NULL,
  value TEXT NOT NULL,
  priority INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
);
CREATE INDEX idx_rules_user ON rules(user_id);

CREATE TABLE assignments (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  track_id TEXT NOT NULL REFERENCES tracks(id) ON DELETE CASCADE,
  category_id TEXT NOT NULL REFERENCES categories(id) ON DELETE CASCADE,
  source TEXT NOT NULL,
  confidence REAL,
  reason TEXT,
  status TEXT NOT NULL DEFAULT 'suggested',
  created_at INTEGER NOT NULL,
  UNIQUE(track_id, category_id)
);
CREATE INDEX idx_assignments_user ON assignments(user_id);
CREATE INDEX idx_assignments_track ON assignments(track_id);

CREATE TABLE playlists (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  category_expr_json TEXT,
  connection_id TEXT REFERENCES connections(id) ON DELETE SET NULL,
  provider_playlist_id TEXT,
  created_by_app INTEGER NOT NULL DEFAULT 1,
  linked_existing INTEGER NOT NULL DEFAULT 0,
  min_size INTEGER NOT NULL DEFAULT 1,
  status TEXT NOT NULL DEFAULT 'draft',
  created_at INTEGER NOT NULL
);
CREATE INDEX idx_playlists_user ON playlists(user_id);

CREATE TABLE playlist_tracks (
  id TEXT PRIMARY KEY,
  playlist_id TEXT NOT NULL REFERENCES playlists(id) ON DELETE CASCADE,
  track_id TEXT NOT NULL REFERENCES tracks(id) ON DELETE CASCADE,
  position INTEGER NOT NULL DEFAULT 0,
  written INTEGER NOT NULL DEFAULT 0,
  UNIQUE(playlist_id, track_id)
);

CREATE TABLE sync_runs (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  connection_id TEXT NOT NULL REFERENCES connections(id) ON DELETE CASCADE,
  cursor TEXT,
  status TEXT NOT NULL,
  stats_json TEXT,
  started_at INTEGER NOT NULL,
  finished_at INTEGER
);
CREATE INDEX idx_syncruns_user ON sync_runs(user_id);

CREATE TABLE write_ops (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  run_id TEXT,
  connection_id TEXT REFERENCES connections(id) ON DELETE SET NULL,
  op_type TEXT NOT NULL,
  target TEXT,
  payload_hash TEXT,
  status TEXT NOT NULL,
  error TEXT,
  created_at INTEGER NOT NULL
);
CREATE INDEX idx_writeops_user ON write_ops(user_id);

CREATE TABLE settings (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  key TEXT NOT NULL,
  value TEXT NOT NULL,
  PRIMARY KEY (user_id, key)
);
`
	},
	{
		id: '0002_category_mood_key',
		// The six default categories map 1:1 to mood dimensions; mood_key makes that link
		// explicit (null for user-made custom categories) so the engine can find "the Chill
		// category" without matching on a display name the user might rename.
		sql: `
ALTER TABLE categories ADD COLUMN mood_key TEXT;
CREATE INDEX idx_categories_mood ON categories(user_id, mood_key);
`
	},
	{
		id: '0003_analyze_runs',
		// Durable progress for a full re-analysis. The job writes here as it runs, so any
		// browser tab (or a reload, or a server-side run) can show live progress by reading
		// the latest row — progress is no longer trapped inside one HTTP request.
		sql: `
CREATE TABLE analyze_runs (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  status TEXT NOT NULL,
  done INTEGER NOT NULL DEFAULT 0,
  total INTEGER NOT NULL DEFAULT 0,
  model TEXT,
  error TEXT,
  started_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  finished_at INTEGER
);
CREATE INDEX idx_analyzeruns_user ON analyze_runs(user_id, started_at);
`
	},
	{
		id: '0004_track_metrics',
		// Per-track valence (positivity) and energy, estimated by the AI alongside mood
		// scores. Kept separate from the mood vector (taxonomy's "metadata separation" rule)
		// so custom categories can slice on these two axes, e.g. "high energy + low valence".
		sql: `
CREATE TABLE track_metrics (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  track_id TEXT NOT NULL REFERENCES tracks(id) ON DELETE CASCADE,
  valence REAL,
  energy REAL,
  updated_at INTEGER NOT NULL,
  PRIMARY KEY (user_id, track_id)
);
`
	}
];
