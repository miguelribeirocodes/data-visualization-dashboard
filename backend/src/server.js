import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import nodemailer from 'nodemailer';
import { db, migrate, seedAdmin, Users, backupTo } from './db.js';
import { Pool } from 'pg';

const app = express();
const PORT = process.env.PORT || 3000;
const JWT_SECRET = process.env.JWT_SECRET || 'dev-secret-change-me';
const STATIC_DIR = process.env.STATIC_DIR || '';
const BACKUP_DIR = process.env.BACKUP_DIR || '';
const BASE_URL = process.env.BASE_URL || `http://localhost:${PORT}`;

// ===== SMTP (Outlook / Microsoft 365) =====
// If using Microsoft 365/Outlook, typically:
//   host: smtp.office365.com
//   port: 587
//   secure: false (STARTTLS)
//   auth: user = full email / pass = password or App Password
const hasSMTP = Boolean(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS);
let transporter = null;

if (hasSMTP) {
  transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT || 587),
    secure: String(process.env.SMTP_SECURE || 'false') === 'true', // para Office 365: false
    auth: {
      user: process.env.SMTP_USER,
      pass: decryptIfNeeded({ plain: process.env.SMTP_PASS, enc: process.env.SMTP_PASS_ENC })
    },
    requireTLS: true,                // força STARTTLS (bom para Office 365)
    tls: { minVersion: 'TLSv1.2' }   // O365 exige TLS moderno
  });

  try {
    await transporter.verify();
    console.log('[AccessDashboard] SMTP conectado com sucesso.');
  } catch (e) {
    console.warn('[AccessDashboard] Warning: Could not verify SMTP connection. Continuing anyway.');
  }
}



app.use(cors());
app.use(express.json());

// Migração e seed
migrate();
await seedAdmin();

// ===== PostgreSQL (External Database) =====
function buildPgPool() {
  const pgPass = decryptIfNeeded({ plain: process.env.PG_PASSWORD, enc: process.env.PG_PASSWORD_ENC });
  return new Pool({
    host: process.env.PG_HOST || '127.0.0.1',
    port: Number(process.env.PG_PORT || 5432),
    database: process.env.PG_DATABASE || 'postgres',
    user: process.env.PG_USER || 'postgres',
    password: pgPass
  });
}
const pgPool = buildPgPool();

// ===== Util: AES-256-GCM decrypt =====
function decryptIfNeeded({ plain, enc }) {
  if (enc) {
    const keyB64 = process.env.SMTP_KEY; // keep OUTSIDE of .env
    if (!keyB64) throw new Error('SMTP_KEY missing in environment to decrypt *_ENC');
    const key = Buffer.from(keyB64, 'base64'); // 32 bytes
    const [ivB64, ctB64, tagB64] = enc.split(':');
    const iv = Buffer.from(ivB64, 'base64');
    const ct = Buffer.from(ctB64, 'base64');
    const tag = Buffer.from(tagB64, 'base64');

    const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
    decipher.setAuthTag(tag);
    const dec = Buffer.concat([decipher.update(ct), decipher.final()]);
    return dec.toString('utf8');
  }
  return plain || '';
}

// ===== Helpers =====
function makeToken(user){
  return jwt.sign({ sub: user.id, username: user.username, role: user.role }, JWT_SECRET, { expiresIn: '24h' });
}
function authRequired(req,res,next){
  const h = req.headers.authorization || '';
  const token = h.startsWith('Bearer ') ? h.slice(7) : null;
  if(!token) return res.status(401).json({ error: 'Token missing' });
  try { req.user = jwt.verify(token, JWT_SECRET); next(); }
  catch { return res.status(401).json({ error: 'Token invalid/expired' }); }
}
function adminRequired(req,res,next){
  if (req.user?.role !== 'admin') return res.status(403).json({ error: 'Admin role required' });
  next();
}

// ===== BACKUP automático =====
let backupTimer = null;

