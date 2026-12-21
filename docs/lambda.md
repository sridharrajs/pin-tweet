# Running on AWS Lambda

On Lambda, Telegram sends each message to the bot (a webhook) instead of the bot asking Telegram for new messages. Lambda only runs when a message arrives, so a personal bot fits in the free tier.

You need an AWS account. The [AWS CLI](https://aws.amazon.com/cli/) is only needed to deploy updates from the terminal.

A bot can't be polled while it has a webhook, so to [run the bot locally](../README.md#development) as well, use a second bot.

## 1. Build the package

The package includes your `rules.json`, so create that first:

```sh
npm run package:lambda   # creates pin-tweet.zip
```

## 2. Create the function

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

## 3. Upload the code and settings

The new function runs a sample `index.mjs`. Replace it and change the settings:

1. **Code → Update → Upload .zip file**, and choose `pin-tweet.zip`.
2. **Runtime settings → Edit**: set the handler to `lambda.handler`. The default, `index.handler`, points at the sample.
3. **Configuration → General configuration → Edit**: set the timeout to 30 seconds. The default of 3 seconds is too short, because looking up a page's title can take up to 10.
4. **Configuration → Environment variables → Edit**: add `PINBOARD_API_TOKEN`, `TELEGRAM_BOT_TOKEN`, `TELEGRAM_USER_NAME` and `TELEGRAM_WEBHOOK_SECRET`. Lambda doesn't read `.env`.

Nobody gives you `TELEGRAM_WEBHOOK_SECRET`: make one up and keep it like a password. Telegram allows letters, numbers, `_` and `-`, up to 256 characters:

```sh
openssl rand -hex 32
```

## 4. Check the function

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

## 5. Connect Telegram

Tell Telegram to send messages to the function URL, with the same secret:

```sh
curl "https://api.telegram.org/bot$TELEGRAM_BOT_TOKEN/setWebhook" \
  --data-urlencode "url=$FUNCTION_URL" \
  --data-urlencode "secret_token=$TELEGRAM_WEBHOOK_SECRET" \
  --data-urlencode 'allowed_updates=["message"]'
```

Telegram replies `"Webhook was set"`. Send the bot a link to try it.

From now on this bot can't be polled, so `npm run dev` with its token fails with `409 Conflict`. To go back to running on a server, call `deleteWebhook` in place of `setWebhook`.

## Deploying a change

To deploy new code or new rules, build the package again and upload it, in the console or with the AWS CLI:

```sh
npm run package:lambda
aws lambda update-function-code --function-name pin-tweet --zip-file fileb://pin-tweet.zip
```

The function URL stays the same, so Telegram doesn't need updating. Changing an environment variable doesn't need a new upload.

## When the bot doesn't reply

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
