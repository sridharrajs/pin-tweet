jest.mock('./service/telegram-bot-service', () => ({ handleUpdate: jest.fn() }));

const { handleUpdate } = require('./service/telegram-bot-service');
const { handler } = require('./lambda');

const secret = process.env.TELEGRAM_WEBHOOK_SECRET;
const update = { update_id: 1, message: { message_id: 2, text: 'https://example.org' } };

function event({
  headers = { 'x-telegram-bot-api-secret-token': secret },
  body = JSON.stringify(update),
  ...rest
} = {}) {
  return { headers, body, ...rest };
}

describe('handler()', () => {
  beforeEach(() => {
    handleUpdate.mockReset();
    jest.spyOn(console, 'log').mockImplementation(() => {});
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('should handle the update and reply 200', async () => {
    expect(await handler(event())).toEqual({ statusCode: 200 });
    expect(handleUpdate).toHaveBeenCalledWith(update);
  });

  it('should accept the secret header in any case', async () => {
    expect(await handler(event({ headers: { 'X-Telegram-Bot-Api-Secret-Token': secret } }))).toEqual({
      statusCode: 200,
    });
  });

  it('should read a base64 body', async () => {
    const body = Buffer.from(JSON.stringify(update)).toString('base64');
    await handler(event({ body, isBase64Encoded: true }));
    expect(handleUpdate).toHaveBeenCalledWith(update);
  });

  it.each([
    ['no secret', {}],
    ['a wrong secret', { 'x-telegram-bot-api-secret-token': 'wrong' }],
    ['a secret of another length', { 'x-telegram-bot-api-secret-token': `${secret}x` }],
  ])('should refuse a request with %s', async (_, headers) => {
    expect(await handler(event({ headers }))).toEqual({ statusCode: 401 });
    expect(handleUpdate).not.toHaveBeenCalled();
  });

  it('should refuse a request with no headers', async () => {
    expect(await handler({ body: JSON.stringify(update) })).toEqual({ statusCode: 401 });
  });

  it('should refuse a body that is not JSON', async () => {
    expect(await handler(event({ body: 'not json' }))).toEqual({ statusCode: 400 });
    expect(handleUpdate).not.toHaveBeenCalled();
  });

  it('should still reply 200 when handling fails, so Telegram does not resend it', async () => {
    handleUpdate.mockRejectedValueOnce(new Error('boom'));
    expect(await handler(event())).toEqual({ statusCode: 200 });
    expect(console.log.mock.calls[0][0]).toContain('boom');
  });
});

describe('startup', () => {
  const env = { ...process.env };

  afterEach(() => {
    process.env = { ...env };
  });

  it('should fail naming the settings that are missing', () => {
    delete process.env.TELEGRAM_WEBHOOK_SECRET;
    delete process.env.PINBOARD_API_TOKEN;
    jest.isolateModules(() => {
      expect(() => require('./lambda')).toThrow('Please set values for PINBOARD_API_TOKEN, TELEGRAM_WEBHOOK_SECRET');
    });
  });
});
