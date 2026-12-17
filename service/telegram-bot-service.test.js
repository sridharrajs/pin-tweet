const mockBot = { on: jest.fn(), sendMessage: jest.fn() };

jest.mock('node-telegram-bot-api', () => jest.fn(() => mockBot));
jest.mock('axios');
jest.mock('./title-service');

const axios = require('axios');
const { fetchTitle } = require('./title-service');
const telegramService = require('./telegram-bot-service');

const text = 'https://example.org';
const message = {
  message_id: 1,
  chat: { id: 2 },
  from: { username: process.env.TELEGRAM_USER_NAME },
  entities: [{ type: 'url', offset: 0, length: text.length }],
  text
};

async function replyTo(pinboardResponse, title = 'Example page') {
  fetchTitle.mockResolvedValueOnce(title);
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
    axios.post.mockClear();
    jest.spyOn(console, 'log').mockImplementation(() => {});
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('should save the link with its page title and reply with it', async () => {
    expect(await replyTo({ result_code: 'done' })).toEqual([[2, 'Added: Example page ✅', { reply_to_message_id: 1 }]]);
    expect(fetchTitle).toHaveBeenCalledWith(text);
    expect(new URL(axios.post.mock.calls[0][0]).searchParams.get('description')).toBe('Example page');
  });

  it('should still save the link when the page has no title', async () => {
    expect(await replyTo({ result_code: 'done' }, '')).toEqual([[2, `Added: ${text} ✅`, { reply_to_message_id: 1 }]]);
    expect(new URL(axios.post.mock.calls[0][0]).searchParams.get('description')).toBe(text);
  });

  it('should reply failed when Pinboard does not save the link', async () => {
    expect(await replyTo({ result_code: 'something went wrong' })).toEqual([[2, 'Failed ❌', { reply_to_message_id: 1 }]]);
  });
});
