# Pin-tweet

A Telegram bot that saves the links you send it to your [Pinboard](https://pinboard.in/) account.

Send it a message with one or more links. For each link, the bot:

1. looks up the page's title
2. removes tracking parameters, such as `utm_source`
3. adds tags based on your rules
4. saves it to Pinboard and replies

| Reply | Meaning |
|---|---|
| `Added: How Node streams work ✅` | Saved with the page's title |
| `Added: https://example.org/file.pdf ✅` | Saved, but no title was found, so your message is used as the title |
| `Failed ❌` | Not saved. The reason is in the app's logs |
| `No URL found in text` | The message had no link |

To save a tweet, share it to the bot. Its title will be the author and the tweet's text.

Only you can use the bot. Anyone else gets a link to this repo.

## Setup

You need Node.js 26 or later, a Pinboard account and a Telegram account with a username.

1. Clone the repo and install the dependencies:

   ```sh
   git clone https://github.com/sridharrajs/pin-tweet.git
   cd pin-tweet
   npm install
   ```

2. Create a Telegram bot with [@BotFather](https://t.me/BotFather) and copy its token.

3. Create your settings files:

   ```sh
   cp .env.sample .env
   cp rules.sample.json rules.json
   ```

4. Fill in `.env`:

   | Setting | Value |
   |---|---|
   | `PINBOARD_API_TOKEN` | Your API token from [Pinboard's password page](https://pinboard.in/settings/password) |
   | `TELEGRAM_BOT_TOKEN` | The token from @BotFather |
   | `TELEGRAM_USER_NAME` | Your Telegram username, without the `@` and with the same capitals |

5. Start the bot:

   ```sh
   npm start
   ```

## Rules

`rules.json` controls tags and link clean-up. Restart the bot after changing it.

```json
{
  "trackers": ["utm_source", "ref"],
  "text": {
    "javascript": "js",
    "youtube.com": "video"
  }
}
```

- **`trackers`**: parameters to remove from links before saving.
- **`text`**: the text to look for, and the tag to add when it's in the title or link. Capitals don't matter. The text is a regular expression, so `.` matches any character.

## Development

```sh
npm run dev       # restarts when the code changes
npm test          # runs the tests
npm run lint      # checks for mistakes and formatting
npm run lint:fix  # fixes what it can
```

`npm run dev` uses the accounts in your `.env`, so links you send are really saved. The tests don't need `.env` or `rules.json`, and don't contact Pinboard or Telegram.

Running locally asks Telegram for new messages (polling). Telegram won't do that for a bot that has a webhook set, so if your bot runs on Lambda, create a second bot with @BotFather for local use and put its token in `.env`. Otherwise polling fails with `409 Conflict`.

GitHub runs the lint and tests on every pull request.

`docs/` has a sample Telegram message and a Postman collection for the Pinboard API.

## Deployment

The bot can run on a server, where it keeps asking Telegram for new messages, or on AWS Lambda, where Telegram sends each message to it (a webhook). Use one or the other for a bot.

### On a server

With Node.js 26 or later and [pm2](https://pm2.keymetrics.io/) installed on the server:

```sh
npm run deploy
```

To use another process manager, have it run `node index.js` from the repo folder.

### On AWS Lambda

Lambda only runs when a message arrives, so a personal bot fits in the free tier.

1. Build the package. It includes your `rules.json`, so create that first:

   ```sh
   npm run package:lambda   # creates pin-tweet.zip
   ```

2. Create a Lambda function with the `nodejs26.x` runtime, and upload `pin-tweet.zip`. Check [Lambda's runtimes page](https://docs.aws.amazon.com/lambda/latest/dg/lambda-runtimes.html) to see whether that runtime is out of preview.

   | Setting | Value |
   |---|---|
   | Handler | `lambda.handler` |
   | Timeout | 30 seconds. Looking up page titles can take up to 10 |
   | Environment variables | `PINBOARD_API_TOKEN`, `TELEGRAM_BOT_TOKEN`, `TELEGRAM_USER_NAME` and `TELEGRAM_WEBHOOK_SECRET` |

   For `TELEGRAM_WEBHOOK_SECRET`, make up a secret, for example with `openssl rand -hex 32`. Telegram allows letters, numbers, `_` and `-`.

3. Add a function URL with auth type `NONE`. The function refuses requests that don't carry your secret.

4. Tell Telegram to send messages to the function URL:

   ```sh
   curl "https://api.telegram.org/bot$TELEGRAM_BOT_TOKEN/setWebhook" \
     --data-urlencode "url=https://YOUR-FUNCTION-URL.lambda-url.REGION.on.aws/" \
     --data-urlencode "secret_token=$TELEGRAM_WEBHOOK_SECRET" \
     --data-urlencode 'allowed_updates=["message"]'
   ```

   `getWebhookInfo` in place of `setWebhook` shows the webhook and its last error. To go back to running on a server, call `deleteWebhook`.

To deploy a change, or new rules, run `npm run package:lambda` again and upload the new zip.

The function replies `200` even when saving fails, because Telegram resends any message that gets an error. If saving fails, the bot still replies `Failed ❌`, and the reason is in the function's CloudWatch logs.

### Certificate errors

If requests fail with `unable to get local issuer certificate`, Node doesn't trust the certificate it was sent. Node uses its own built-in list of CA certificates, so update Node first. If that doesn't help, for example behind a company proxy, point Node at the missing CA certificate when you start the app:

```sh
NODE_EXTRA_CA_CERTS=/path/to/ca.pem npm run deploy
```

Node reads this setting at startup, so it has no effect in `.env`. Don't turn certificate checks off with `NODE_TLS_REJECT_UNAUTHORIZED`.

## License

MIT
