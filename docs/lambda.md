# Running on AWS Lambda

On Lambda, Telegram sends each message to the bot (a webhook) instead of the bot asking Telegram for new messages. Lambda only runs when a message arrives, so a personal bot fits in the free tier.

You need an AWS account. The [AWS CLI](https://aws.amazon.com/cli/) is only needed to deploy updates from the terminal.

A bot can't be polled while it has a webhook, so to [run the bot locally](../README.md#development) as well, use a second bot.

## 1. Build the package

The package includes your `rules.json`, so create that first:

```sh
npm run package:lambda   # creates pin-tweet.zip
npm run check:lambda     # checks that it starts, without contacting anything
```

You upload this first package by hand. After that, [GitHub can deploy](#deploying-from-github) every change for you.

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

Once [deploying from GitHub](#deploying-from-github) is set up, every push to `master` deploys itself.

To deploy by hand, build the package again, check that it starts, and upload it, in the console or with the AWS CLI:

```sh
npm run package:lambda
npm run check:lambda
aws lambda update-function-code --function-name pin-tweet --zip-file fileb://pin-tweet.zip --query LastUpdateStatus
```

`check:lambda` loads the bot from the zip with fake settings, without contacting anything, and fails if it can't start. The tests can't catch that, because they replace the libraries with fakes. Without `--query`, the AWS CLI prints the function's environment variables, tokens included.

The function URL stays the same, so Telegram doesn't need updating. Changing an environment variable doesn't need a new upload.

## Deploying from GitHub

The **Deploy** workflow (`.github/workflows/deploy.yml`) runs after every push to `master`, so merging a pull request deploys it:

1. runs the lint and tests
2. writes `rules.json` from a secret, builds the package and checks that it starts
3. uploads it to Lambda
4. checks that the function URL answers `401` to a request without the secret

If a step fails, the later ones don't run. A broken package never gets uploaded, so the bot keeps running the last version. The workflow is skipped until the repo variables below are set, so forks don't try to deploy.

GitHub signs in to AWS with a role that it may use only from `master`, and that may only update this function. No AWS keys are stored in GitHub.

### 1. Let GitHub sign in to AWS

Once per AWS account, in **IAM → Identity providers → Add provider**:

| Setting | Value |
|---|---|
| Provider type | OpenID Connect |
| Provider URL | `https://token.actions.githubusercontent.com` |
| Audience | `sts.amazonaws.com` |
| Configure trusted identity propagation | Unticked. It's for staff sign-in services such as Okta, and the template it fills in doesn't fit GitHub |

### 2. Create the deploy role

In **IAM → Roles → Create role**, choose **Custom trust policy** and paste this, with your account ID and GitHub user name:

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Principal": {
        "Federated": "arn:aws:iam::ACCOUNT_ID:oidc-provider/token.actions.githubusercontent.com"
      },
      "Action": "sts:AssumeRoleWithWebIdentity",
      "Condition": {
        "StringEquals": {
          "token.actions.githubusercontent.com:aud": "sts.amazonaws.com",
          "token.actions.githubusercontent.com:sub": "repo:GITHUB_USER/pin-tweet:ref:refs/heads/master"
        }
      }
    }
  ]
}
```

The `sub` line is what limits the role to `master`. Branches and pull requests can't use it.

On the **Add permissions** step, choose **Create inline policy**, switch to JSON, and paste this, with your region and account ID. If your console doesn't offer it there, create the role first, then open it and choose **Add permissions → Create inline policy**.

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Action": ["lambda:UpdateFunctionCode", "lambda:GetFunctionConfiguration", "lambda:GetFunctionUrlConfig"],
      "Resource": "arn:aws:lambda:REGION:ACCOUNT_ID:function:pin-tweet"
    }
  ]
}
```

These let the workflow upload the code, wait for the update to finish and find the function URL. They don't allow reading or changing the environment variables. Don't tick any of the managed policies listed on that step, such as `AdministratorAccess`: the role only needs these three actions.

Leave the permissions boundary off, name the role, for example `pin-tweet-deploy`, and create it. On the review page, check that the trust policy shows your `sub` line.

### 3. Add the settings to GitHub

In the repo's **Settings → Secrets and variables → Actions**:

| Name | Kind | Value |
|---|---|---|
| `AWS_DEPLOY_ROLE_ARN` | Secret | The role's ARN, `arn:aws:iam::ACCOUNT_ID:role/pin-tweet-deploy` |
| `RULES_JSON` | Secret | The whole of your `rules.json` |
| `AWS_REGION` | Variable | The function's region, such as `ap-south-1` |
| `LAMBDA_FUNCTION_NAME` | Variable | `pin-tweet` |

Or with the [GitHub CLI](https://cli.github.com/), from the repo folder:

```sh
gh secret set AWS_DEPLOY_ROLE_ARN --body "arn:aws:iam::ACCOUNT_ID:role/pin-tweet-deploy"
gh secret set RULES_JSON < rules.json
gh variable set AWS_REGION --body REGION
gh variable set LAMBDA_FUNCTION_NAME --body pin-tweet
```

GitHub never shows a secret's value again, not even to you. `gh secret list` shows which ones are set; the first deploy shows whether they're right.

The bot's own settings, such as the tokens, stay in the function's environment variables. The workflow doesn't touch them.

### Changing your tag rules

Your tag rules live in the `RULES_JSON` secret, not in the repo. Edit your local `rules.json`, then replace the secret with it and deploy:

```sh
gh secret set RULES_JSON < rules.json   # replaces the whole secret with the file
gh workflow run deploy.yml              # deploys master with the new rules
gh run watch                            # optional: follow the run
```

Or paste the file into the secret in the repo's settings, then run **Actions → Deploy → Run workflow**.

The secret is replaced as a whole, and GitHub can't show it back. **Your local `rules.json` is the only readable copy**, so keep it, and set the secret from it every time instead of editing the secret on its own. A deploy fails at **Write rules.json** if the file isn't valid JSON, and the bot keeps running the old rules.

The trackers to remove from links are in `trackers.json` in the repo, not in this secret. Changing those is a pull request, and merging it deploys it.

If your `rules.json` still has a `trackers` list from before `trackers.json`, it keeps working: those trackers are removed as well. To keep the list in one place, delete `trackers` from `rules.json`, add any that `trackers.json` lacks to it in a pull request, then update the secret as above.

### When the deploy fails

| Failing step | Cause |
|---|---|
| Write rules.json | The `RULES_JSON` secret is missing or isn't valid JSON |
| `check:lambda` | The package can't start, often because a dependency changed. Nothing was uploaded |
| configure-aws-credentials: `Not authorized to perform sts:AssumeRoleWithWebIdentity` | The trust policy's `sub` doesn't match the repo or branch, or the identity provider is missing |
| Upload to Lambda: `AccessDenied` | The inline policy is missing or names another function or region |
| Check the deployed function | The new version uploaded but doesn't answer `401`. The bot may be down: check the CloudWatch logs, and revert the change on `master` to deploy the previous version |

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
