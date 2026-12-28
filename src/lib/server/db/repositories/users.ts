import { randomUUID } from 'node:crypto';
import type { DB } from '../connection';
import type { User } from '../schema';

interface UserRow {
	id: string;
	display_name: string | null;
	created_at: number;
}

function toUser(row: UserRow): User {
	return { id: row.id, displayName: row.display_name, createdAt: row.created_at };
}

export interface UsersRepository {
	create(input?: { id?: string; displayName?: string | null }): User;
	get(id: string): User | null;
	list(): User[];
}

export function createUsersRepository(db: DB): UsersRepository {
	const insert = db.prepare('INSERT INTO users (id, display_name, created_at) VALUES (?, ?, ?)');
	const selectOne = db.prepare('SELECT * FROM users WHERE id = ?');
	const selectAll = db.prepare('SELECT * FROM users ORDER BY created_at');

	return {
		create(input = {}) {
			const user: User = {
				id: input.id ?? randomUUID(),
				displayName: input.displayName ?? null,
				createdAt: Date.now()
			};
			insert.run(user.id, user.displayName, user.createdAt);
			return user;
		},
		get(id) {
			const row = selectOne.get(id) as UserRow | undefined;
			return row ? toUser(row) : null;
		},
		list() {
			return (selectAll.all() as UserRow[]).map(toUser);
		}
	};
}
