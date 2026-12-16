const mockBot = { on: jest.fn(), sendMessage: jest.fn() };

jest.mock('node-telegram-bot-api', () => jest.fn(() => mockBot));
jest.mock('axios');

const axios = require('axios');
const telegramService = require('./telegram-bot-service');

const text = 'https://example.org';
const message = {
  message_id: 1,
  chat: { id: 2 },
  from: { username: process.env.TELEGRAM_USER_NAME },
  entities: [{ type: 'url', offset: 0, length: text.length }],
  text
};

async function replyTo(pinboardResponse) {
  axios.post.mockResolvedValueOnce({ status: 200, data: pinboardResponse });
  const [, onMessage] = mockBot.on.mock.calls[0];
  onMessage(message);
  await new Promise(resolve => setImmediate(resolve));
  return mockBot.sendMessage.mock.calls;
}

describe('listen()', () => {
  beforeAll(() => {
    telegramService.listen();
  });

  beforeEach(() => {
    mockBot.sendMessage.mockClear();
    jest.spyOn(console, 'log').mockImplementation(() => {});
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('should reply bookmarked when Pinboard confirms the save', async () => {
    expect(await replyTo({ result_code: 'done' })).toEqual([[2, 'bookmarked ✅', { reply_to_message_id: 1 }]]);
  });

  it('should reply failed when Pinboard does not save the link', async () => {
    expect(await replyTo({ result_code: 'something went wrong' })).toEqual([[2, 'Failed ❌', { reply_to_message_id: 1 }]]);
  });
});
