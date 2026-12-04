import express from 'express';
import { listTickets, createTicket, updateTicket, deleteTicket } from '../controllers/supportController.js';

const router = express.Router();
router.get('/tickets', listTickets);
router.post('/tickets', createTicket);
router.patch('/tickets/:id', updateTicket);
router.delete('/tickets/:id', deleteTicket);
export default router;
