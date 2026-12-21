#!/bin/sh
# Loads lambda.js from pin-tweet.zip with fake settings, and checks that it refuses a request without the secret.
# Catches a package that can't start, such as a dependency that changed its API, before it's deployed.
# The tests mock the dependencies, so they can't catch that. Nothing is sent over the network
set -eu

cd "$(dirname "$0")/.."

if [ ! -f pin-tweet.zip ]; then
  echo 'pin-tweet.zip is missing, run npm run package:lambda first' >&2
  exit 1
fi

dir=$(mktemp -d)
trap 'rm -rf "$dir"' EXIT
unzip -q pin-tweet.zip -d "$dir"
cd "$dir"

env -i PATH="$PATH" \
  PINBOARD_API_TOKEN=check TELEGRAM_BOT_TOKEN=1:check TELEGRAM_USER_NAME=check TELEGRAM_WEBHOOK_SECRET=check \
  node -e "
    require('./lambda.js')
      .handler({ headers: {}, body: '{}' })
      .then(({ statusCode }) => {
        if (statusCode !== 401) {
          console.error('Expected 401 for a request without the secret, got ' + statusCode);
          process.exit(1);
        }
        console.log('pin-tweet.zip starts and refuses requests without the secret');
      });
  "
