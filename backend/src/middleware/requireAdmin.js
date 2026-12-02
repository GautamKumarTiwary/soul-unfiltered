import { isAdminConfigured, verifyAdminToken } from '../utils/adminAuth.js';

export function requireAdmin(req, res, next) {
  if (!isAdminConfigured()) {
    return res.status(503).json({ error: 'Admin access is not configured on the server.' });
  }

  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Unauthorized: admin session required.' });
  }

  const token = authHeader.slice(7).trim();
  const payload = verifyAdminToken(token);
  if (!payload) {
    return res.status(403).json({ error: 'Access denied: invalid or expired admin session.' });
  }

  req.admin = payload;
  next();
}