async function ensureBackupDir() {
  if (!BACKUP_DIR) return false;
  try { await fs.mkdir(BACKUP_DIR, { recursive: true }); return true; }
  catch { return false; }
}
function tsStamp() {
  const d = new Date(); const p=n=>String(n).padStart(2,'0');
  return `${d.getFullYear()}-${p(d.getMonth()+1)}-${p(d.getDate())}_${p(d.getHours())}-${p(d.getMinutes())}-${p(d.getSeconds())}`;
}
async function pruneOldBackups(keep = 10) {
  try {
    const files = await fs.readdir(BACKUP_DIR);
    const candidates = files
      .filter(f => /^dashboard-\d{4}-\d{2}-\d{2}_\d{2}-\d{2}-\d{2}\.sqlite$/i.test(f))
      .map(f => ({ f, full: path.join(BACKUP_DIR, f) }));
    const stats = await Promise.all(candidates.map(async c => ({ ...c, stat: await fs.stat(c.full) })));
    stats.sort((a,b)=> b.stat.mtimeMs - a.stat.mtimeMs);
    const toDelete = stats.slice(keep);
    await Promise.all(toDelete.map(c => fs.unlink(c.full)));
  } catch (e) {
    console.warn('[AccessDashboard] prune backups:', e.message);
  }
}
function scheduleBackup(reason = 'change') {
  if (!BACKUP_DIR) return;
  if (backupTimer) clearTimeout(backupTimer);
  backupTimer = setTimeout(async () => {
    try {
      const ok = await ensureBackupDir(); if (!ok) return;
      const mainDst = path.join(BACKUP_DIR, 'dashboard.sqlite');
      await backupTo(mainDst);
      const histDst = path.join(BACKUP_DIR, `dashboard-${tsStamp()}.sqlite`);
      await backupTo(histDst);
      await pruneOldBackups(10);
      console.log(`[AccessDashboard] Backup completed (${reason}) → ${BACKUP_DIR}`);
    } catch (e) { console.error('[AccessDashboard] Backup failed:', e.message); }
  }, 1500);
}

// ===== Auth =====
app.post('/api/auth/login', async (req,res)=>{
  const { username, password } = req.body || {};
  if(!username || !password) return res.status(400).json({ error: 'Missing credentials' });
  const u = Users.findByUsername(username);
  if(!u) return res.status(401).json({ error: 'Invalid username or password' });
  const ok = await bcrypt.compare(password, u.password_hash);
  if(!ok) return res.status(401).json({ error: 'Invalid username or password' });
  res.json({ token: makeToken(u), user: { id:u.id, username:u.username, email:u.email, role:u.role } });
});

app.get('/api/auth/me', authRequired, (req,res)=>{
  const u = Users.findById(req.user.sub);
  res.json({ user: { id:u.id, username:u.username, email:u.email, role:u.role } });
});

// ===== Forgot Password =====
app.post('/api/auth/forgot', async (req, res) => {
  const { username, email } = req.body || {};
  let u = null;
  if (username) u = Users.findByUsername(username);
  if (!u && email) u = Users.findByEmail(email);

  const okResp = { ok: true, message: 'If the user exists, we will send an email with instructions.' };

  if (!u || !u.email) {
    console.log('[AccessDashboard] Password reset requested for non-existent user or user without email.');
    return res.json(okResp);
  }

  const token = crypto.randomBytes(32).toString('hex');
  const expires = Date.now() + (30 * 60 * 1000); // 30 min
  await Users.setResetToken(u.id, token, expires);

  const resetLink = `${BASE_URL}/reset.html?token=${encodeURIComponent(token)}`;
  const subject = 'Password Reset — Access Dashboard';
  const text = `Hello ${u.username},\n\nAccess the following link (30 min) to reset your password:\n${resetLink}\n\nIf this was not you, ignore this email.`;
  const html = `
    <p>Hello <b>${u.username}</b>,</p>
    <p>Access the link below (valid for 30 minutes) to reset your password:</p>
    <p><a href="${resetLink}">${resetLink}</a></p>
    <p>If this was not you, ignore this email.</p>
  `;

  if (hasSMTP && transporter) {
    try {
      await transporter.sendMail({
        from: process.env.SMTP_FROM || process.env.SMTP_USER, // must be an allowed sender in SMTP
        to: u.email,
        subject, text, html
      });
      console.log(`[AccessDashboard] Password reset email sent to ${u.email}`);
    } catch (e) {
      console.warn('[AccessDashboard] Failed to send email; printing link:', e.message);
      console.log('RESET LINK:', resetLink);
    }
  } else {
    console.log('[AccessDashboard] SMTP not configured — password reset link:', resetLink);
  }

  res.json(okResp);
});

