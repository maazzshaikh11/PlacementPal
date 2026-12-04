import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import handler from '../../api/placement-mail.js';

const smtp = vi.hoisted(() => ({ sendMail: vi.fn(), close: vi.fn() }));
vi.mock('nodemailer', () => ({ default: { createTransport: () => smtp } }));

describe('placement SMTP relay', () => {
  const body = { to: 'candidate@example.com', subject: 'Placement update', html: '<p>Update</p>' };
  const authorization = 'Bearer fixture-token';

  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv('SMTP_RELAY_TOKEN', 'fixture-token');
    vi.stubEnv('EMAIL_USER', 'placement@example.com');
    vi.stubEnv('EMAIL_PASS', 'fixture-password');
  });
  afterEach(() => vi.unstubAllEnvs());

  async function call(headers: Record<string, string>, requestBody = body, method = 'POST') {
    const response = { status: vi.fn().mockReturnThis(), end: vi.fn(), setHeader: vi.fn() };
    await handler({ method, headers, body: requestBody }, response);
    return response.status;
  }

  it('rejects requests without the private relay token before reaching SMTP', async () => {
    expect(await call({})).toHaveBeenCalledWith(401);
    expect(await call({ authorization: 'Bearer wrong-token' })).toHaveBeenCalledWith(401);
    expect(await call({ authorization }, body, 'GET')).toHaveBeenCalledWith(405);
    expect(smtp.sendMail).not.toHaveBeenCalled();
  });

  it('sends a single message over SMTP after authenticating the relay request', async () => {
    expect(await call({ authorization }, { ...body, to: 'a@example.com,b@example.com' })).toHaveBeenCalledWith(400);
    expect(await call({ authorization })).toHaveBeenCalledWith(204);
    expect(smtp.sendMail).toHaveBeenCalledExactlyOnceWith({ ...body, from: '"Placement Team" <placement@example.com>' });
  });
});
