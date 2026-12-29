import { randomUUID } from 'node:crypto';
import { MOODS, type MoodDimension } from '../../../moods';
import type { DB } from '../connection';
import type { Category, CategoryGroup, CategoryKind, NewCategory } from '../schema';

interface CategoryRow {
	id: string;
	user_id: string;
	group_id: string;
	name: string;
	emoji: string | null;
	color: string | null;
	description: string | null;
	hidden: number;
	kind: string;
	mood_key: string | null;
	position: number;
	created_at: number;
}

interface GroupRow {
	id: string;
	user_id: string;
	name: string;
	kind: string;
	position: number;
	created_at: number;
}

function toCategory(row: CategoryRow): Category {
	return {
		id: row.id,
		userId: row.user_id,
		groupId: row.group_id,
		name: row.name,
		emoji: row.emoji,
		color: row.color,
		description: row.description,
		hidden: row.hidden === 1,
		kind: row.kind as CategoryKind,
		moodKey: (row.mood_key as MoodDimension | null) ?? null,
		position: row.position,
		createdAt: row.created_at
	};
}

function toGroup(row: GroupRow): CategoryGroup {
	return {
		id: row.id,
		userId: row.user_id,
		name: row.name,
		kind: row.kind,
		position: row.position,
		createdAt: row.created_at
	};
}

export interface CategoriesRepository {
	/** Create the "Moods" group + the six mood categories if they don't exist yet. Idempotent. */
	ensureDefaults(userId: string): void;
	createGroup(
		userId: string,
		input: { name: string; kind?: string; position?: number }
	): CategoryGroup;
	create(userId: string, input: NewCategory): Category;
	listByUser(userId: string): Category[];
	listGroups(userId: string): CategoryGroup[];
	get(id: string): Category | null;
	/** Delete a category; FK cascade removes its rules + assignments. */
	remove(id: string): void;
	/** dimension → its mood category, for the engine to attach assignments. */
	moodCategoryMap(userId: string): Map<MoodDimension, Category>;
}

export function createCategoriesRepository(db: DB): CategoriesRepository {
	const insertGroup = db.prepare(
		`INSERT INTO category_groups (id, user_id, name, kind, position, created_at)
		 VALUES (@id, @userId, @name, @kind, @position, @createdAt)`
	);
	const insertCategory = db.prepare(
		`INSERT INTO categories (id, user_id, group_id, name, emoji, color, description, hidden, kind, mood_key, position, created_at)
		 VALUES (@id, @userId, @groupId, @name, @emoji, @color, @description, 0, @kind, @moodKey, @position, @createdAt)`
	);
	const selectCats = db.prepare(
		'SELECT * FROM categories WHERE user_id = ? ORDER BY position, name'
	);
	const selectGroups = db.prepare(
		'SELECT * FROM category_groups WHERE user_id = ? ORDER BY position, name'
	);
	const selectMoodGroup = db.prepare(
		`SELECT * FROM category_groups WHERE user_id = ? AND kind = 'mood' LIMIT 1`
	);
	const selectCat = db.prepare('SELECT * FROM categories WHERE id = ?');
	const delCat = db.prepare('DELETE FROM categories WHERE id = ?');

	function createGroup(
		userId: string,
		input: { name: string; kind?: string; position?: number }
	): CategoryGroup {
		const group: CategoryGroup = {
			id: randomUUID(),
			userId,
			name: input.name,
			kind: input.kind ?? 'custom',
			position: input.position ?? 0,
			createdAt: Date.now()
		};
		insertGroup.run(group);
		return group;
	}

	function create(userId: string, input: NewCategory): Category {
		const cat: Category = {
			id: randomUUID(),
			userId,
			groupId: input.groupId,
			name: input.name,
			emoji: input.emoji ?? null,
			color: input.color ?? null,
			description: input.description ?? null,
			hidden: false,
			kind: input.kind ?? 'custom',
			moodKey: input.moodKey ?? null,
			position: input.position ?? 0,
			createdAt: Date.now()
		};
		insertCategory.run({ ...cat, hidden: 0 });
		return cat;
	}

	return {
		ensureDefaults(userId) {
			const now = Date.now();
			const run = db.transaction(() => {
				let group = selectMoodGroup.get(userId) as GroupRow | undefined;
				if (!group) {
					const groupId = randomUUID();
					insertGroup.run({
						id: groupId,
						userId,
						name: 'Moods',
						kind: 'mood',
						position: 0,
						createdAt: now
					});
					group = { id: groupId } as GroupRow;
				}
				// Additive: seed only the mood categories that don't exist yet, so adding a new
				// mood to MOODS backfills a shelf for existing libraries on the next load.
				const existing = new Set(
					(selectCats.all(userId) as CategoryRow[])
						.map((c) => c.mood_key)
						.filter((k): k is string => !!k)
				);
				MOODS.forEach((m, i) => {
					if (existing.has(m.key)) return;
					insertCategory.run({
						id: randomUUID(),
						userId,
						groupId: group.id,
						name: m.label,
						emoji: null,
						color: m.color,
						description: null,
						kind: 'mood',
						moodKey: m.key,
						position: i,
						createdAt: now
					});
				});
			});
			run();
		},
		create,
		createGroup,
		listByUser(userId) {
			return (selectCats.all(userId) as CategoryRow[]).map(toCategory);
		},
		listGroups(userId) {
			return (selectGroups.all(userId) as GroupRow[]).map(toGroup);
		},
		get(id) {
			const row = selectCat.get(id) as CategoryRow | undefined;
			return row ? toCategory(row) : null;
		},
		remove(id) {
			delCat.run(id);
		},
		moodCategoryMap(userId) {
			const map = new Map<MoodDimension, Category>();
			for (const row of selectCats.all(userId) as CategoryRow[]) {
				const cat = toCategory(row);
				if (cat.moodKey) map.set(cat.moodKey, cat);
			}
			return map;
		}
	};
}
