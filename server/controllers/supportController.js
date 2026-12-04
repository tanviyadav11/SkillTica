import { randomUUID } from 'crypto';
import db from '../db.js';

const formatTicket = (row) => ({
  id: row.id,
  title: row.title,
  description: row.description,
  status: row.status,
  urgency: row.urgency,
  anonymous: Boolean(row.isAnonymous),
  timestamp: row.createdAt
});

export const listTickets = (req, res) => {
  const query = req.user.role === 'hr'
    ? 'SELECT id, title, description, status, urgency, isAnonymous, createdAt FROM support_tickets ORDER BY createdAt DESC'
    : 'SELECT id, title, description, status, urgency, isAnonymous, createdAt FROM support_tickets WHERE createdById = ? ORDER BY createdAt DESC';
  const params = req.user.role === 'hr' ? [] : [req.user.id];
  db.all(
    query,
    params,
    (error, rows) => {
      if (error) return res.status(500).json({ error: 'Unable to load support tickets.' });
      return res.json({ tickets: rows.map(formatTicket) });
    }
  );
};

export const createTicket = (req, res) => {
  const title = String(req.body?.title || '').trim();
  const description = String(req.body?.description || '').trim();
  const urgency = req.body?.urgency || 'Normal';
  const isAnonymous = Boolean(req.body?.anonymous);
  if (!title || title.length > 160) return res.status(400).json({ error: 'Ticket title is required and must be 160 characters or fewer.' });
  if (!description || description.length > 10000) return res.status(400).json({ error: 'Ticket description is required and must be 10,000 characters or fewer.' });
  if (!['Normal', 'High', 'Confidential'].includes(urgency)) return res.status(400).json({ error: 'Invalid urgency value.' });
  if (isAnonymous && urgency !== 'Confidential') return res.status(400).json({ error: 'Anonymous reports must be marked Confidential.' });

  const id = `T-${randomUUID().slice(0, 8).toUpperCase()}`;
  db.run(
    'INSERT INTO support_tickets (id, createdById, title, description, status, urgency, isAnonymous) VALUES (?, ?, ?, ?, ?, ?, ?)',
    [id, req.user.id, title, description, 'Open', urgency, isAnonymous ? 1 : 0],
    function onCreated(error) {
      if (error) {
        console.error('Create ticket error:', error);
        return res.status(500).json({ error: 'Unable to create support ticket.' });
      }
      return res.status(201).json({ success: true, ticket: { id, title, description, status: 'Open', urgency, anonymous: isAnonymous, timestamp: new Date().toISOString() } });
    }
  );
};

export const updateTicket = (req, res) => {
  const { status } = req.body || {};
  if (req.user.role !== 'hr') return res.status(403).json({ error: 'Only HR can update ticket status.' });
  if (!['Open', 'In Progress', 'Resolved'].includes(status)) return res.status(400).json({ error: 'Invalid ticket status.' });
  db.run('UPDATE support_tickets SET status = ?, updatedAt = CURRENT_TIMESTAMP WHERE id = ?', [status, req.params.id], function onUpdated(error) {
    if (error) return res.status(500).json({ error: 'Unable to update support ticket.' });
    if (!this.changes) return res.status(404).json({ error: 'Ticket not found.' });
    return res.json({ success: true });
  });
};

export const deleteTicket = (req, res) => {
  db.run('DELETE FROM support_tickets WHERE id = ? AND createdById = ? AND status = \'Open\'', [req.params.id, req.user.id], function onDeleted(error) {
    if (error) return res.status(500).json({ error: 'Unable to delete support ticket.' });
    if (!this.changes) return res.status(404).json({ error: 'Open ticket not found or you do not have permission to delete it.' });
    return res.json({ success: true });
  });
};
