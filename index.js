'use strict';

const dotenv = require('dotenv').config();

const environment = require('./bin/assert-env');

environment.assertAll({ dotenv, services: ['pinboard', 'telegram'] });

const telegramService = require('./service/telegram-bot-service');

// to work around SSL issues in some environment.
// https://stackoverflow.com/questions/51995925/node-fetch-request-fails-on-server-unable-to-get-local-issuer-certificate
process.env.NODE_TLS_REJECT_UNAUTHORIZED = 0;

telegramService.listen();