'use strict';

const dotenv = require('dotenv').config();

const environment = require('./bin/assert-env');

environment.assertAll({ dotenv, services: ['pinboard', 'telegram'] });

const telegramService = require('./service/telegram-bot-service');

telegramService.listen();
