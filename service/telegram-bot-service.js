// Turns off the library's deprecation warning about promise cancellation, which this app doesn't use
// Ref https://github.com/yagop/node-telegram-bot-api/issues/319
process.env.NTBA_FIX_319 ??= '1';

const TelegramBot = require('node-telegram-bot-api');

const { TELEGRAM_BOT_TOKEN, TELEGRAM_USER_NAME } = process.env;

const pinboardService = require('./pinboard-service');
const titleService = require('./title-service');

// Polling only starts in listen(), so the webhook can share this bot
const bot = new TelegramBot(TELEGRAM_BOT_TOKEN, { polling: false });

async function reply(chatId, text, options) {
  try {
    await bot.sendMessage(chatId, text, options);
  } catch (e) {
    // the whole error holds the request URL, which has the Telegram token
    console.log(`Failed to reply on Telegram: ${e.message}`);
  }
}

async function saveLink({ url, text }) {
  try {
    const pageTitle = await titleService.fetchTitle(url);
    await pinboardService.addUrl({ articleUrl: url, title: pageTitle || text });
    return `Added: ${pageTitle || url} ✅`;
  } catch (e) {
    // the whole error holds the request URL, which has the Pinboard token
    console.log(`Failed to save ${url}: ${e.message}`);
    return 'Failed ❌';
  }
}

/**
 * Saves every link in a message and replies for each one.
 * Resolves once every reply is sent, so a Lambda can return after it.
 * Never rejects.
 */
async function handleMessage(msg) {
  const {
    message_id: originalMessageId,
    chat: { id: chatId },
    from: { username } = {},
    entities = [],
    text,
  } = msg;

  // to restrict the Bot the accept the command
  // from the creator of the Bot
  if (username !== TELEGRAM_USER_NAME) {
    await reply(chatId, 'Fork https://github.com/sridharrajs/pin-tweet and create your own Telegram Bot');
    return;
  }

  const links = entities.filter((entity) => entity.type === 'url');
  if (links.length === 0) {
    await reply(chatId, 'No URL found in text');
    return;
  }

  await Promise.all(
    links.map(async ({ offset, length }) => {
      const url = text.slice(offset, offset + length);
      const result = await saveLink({ url, text });
      await reply(chatId, result, { reply_to_message_id: originalMessageId });
    }),
  );
}

/**
 * Handles one update from Telegram's webhook. Only new messages are handled,
 * the same as polling.
 */
async function handleUpdate(update) {
  if (update.message) {
    await handleMessage(update.message);
  }
}

// For running locally: asks Telegram for new messages instead of using the webhook
function listen() {
  bot.on('message', handleMessage);
  bot.on('polling_error', (e) => {
    // a 409 means a webhook is set for this bot, and Telegram allows only one of the two
    console.log(`Polling failed: ${e.message}`);
  });
  bot.startPolling();
}

module.exports = { listen, handleMessage, handleUpdate };
