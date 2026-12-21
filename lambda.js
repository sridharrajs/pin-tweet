'use strict';

// Entry point for AWS Lambda. Telegram's webhook calls the function URL with each update.
// Settings come from the function's environment variables, not .env

const crypto = require('node:crypto');

const { missingTokens } = require('./bin/assert-env');

const missing = missingTokens(['pinboard', 'telegram', 'webhook']);
if (missing.length > 0) {
  throw new Error(`Please set values for ${missing.join(', ')}`);
}

const telegramService = require('./service/telegram-bot-service');

const SECRET = Buffer.from(process.env.TELEGRAM_WEBHOOK_SECRET);

function hasSecret(headers = {}) {
  const name = Object.keys(headers).find((key) => key.toLowerCase() === 'x-telegram-bot-api-secret-token');
  const given = Buffer.from(headers[name] ?? '');
  return given.length === SECRET.length && crypto.timingSafeEqual(given, SECRET);
}

function parseBody({ body = '', isBase64Encoded }) {
  try {
    return JSON.parse(isBase64Encoded ? Buffer.from(body, 'base64').toString() : body);
  } catch {
    return null;
  }
}

async function handler(event) {
  if (!hasSecret(event.headers)) {
    return { statusCode: 401 };
  }

  const update = parseBody(event);
  if (!update) {
    return { statusCode: 400 };
  }

  // Always 200 once the update is handled: Telegram resends an update that gets an error,
  // which would save and reply to the same links again
  try {
    await telegramService.handleUpdate(update);
  } catch (e) {
    console.log(`Failed to handle update ${update.update_id}: ${e.message}`);
  }
  return { statusCode: 200 };
}

module.exports = { handler };
