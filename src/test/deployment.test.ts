import { beforeEach, describe, expect, it, vi } from 'vitest';
import { requireAuth, requireTpo, requireOwnProgress } from '../../services/auth.js';
import { findTopic, generateRoadmap, loadResources } from '../../services/resourceService.js';

function response() {
  return { status: vi.fn().mockReturnThis(), json: vi.fn().mockReturnThis() };
}

describe('backend authorization', () => {
  let res: ReturnType<typeof response>;
  let next: ReturnType<typeof vi.fn>;
  beforeEach(() => { res = response(); next = vi.fn(); });

  it('rejects missing tokens without contacting Supabase', async () => {
    const getUser = vi.fn();
    await requireAuth({ auth: { getUser } })({ headers: {} }, res, next);
    expect(res.status).toHaveBeenCalledWith(401);
    expect(getUser).not.toHaveBeenCalled();
    expect(next).not.toHaveBeenCalled();
  });

  it('rejects expired tokens', async () => {
    const getUser = vi.fn().mockResolvedValue({ data: {}, error: new Error('expired') });
    await requireAuth({ auth: { getUser } })({ headers: { authorization: 'Bearer expired' } }, res, next);
    expect(res.status).toHaveBeenCalledWith(401);
    expect(next).not.toHaveBeenCalled();
  });

  it('uses the identity verified by Supabase', async () => {
    const getUser = vi.fn().mockResolvedValue({ data: { user: { id: 'student-1' } } });
    const req = { headers: { authorization: 'Bearer valid' }, user: undefined };
    await requireAuth({ auth: { getUser } })(req, res, next);
    expect(getUser).toHaveBeenCalledWith('valid');
    expect(req.user).toEqual({ id: 'student-1' });
    expect(next).toHaveBeenCalledOnce();
  });

  it('fails closed when authentication is unavailable', async () => {
    const getUser = vi.fn().mockRejectedValue(new Error('offline'));
    await requireAuth({ auth: { getUser } })({ headers: { authorization: 'Bearer valid' } }, res, next);
    expect(res.status).toHaveBeenCalledWith(503);
    expect(next).not.toHaveBeenCalled();
  });

  it('prevents students from sending placement emails', async () => {
    const rpc = vi.fn().mockResolvedValue({ data: false });
    await requireTpo({ rpc })({ user: { id: 'student-1' } }, res, next);
    expect(res.status).toHaveBeenCalledWith(403);
    expect(next).not.toHaveBeenCalled();
  });

  it('allows a verified TPO role', async () => {
    const rpc = vi.fn().mockResolvedValue({ data: true });
    await requireTpo({ rpc })({ user: { id: 'tpo-1' } }, res, next);
    expect(rpc).toHaveBeenCalledWith('has_role', { _user_id: 'tpo-1', _role: 'tpo' });
    expect(next).toHaveBeenCalledOnce();
  });

  it('rejects another student’s progress for reads and writes', () => {
    for (const req of [
      { user: { id: 'a' }, params: { userId: 'b' } },
      { user: { id: 'a' }, params: {}, body: { userId: 'b' } },
    ]) requireOwnProgress(req, res, next);
    expect(res.status).toHaveBeenCalledWith(403);
    expect(next).not.toHaveBeenCalled();
  });

  it('allows progress belonging to the signed-in student', () => {
    requireOwnProgress({ user: { id: 'a' }, params: {}, body: { userId: 'a' } }, res, next);
    expect(next).toHaveBeenCalledOnce();
  });
});

describe('bundled learning resources', () => {
  it('loads resources and builds a roadmap without external services', async () => {
    const resources = await loadResources();
    const name = resources.courses[0].weeks[0].topics[0].name;
    expect(findTopic(name.toUpperCase())?.name).toBe(name);
    const roadmap = generateRoadmap([name]);
    expect(Object.values(roadmap).flat().some((topic: any) => topic.name === name)).toBe(true);
    expect(findTopic('nonexistent-topic-xyz-123')).toBeNull();
    expect(generateRoadmap([])).toEqual({});
  });
});
