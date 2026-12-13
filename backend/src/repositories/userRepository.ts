import Database from 'better-sqlite3';
import { PublicUser, UserRecord, UserRole } from '../types/models';

/**
 * Data access layer for user accounts.
 */
export class UserRepository {
  constructor(private readonly db: Database.Database) {}

  findByEmail(email: string): UserRecord | undefined {
    return this.db
      .prepare('SELECT * FROM users WHERE email = ?')
      .get(email) as UserRecord | undefined;
  }

  findById(id: number): UserRecord | undefined {
    return this.db
      .prepare('SELECT * FROM users WHERE id = ?')
      .get(id) as UserRecord | undefined;
  }

  create(name: string, email: string, passwordHash: string, role: UserRole = 'user'): PublicUser {
    const result = this.db
      .prepare(
        'INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, ?)'
      )
      .run(name, email, passwordHash, role);

    return {
      id: Number(result.lastInsertRowid),
      name,
      email,
      role,
    };
  }
}
