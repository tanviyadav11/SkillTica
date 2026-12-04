import jwt from 'jsonwebtoken';
import dotenv from 'dotenv';
dotenv.config();

const JWT_SECRET = process.env.JWT_SECRET || 'skilltica-local-development-secret-change-me';

export const authenticateToken = (req, res, next) => {
  const [scheme, token] = String(req.headers.authorization || '').split(' ');
  if (scheme !== 'Bearer' || !token) {
    return res.status(401).json({ error: 'Access denied. A Bearer token is required.' });
  }
  jwt.verify(token, JWT_SECRET, (error, user) => {
    if (error) return res.status(401).json({ error: 'Invalid or expired token.' });
    req.user = user;
    return next();
  });
};

export const authorizeRole = (role) => (req, res, next) => {
  if (req.user?.role !== role) return res.status(403).json({ error: 'Forbidden. Insufficient permissions.' });
  return next();
};
