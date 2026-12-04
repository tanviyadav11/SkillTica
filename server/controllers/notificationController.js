import admin, { firebaseApp } from '../config/firebase.js';

export const sendPushNotification = async (title, body, token) => {
  if (!token) return { skipped: true, reason: 'No registered device token was supplied.' };
  if (!firebaseApp) throw new Error('Firebase Admin is not configured. Add server/config/serviceAccount.json to enable push notifications.');
  return admin.messaging().send({ notification: { title, body }, token });
};

export const notifyUser = async (req, res) => {
  const { message, token } = req.body || {};
  if (!message || typeof message !== 'string' || !message.trim()) {
    return res.status(400).json({ error: 'Message is required.' });
  }
  if (!token) return res.status(503).json({ error: 'Push notifications are not configured for this account.' });
  try {
    const response = await sendPushNotification('New Alert', message.trim(), token);
    return res.json({ success: true, response });
  } catch (error) {
    console.error('Notification delivery failed:', error.message);
    return res.status(503).json({ error: 'Push notification delivery is unavailable.', details: error.message });
  }
};
