const mockBot = { on: jest.fn(), sendMessage: jest.fn(), startPolling: jest.fn() };

jest.mock('node-telegram-bot-api', () => jest.fn(() => mockBot));
jest.mock('axios');
jest.mock('./title-service');

const { inspect } = require('node:util');
const TelegramBot = require('node-telegram-bot-api');
const axios = require('axios');
const { fetchTitle } = require('./title-service');
const telegramService = require('./telegram-bot-service');
const sampleMessage = require('../docs/telegram-message.sample.json');

const text = 'https://example.org';
const message = {
  message_id: 1,
  chat: { id: 2 },
  from: { username: process.env.TELEGRAM_USER_NAME },
  entities: [{ type: 'url', offset: 0, length: text.length }],
  text,
};

async function send(msg) {
  await telegramService.handleMessage(msg);
  return mockBot.sendMessage.mock.calls;
}

function replyTo(pinboardResponse, title = 'Example page') {
  fetchTitle.mockResolvedValueOnce(title);
  axios.post.mockResolvedValueOnce({ status: 200, data: pinboardResponse });
  return send(message);
}

beforeEach(() => {
  mockBot.sendMessage.mockReset().mockResolvedValue({});
  axios.post.mockReset();
  fetchTitle.mockReset();
  jest.spyOn(console, 'log').mockImplementation(() => {});
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe('on require', () => {
  it('should not start polling', () => {
    expect(TelegramBot).toHaveBeenCalledWith(process.env.TELEGRAM_BOT_TOKEN, { polling: false });
    expect(mockBot.startPolling).not.toHaveBeenCalled();
  });
});

describe('handleMessage()', () => {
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
    expect(await replyTo({ result_code: 'something went wrong' })).toEqual([
      [2, 'Failed ❌', { reply_to_message_id: 1 }],
    ]);
  });

  it('should refuse strangers without opening or saving their link', async () => {
    const [[chatId, reply]] = await send({ ...message, from: { username: 'stranger' } });
    expect(chatId).toBe(2);
    expect(reply).toContain('create your own Telegram Bot');
    expect(fetchTitle).not.toHaveBeenCalled();
    expect(axios.post).not.toHaveBeenCalled();
  });

  it.each([
    ['no username', {}],
    ['no sender', undefined],
  ])('should refuse a message with %s', async (_, from) => {
    await send({ ...message, from });
    expect(axios.post).not.toHaveBeenCalled();
  });

  it.each([
    ['text only', { text: 'hello', entities: undefined }],
    ['a photo', { text: undefined, entities: undefined }],
  ])('should say when there is no link in %s', async (_, parts) => {
    expect(await send({ ...message, ...parts })).toEqual([[2, 'No URL found in text']]);
    expect(axios.post).not.toHaveBeenCalled();
  });

  it('should save every link in a message', async () => {
    fetchTitle.mockImplementation(async (url) => `Title of ${url}`);
    axios.post.mockResolvedValue({ status: 200, data: { result_code: 'done' } });
    const { text: sampleText, entities } = sampleMessage;
    const replies = await send({ ...message, text: sampleText, entities });
    expect(replies.map(([, reply]) => reply).sort()).toEqual(
      sampleText
        .split('\n')
        .map((url) => `Added: Title of ${url} ✅`)
        .sort(),
    );
    expect(axios.post).toHaveBeenCalledTimes(3);
  });

  it('should only resolve once the reply is sent', async () => {
    let sent = false;
    mockBot.sendMessage.mockImplementation(async () => {
      await new Promise((resolve) => setTimeout(resolve, 10));
      sent = true;
    });
    await replyTo({ result_code: 'done' });
    expect(sent).toBe(true);
  });

  it('should reply failed and keep the Pinboard token out of the logs when the request fails', async () => {
    fetchTitle.mockResolvedValueOnce('Example page');
    axios.post.mockImplementationOnce((url) => {
      return Promise.reject(Object.assign(new Error('Request failed with status code 401'), { config: { url } }));
    });
    expect(await send(message)).toEqual([[2, 'Failed ❌', { reply_to_message_id: 1 }]]);

    const logs = inspect(console.log.mock.calls, { depth: null });
    expect(logs).toContain('Request failed with status code 401');
    expect(logs).not.toContain(process.env.PINBOARD_API_TOKEN);
  });

  it('should not say failed when the link was saved but the reply could not be sent', async () => {
    mockBot.sendMessage.mockRejectedValueOnce(
      Object.assign(new Error('ETELEGRAM: 400 Bad Request'), { url: process.env.TELEGRAM_BOT_TOKEN }),
    );
    await expect(replyTo({ result_code: 'done' })).resolves.toHaveLength(1);

    const logs = inspect(console.log.mock.calls, { depth: null });
    expect(logs).toContain('ETELEGRAM: 400 Bad Request');
    expect(logs).not.toContain(process.env.TELEGRAM_BOT_TOKEN);
  });
});

describe('handleUpdate()', () => {
  it('should handle a new message', async () => {
    fetchTitle.mockResolvedValueOnce('Example page');
    axios.post.mockResolvedValueOnce({ status: 200, data: { result_code: 'done' } });
    await telegramService.handleUpdate({ update_id: 9, message });
    expect(mockBot.sendMessage).toHaveBeenCalledWith(2, 'Added: Example page ✅', { reply_to_message_id: 1 });
  });

  it('should ignore updates that are not new messages', async () => {
    await telegramService.handleUpdate({ update_id: 9, edited_message: message });
    expect(mockBot.sendMessage).not.toHaveBeenCalled();
    expect(axios.post).not.toHaveBeenCalled();
  });
});

describe('listen()', () => {
  it('should handle messages and start polling', () => {
    telegramService.listen();
    expect(mockBot.on).toHaveBeenCalledWith('message', telegramService.handleMessage);
    expect(mockBot.startPolling).toHaveBeenCalled();
  });

  it('should log polling errors without the whole error', () => {
    telegramService.listen();
    const [, onError] = mockBot.on.mock.calls.find(([name]) => name === 'polling_error');
    onError(Object.assign(new Error('ETELEGRAM: 409 Conflict'), { url: process.env.TELEGRAM_BOT_TOKEN }));
    const logs = inspect(console.log.mock.calls, { depth: null });
    expect(logs).toContain('409 Conflict');
    expect(logs).not.toContain(process.env.TELEGRAM_BOT_TOKEN);
  });
});
