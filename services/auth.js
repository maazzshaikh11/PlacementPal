// Check tokens with Supabase rather than trusting client-provided user IDs or roles.
export function requireAuth(client) {
  return async (req, res, next) => {
    const token = req.headers.authorization?.match(/^Bearer (\S+)$/i)?.[1];
    if (!token) return res.status(401).json({ error: 'Sign in to continue' });
    try {
      const { data, error } = await client.auth.getUser(token);
      if (error || !data?.user) return res.status(401).json({ error: 'Invalid or expired session' });
      req.user = data.user;
      next();
    } catch {
      res.status(503).json({ error: 'Authentication service unavailable' });
    }
  };
}

export function requireTpo(client) {
  return async (req, res, next) => {
    try {
      const { data, error } = await client.rpc('has_role', { _user_id: req.user.id, _role: 'tpo' });
      if (error) return res.status(503).json({ error: 'Unable to verify role' });
      if (data !== true) return res.status(403).json({ error: 'TPO role required' });
      next();
    } catch {
      res.status(503).json({ error: 'Unable to verify role' });
    }
  };
}

export function requireOwnProgress(req, res, next) {
  const userId = req.params.userId || req.body?.userId;
  if (userId !== req.user.id) return res.status(403).json({ error: 'You can only access your own progress' });
  next();
}
