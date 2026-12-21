'use strict';

const chalk = require('chalk');
const fs = require('node:fs');

const ATTRIBUTES = {
  pinboard: ['PINBOARD_API_TOKEN'],
  telegram: ['TELEGRAM_BOT_TOKEN', 'TELEGRAM_USER_NAME'],
  webhook: ['TELEGRAM_WEBHOOK_SECRET'],
};

function missingTokens(services) {
  return services.flatMap((service) => ATTRIBUTES[service]).filter((attribute) => !process.env[attribute]);
}

function assertTokens(services) {
  const [missing] = missingTokens(services);
  if (missing) {
    console.log(`Please set value for ${chalk.red(missing)}`);
    process.exit(0);
  }
}

function assertRule() {
  if (!fs.existsSync('./rules.json')) {
    console.log(chalk.red('Rules are not defined!, please set rules.json based on rules.sample.json'));
    process.exit(0);
  }
}

function assertEnv(dotenv) {
  if (dotenv.error) {
    console.trace(chalk.red('.env file is missing'));
    process.exit(0);
  }
}

function assertAll({ dotenv, services = [] }) {
  assertEnv(dotenv);
  assertRule();
  assertTokens(services);
}

module.exports = {
  assertAll,
  assertEnv,
  assertTokens,
  missingTokens,
  assertRule,
};
