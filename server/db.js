import dotenv from 'dotenv';
dotenv.config();
import sqlite3 from 'sqlite3';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import bcrypt from 'bcryptjs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const dbPath = join(__dirname, 'database.sqlite');
const db = new sqlite3.Database(dbPath);
db.run('PRAGMA foreign_keys = ON');

// Initialize Database Schema
db.serialize(() => {
  db.run(`CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    name TEXT,
    email TEXT UNIQUE,
    password TEXT,
    role TEXT
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS profiles (
    userId TEXT PRIMARY KEY,
    personal TEXT,
    education TEXT,
    skills TEXT,
    experience TEXT,
    certs TEXT,
    projects TEXT,
    behavioral TEXT,
    career TEXT,
    score INTEGER DEFAULT 0,
    completionPct INTEGER DEFAULT 0
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS support_tickets (
    id TEXT PRIMARY KEY,
    createdById TEXT NOT NULL,
    title TEXT NOT NULL,
    description TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'Open',
    urgency TEXT NOT NULL DEFAULT 'Normal',
    isAnonymous INTEGER NOT NULL DEFAULT 0,
    createdAt TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updatedAt TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (createdById) REFERENCES users(id) ON DELETE CASCADE
  )`);
  db.run('CREATE INDEX IF NOT EXISTS idx_support_tickets_createdById ON support_tickets(createdById)');
  
  // Seed demo HR access only outside production, or when explicitly requested.
  if (process.env.NODE_ENV !== 'production' || process.env.SEED_DEMO_ADMIN === 'true') {
    db.get("SELECT id FROM users WHERE email = 'admin@peopleiq.io'", (err, row) => {
      if (err) return console.error('Unable to check demo admin:', err.message);
      if (!row) {
        const password = process.env.DEFAULT_ADMIN_PASSWORD || 'admin123';
        const hashedPassword = bcrypt.hashSync(password, 12);
        db.run("INSERT INTO users (id, name, email, password, role) VALUES ('hr_admin_1', 'Sarah Admin', 'admin@peopleiq.io', ?, 'hr')", [hashedPassword], error => {
          if (error) console.error('Unable to seed demo admin:', error.message);
        });
      }
    });
  }

  // Check if score column exists, if not add it (for existing databases)
  db.all("PRAGMA table_info(profiles)", (err, columns) => {
    if (err) return;
    const hasScore = columns.some(col => col.name === 'score');
    if (!hasScore) {
      db.run("ALTER TABLE profiles ADD COLUMN score INTEGER DEFAULT 0");
    }
  });
});

export default db;
