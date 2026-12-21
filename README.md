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

Lambda only runs when a message arrives, so a personal bot fits in the free tier. You need an AWS account; the [AWS CLI](https://aws.amazon.com/cli/) is only needed to deploy updates from the terminal.

#### 1. Build the package

The package includes your `rules.json`, so create that first:

```sh
npm run package:lambda   # creates pin-tweet.zip
```

#### 2. Create the function

In the Lambda console, choose **Create an Event Function**, not a Web Function or a microVM.

| Setting | Value |
|---|---|
| Function name | `pin-tweet` |
| Runtime source | AWS-managed runtimes |
| Runtime | Node.js 26.x. See [Lambda's runtimes page](https://docs.aws.amazon.com/lambda/latest/dg/lambda-runtimes.html) for whether it's out of preview |
| Durable execution, EC2 capacity provider | Off |

Under **Additional settings**:

| Setting | Value |
|---|---|
| ARM64 architecture | On. It's cheaper, and the bot has no native code |
| Function URL | On, with auth type `NONE`. Telegram can't sign requests for AWS, so the function checks your secret instead. Leave CORS off |
| Tenant isolation mode | Off. It can't be changed after the function is created |
| Everything else | Off. A VPC would cut the function off from the internet unless you add a NAT gateway |

Then choose **Create Event Function**. The function overview shows its **Function URL**.

#### 3. Upload the code and settings

The new function runs a sample `index.mjs`. Replace it and change the settings:

1. **Code → Update → Upload .zip file**, and choose `pin-tweet.zip`.
2. **Runtime settings → Edit**: set the handler to `lambda.handler`. The default, `index.handler`, points at the sample.
3. **Configuration → General configuration → Edit**: set the timeout to 30 seconds. The default of 3 seconds is too short, because looking up a page's title can take up to 10.
4. **Configuration → Environment variables → Edit**: add `PINBOARD_API_TOKEN`, `TELEGRAM_BOT_TOKEN`, `TELEGRAM_USER_NAME` and `TELEGRAM_WEBHOOK_SECRET`. Lambda doesn't read `.env`.

Nobody gives you `TELEGRAM_WEBHOOK_SECRET`: make one up and keep it like a password. Telegram allows letters, numbers, `_` and `-`, up to 256 characters:

```sh
openssl rand -hex 32
```

#### 4. Check the function

With `FUNCTION_URL` and `TELEGRAM_WEBHOOK_SECRET` set in your shell:

```sh
curl -i -X POST "$FUNCTION_URL"
```

| Reply | Meaning |
|---|---|
| `401 Unauthorized` | Working: the bot loaded and refused a request without the secret |
| `502 Bad Gateway` | The bot didn't start. Usually a missing environment variable or the wrong handler. **Monitor → View CloudWatch logs** says which |
| `Hello from Lambda!` | The sample code is still running. Upload the zip again |

Then check that your secret is accepted. This update has no message, so nothing is saved or sent:

```sh
curl -i -X POST "$FUNCTION_URL" \
  -H "X-Telegram-Bot-Api-Secret-Token: $TELEGRAM_WEBHOOK_SECRET" \
  -H 'Content-Type: application/json' \
  -d '{"update_id":1}'
```

It should reply `200 OK`. `401` means the secret doesn't match the function's environment variable.

#### 5. Connect Telegram

Tell Telegram to send messages to the function URL, with the same secret:

```sh
curl "https://api.telegram.org/bot$TELEGRAM_BOT_TOKEN/setWebhook" \
  --data-urlencode "url=$FUNCTION_URL" \
  --data-urlencode "secret_token=$TELEGRAM_WEBHOOK_SECRET" \
  --data-urlencode 'allowed_updates=["message"]'
```

Telegram replies `"Webhook was set"`. Send the bot a link to try it.

From now on this bot can't be polled, so `npm run dev` with its token fails with `409 Conflict`. Use a [second bot](#development) for running locally. To go back to running on a server, call `deleteWebhook` in place of `setWebhook`.

#### Deploying a change

To deploy new code or new rules, build the package again and upload it, in the console or with the AWS CLI:

```sh
npm run package:lambda
aws lambda update-function-code --function-name pin-tweet --zip-file fileb://pin-tweet.zip
```

The function URL stays the same, so Telegram doesn't need updating. Changing an environment variable doesn't need a new upload.

#### When the bot doesn't reply

`getWebhookInfo` shows Telegram's last error:

```sh
curl "https://api.telegram.org/bot$TELEGRAM_BOT_TOKEN/getWebhookInfo"
```

| `last_error_message` | Cause |
|---|---|
| `401 Unauthorized` | The `secret_token` given to `setWebhook` doesn't match the function's `TELEGRAM_WEBHOOK_SECRET` |
| A timeout | The function's timeout is still 3 seconds |
| `502 Bad Gateway` | The bot didn't start. See the CloudWatch logs |
| Nothing | Telegram delivered the message. The CloudWatch logs show `Failed to save …` or `Failed to reply …` with the reason |

The function replies `200` even when saving fails, because Telegram resends any message that gets an error, which would save it again. You still get `Failed ❌` in the chat.

### Certificate errors

If requests fail with `unable to get local issuer certificate`, Node doesn't trust the certificate it was sent. Node uses its own built-in list of CA certificates, so update Node first. If that doesn't help, for example behind a company proxy, point Node at the missing CA certificate when you start the app:

```sh
NODE_EXTRA_CA_CERTS=/path/to/ca.pem npm run deploy
```

Node reads this setting at startup, so it has no effect in `.env`. Don't turn certificate checks off with `NODE_TLS_REJECT_UNAUTHORIZED`.

## License

MIT
