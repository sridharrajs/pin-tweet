#!/bin/sh
# Builds pin-tweet.zip for AWS Lambda: the app, rules.json and production dependencies only
set -eu

cd "$(dirname "$0")/.."

if [ ! -f rules.json ]; then
  echo 'rules.json is missing, create it from rules.sample.json' >&2
  exit 1
fi

rm -rf build pin-tweet.zip
mkdir build
cp -R lambda.js package.json rules.json bin service utils build/
[ -f package-lock.json ] && cp package-lock.json build/

cd build
npm install --omit=dev --no-audit --no-fund --silent
# npm leaves empty folders for the dev dependencies in the lock file
find node_modules -type d -empty -delete
zip -qr ../pin-tweet.zip . -x '*.test.js' 'bin/package-lambda.sh'
cd ..
rm -rf build

echo "Built pin-tweet.zip"
