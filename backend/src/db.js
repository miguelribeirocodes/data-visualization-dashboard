import Database from 'better-sqlite3';
import bcrypt from 'bcryptjs';
import fs from 'node:fs';
import path from 'node:path';

const dbFile = process.env.DB_FILE || './dashboard.sqlite';

// Tenta abrir o DB e validar. Se não for SQLite, renomeia e recria.
function openDatabaseWithSelfHeal(filePath) {
  // Garante que a pasta existe
  const dir = path.dirname(path.resolve(filePath));
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });

  let db = new Database(filePath);
  try {
    // Uma PRAGMA simples para validar que é mesmo SQLite
    db.prepare('PRAGMA schema_version').get();
    return db; // OK
  } catch (e) {
    if (String(e.message || e).toLowerCase().includes('not a database')) {
      try {
        // renomeia o arquivo ruim e cria outro do zero
        const bad = filePath.replace(/\.sqlite$/i, `-bad-${timestamp()}.sqlite`);
        try { fs.renameSync(filePath, bad); } catch (_) {}
        db.close();
        db = new Database(filePath); // novo em folha
        return db;
      } catch (e2) {
        throw e2;
      }
    }
    // Outro erro: propaga
    throw e;
  }
}

function timestamp() {
  const d = new Date(); const p=n=>String(n).padStart(2,'0');
  return `${d.getFullYear()}-${p(d.getMonth()+1)}-${p(d.getDate())}_${p(d.getHours())}-${p(d.getMinutes())}-${p(d.getSeconds())}`;
}

export const db = openDatabaseWithSelfHeal(dbFile);

export function migrate() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT UNIQUE NOT NULL,
      email TEXT,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'user',
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL,
      reset_token TEXT,
      reset_expires INTEGER
    );
  `);
}

export async function seedAdmin() {
  const row = db.prepare('SELECT COUNT(*) as c FROM users').get();
  if (row.c === 0) {
    const username = 'admin';
    const password = process.env.ADMIN_DEFAULT_PASSWORD || 'admin123';
    const hash = await bcrypt.hash(password, 10);
    const ts = Date.now();
    db.prepare(`
      INSERT INTO users (username,email,password_hash,role,created_at,updated_at)
      VALUES (@username,@email,@hash,@role,@ts,@ts)
    `).run({ username, email: null, hash, role: 'admin', ts });
    console.log('[AccessDashboard] Admin user created. Change the default password after first login.');
  }
}

export const Users = {
  findByUsername(username){ return db.prepare('SELECT * FROM users WHERE lower(username)=lower(?)').get(username); },
  findByEmail(email){ return db.prepare('SELECT * FROM users WHERE lower(email)=lower(?)').get(email); },
  findById(id){ return db.prepare('SELECT * FROM users WHERE id=?').get(id); },
  findByResetToken(token){
    const now = Date.now();
    return db.prepare('SELECT * FROM users WHERE reset_token=? AND reset_expires > ?').get(token, now);
  },
  listAll(){ return db.prepare('SELECT id,username,email,role,created_at,updated_at FROM users ORDER BY username').all(); },
  create({ username, email, hash, role }){
    const ts = Date.now();
    return db.prepare(`
      INSERT INTO users (username,email,password_hash,role,created_at,updated_at)
      VALUES (@username,@email,@hash,@role,@ts,@ts)
    `).run({ username, email, hash, role, ts });
  },
  update({ id, username, email, hash, role }){
    const ts = Date.now();
    const sets = [];
    const params = { id, ts };
    if (username !== undefined){ sets.push('username=@username'); params.username = username; }
    if (email !== undefined){    sets.push('email=@email');       params.email = email; }
    if (hash !== undefined){     sets.push('password_hash=@hash');params.hash = hash; }
    if (role !== undefined){     sets.push('role=@role');         params.role = role; }
    const sql = `UPDATE users SET ${sets.join(',')}, updated_at=@ts WHERE id=@id`;
    return db.prepare(sql).run(params);
  },
  remove(id){ return db.prepare('DELETE FROM users WHERE id=?').run(id); },

  async setResetToken(id, token, expiresAt){
    return db.prepare('UPDATE users SET reset_token=?, reset_expires=?, updated_at=? WHERE id=?')
      .run(token, expiresAt, Date.now(), id);
  },
  clearReset(id){
    return db.prepare('UPDATE users SET reset_token=NULL, reset_expires=NULL, updated_at=? WHERE id=?')
      .run(Date.now(), id);
  }
};

// Cópia consistente do DB
export async function backupTo(dstPath) {
  await db.backup(dstPath);
}