// ===== Reset Password =====
app.post('/api/auth/reset', async (req, res) => {
  const { token, password } = req.body || {};
  if (!token || !password) return res.status(400).json({ error: 'Token and new password are required' });
  const u = Users.findByResetToken(token);
  if (!u) return res.status(400).json({ error: 'Token invalid or expired' });

  const hash = await bcrypt.hash(password, 10);
  Users.update({ id: u.id, hash });
  Users.clearReset(u.id);

  res.json({ ok: true });
  scheduleBackup('password reset');
});

// ===== Users (admin) =====
app.get('/api/users', authRequired, adminRequired, (req,res)=> {
  res.json({ users: Users.listAll() });
});
// ===== External Database: List Tables =====
app.get('/api/zk/tables', authRequired, async (req,res)=>{
  try {
    const sql = `
      SELECT schemaname || '.' || tablename AS table_name
      FROM pg_catalog.pg_tables
      WHERE schemaname NOT IN ('pg_catalog','information_schema')
      ORDER BY 1
      LIMIT 500;
    `;
    const { rows } = await pgPool.query(sql);
    res.json({ tables: rows.map(r => r.table_name) });
  } catch (e) {
    console.error('PG tables error:', e.message);
    res.status(500).json({ error: 'Failed to list PostgreSQL tables.' });
  }
});

// ===== External Database: Query Table =====
app.get('/api/zk/list', authRequired, async (req,res)=>{
  const table = String(req.query.table || '').trim();
  const limit = Math.min(Number(req.query.limit || 500), 2000);

  if (!table || !/^[a-zA-Z0-9_]+\.[a-zA-Z0-9_]+$/.test(table)) {
    return res.status(400).json({ error: 'Invalid "table" parameter. Use schema.table' });
  }

  try {
    // quick whitelist: only user tables
    const { rows: allowed } = await pgPool.query(
      `SELECT schemaname || '.' || tablename AS t
       FROM pg_catalog.pg_tables
       WHERE schemaname NOT IN ('pg_catalog','information_schema')`
    );
    const allowSet = new Set(allowed.map(r => r.t));
    if (!allowSet.has(table)) return res.status(400).json({ error: 'Table not allowed.' });

    const sql = `SELECT * FROM ${table} LIMIT ${limit};`;
    const q = await pgPool.query(sql);
    res.json({ columns: q.fields.map(f => f.name), rows: q.rows });
  } catch (e) {
    console.error('PG list error:', e.message);
    res.status(500).json({ error: 'Failed to query the PostgreSQL table.' });
  }
});
app.post('/api/users', authRequired, adminRequired, async (req,res)=>{
  const { username, email, password, role='user' } = req.body || {};
  if(!username || !password) return res.status(400).json({ error:'username and password are required' });
  if(Users.findByUsername(username)) return res.status(409).json({ error:'User already exists' });
  const hash = await bcrypt.hash(password, 10);
  Users.create({ username, email: email ?? null, hash, role });
  res.status(201).json({ ok:true });
  scheduleBackup('create user');
});
app.patch('/api/users/:id', authRequired, adminRequired, async (req,res)=>{
  const id = Number(req.params.id);
  const { username, email, password, role } = req.body || {};
  const data = { id };
  if (username !== undefined) data.username = username;
  if (email !== undefined)    data.email    = email ?? null;
  if (password)               data.hash     = await bcrypt.hash(password, 10);
  if (role !== undefined)     data.role     = role;
  Users.update(data);
  res.json({ ok:true });
  scheduleBackup('update user');
});
app.delete('/api/users/:id', authRequired, adminRequired, (req,res)=>{
  Users.remove(Number(req.params.id));
  res.json({ ok:true });
  scheduleBackup('delete user');
});

// ===== Static files =====
if (STATIC_DIR) {
  app.use(express.static(STATIC_DIR));
  app.get('*', (req,res)=> res.sendFile(path.join(STATIC_DIR, 'login.html')));
} else {
  console.log('[AccessDashboard] STATIC_DIR not defined — serving APIs only.');
}

app.listen(PORT, ()=> {
  console.log(`Access Dashboard running on http://localhost:${PORT}`);
  if (STATIC_DIR) console.log(`Serving static files from: ${STATIC_DIR}`);
  if (BACKUP_DIR) console.log(`Backups in: ${BACKUP_DIR}`);
  if (!hasSMTP)   console.log('SMTP not configured — reset links will appear in console.');
});
