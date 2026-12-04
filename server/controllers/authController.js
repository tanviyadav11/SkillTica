import dotenv from 'dotenv';
dotenv.config();
import { randomUUID } from 'crypto';
import db from '../db.js';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';

const JWT_SECRET = process.env.JWT_SECRET || 'skilltica-local-development-secret-change-me';
const TOKEN_OPTIONS = { expiresIn: process.env.JWT_EXPIRES_IN || '24h' };

const normalizeEmail = (email) => String(email || '').trim().toLowerCase();
const issueToken = (user) => jwt.sign(
  { id: user.id, email: user.email, role: user.role }, JWT_SECRET, TOKEN_OPTIONS
);

export const register = async (req, res) => {
  const name = String(req.body?.name || '').trim();
  const email = normalizeEmail(req.body?.email);
  const password = req.body?.password;

  if (!name || name.length > 100) return res.status(400).json({ error: 'Please provide a valid name (1–100 characters).' });
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) {
    return res.status(400).json({ error: 'Please provide a valid email address.' });
  }
  if (typeof password !== 'string' || password.length < 8 || password.length > 128) {
    return res.status(400).json({ error: 'Password must be between 8 and 128 characters.' });
  }

  try {
    const id = `emp_${randomUUID()}`;
    const hashedPassword = await bcrypt.hash(password, 12);
    db.run(
      'INSERT INTO users (id, name, email, password, role) VALUES (?, ?, ?, ?, ?)',
      [id, name, email, hashedPassword, 'employee'],
      function onUserCreated(error) {
        if (error) {
          if (error.code === 'SQLITE_CONSTRAINT') return res.status(409).json({ error: 'An account with this email already exists.' });
          console.error('Registration database error:', error);
          return res.status(500).json({ error: 'Unable to create account.' });
        }

        db.run('INSERT INTO profiles (userId) VALUES (?)', [id], function onProfileCreated(profileError) {
          if (profileError) {
            console.error('Profile creation error:', profileError);
            return db.run('DELETE FROM users WHERE id = ?', [id], () =>
              res.status(500).json({ error: 'Account profile could not be initialized. Please try again.' })
            );
          }
          const user = { id, name, email, role: 'employee' };
          return res.status(201).json({ user, token: issueToken(user) });
        });
      }
    );
  } catch (error) {
    console.error('Registration error:', error);
    return res.status(500).json({ error: 'Server error during registration.' });
  }
};

export const login = (req, res) => {
  const email = normalizeEmail(req.body?.email);
  const password = req.body?.password;
  if (!email || typeof password !== 'string' || !password) {
    return res.status(400).json({ error: 'Email and password are required.' });
  }

  db.get('SELECT id, name, email, password, role FROM users WHERE email = ?', [email], async (error, user) => {
    if (error) {
      console.error('Login database error:', error);
      return res.status(500).json({ error: 'Database error while signing in.' });
    }
    if (!user) return res.status(401).json({ error: 'Invalid email or password.' });

    try {
      const matches = await bcrypt.compare(password, user.password || '');
      if (!matches) return res.status(401).json({ error: 'Invalid email or password.' });
      const { password: _password, ...safeUser } = user;
      return res.json({ user: safeUser, token: issueToken(safeUser) });
    } catch (compareError) {
      console.error('Password verification error:', compareError);
      return res.status(500).json({ error: 'Unable to verify credentials.' });
    }
  });
};
