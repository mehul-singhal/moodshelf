import { randomUUID } from 'node:crypto';
import type { DB } from '../connection';
import type { NewRule, Rule, RuleField, RuleOperator } from '../schema';

interface RuleRow {
	id: string;
	user_id: string;
	category_id: string;
	field: string;
	operator: string;
	value: string;
	priority: number;
	created_at: number;
}

function toRule(row: RuleRow): Rule {
	return {
		id: row.id,
		userId: row.user_id,
		categoryId: row.category_id,
		field: row.field as RuleField,
		operator: row.operator as RuleOperator,
		value: row.value,
		priority: row.priority,
		createdAt: row.created_at
	};
}

export interface RulesRepository {
	create(userId: string, input: NewRule): Rule;
	listByUser(userId: string): Rule[];
	listByCategory(categoryId: string): Rule[];
	remove(id: string): void;
}

export function createRulesRepository(db: DB): RulesRepository {
	const insert = db.prepare(
		`INSERT INTO rules (id, user_id, category_id, field, operator, value, priority, created_at)
		 VALUES (@id, @userId, @categoryId, @field, @operator, @value, @priority, @createdAt)`
	);
	const selectByUser = db.prepare('SELECT * FROM rules WHERE user_id = ? ORDER BY priority DESC');
	const selectByCategory = db.prepare('SELECT * FROM rules WHERE category_id = ?');
	const del = db.prepare('DELETE FROM rules WHERE id = ?');

	return {
		create(userId, input) {
			const rule: Rule = {
				id: randomUUID(),
				userId,
				categoryId: input.categoryId,
				field: input.field,
				operator: input.operator,
				value: input.value,
				priority: input.priority ?? 0,
				createdAt: Date.now()
			};
			insert.run(rule);
			return rule;
		},
		listByUser(userId) {
			return (selectByUser.all(userId) as RuleRow[]).map(toRule);
		},
		listByCategory(categoryId) {
			return (selectByCategory.all(categoryId) as RuleRow[]).map(toRule);
		},
		remove(id) {
			del.run(id);
		}
	};
}
