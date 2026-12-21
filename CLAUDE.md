# CLAUDE.md

Guidance for Claude Code when working in this repository.

## What this is

A Telegram bot. The owner sends the bot a message with links in it, and the bot saves each link to [Pinboard](https://pinboard.in) and replies with the result. It runs either as a long-running Node.js process that polls Telegram (`index.js`), or on AWS Lambda behind Telegram's webhook (`lambda.js`). Both share the same message handling.

There is no database. **Only tell the owner a link was saved once Pinboard has confirmed it.**

## Commands

```sh
npm ci                                # installs the exact versions in package-lock.json
cp rules.sample.json rules.json       # required to run the app, not for tests
cp .env.sample .env                   # required to run the app, not for tests

npm test                              # all tests (Jest)
npx jest service/pinboard-service.test.js   # one file
npx jest -t "happy path"              # by test name

npm run lint                          # Biome: lint and formatting
npm run lint:fix                      # apply safe fixes and format

npm run dev                           # nodemon
npm start                             # plain node
npm run deploy                        # starts the app under pm2
npm run package:lambda                # builds pin-tweet.zip for Lambda
npm run check:lambda                  # checks the zip starts, with fake settings and no network
```

Run `npm run lint` and `npm test` before every commit. GitHub Actions (`.github/workflows/checks.yml`) runs both on every PR. `.github/workflows/deploy.yml` deploys every push to `master` to Lambda, so merging a PR puts it in production. There is no build step. The app needs Node 26 or later; `.nvmrc` sets it for nvm.

`npm start` and `npm run dev` act on real accounts: they save to Pinboard and reply on Telegram. Don't run them to check a change; write a test with the network calls mocked.

## Layout

- `index.js`: entry point for polling. Checks config, then starts polling Telegram
- `lambda.js`: entry point for Lambda. Checks the webhook secret, then passes the update on. Always returns 200 once the update is handled, because Telegram resends updates that get an error
- `bin/assert-env.js`: startup checks for `.env`, `rules.json` and required variables
- `bin/package-lambda.sh`: builds the Lambda zip with `rules.json`, `trackers.json` and production dependencies
- `bin/check-lambda-package.sh`: loads `lambda.js` from the zip with fake settings and expects a `401`. The tests mock `node-telegram-bot-api` and `axios`, so this is what catches a dependency upgrade that breaks startup
- `service/pinboard-service.js`: `addUrl()`, the single path for saving a link
- `service/tagging-service.js`: works out tags from the rules
- `service/title-service.js`: `fetchTitle()` gets the page title used for a bookmark. Tweets go through X's embed service. Returns an empty string instead of failing
- `service/telegram-bot-service.js`: handles messages. `handleMessage()` is shared by polling (`listen()`) and the webhook (`handleUpdate()`), and resolves only once every reply is sent, because Lambda freezes after returning. Only `TELEGRAM_USER_NAME` can use the bot
- `utils/`: URL cleaning with the rules in `trackers.json`. Import from `utils`, not the individual files
- `docs/`: `lambda.md` (setting up and deploying on Lambda), sample API payloads and a Pinboard Postman collection. Keep `lambda.md` in step with `lambda.js`, the `bin/` Lambda scripts and `deploy.yml`

## Configuration

- `.env` holds credentials and `rules.json` holds personal rules. Both are gitignored; never commit them. Update `.env.sample` or `rules.sample.json` when adding a setting.
- `rules.json` holds `text` (pattern to tag). Patterns are case-insensitive **regular expressions** matched against the title and URL, so `.` matches any character. An old `trackers` list in it is still honoured.
- `trackers.json` is committed: tracker names aren't personal, and a PR is how the list gets updated. `always` lists parameters removed from every link; `when` removes `remove` only from links with a parameter matching `present`, for names that are trackers on one site but meaningful elsewhere, such as Substack's `r`. Each entry is a case-insensitive regex for the **whole** parameter name. Add a test in `utils/url-utils.test.js` with a real URL when adding a tracker.
- New required variables also go in `ATTRIBUTES` in `bin/assert-env.js`.
- On Lambda, `rules.json` is built into the package. The Deploy workflow writes it from the `RULES_JSON` secret, so changing `rules.sample.json` or a local `rules.json` doesn't change production. Only the owner updates it, with `gh secret set RULES_JSON < rules.json` and then `gh workflow run deploy.yml`. Secrets can't be read back, and the owner's local `rules.json` is the only copy, so never overwrite the secret from anything else, such as the sample. Tracker changes go in `trackers.json` through a PR instead.
- `raw/` is where the owner drops screenshots and notes for the AI to look at. Everything in it except `.gitkeep` is gitignored. Screenshots can show account details: never commit them or copy them elsewhere.

## Things to know

- Services read `process.env` when they are first required, so `dotenv` must be loaded before them. Keep the require order in `index.js`.
- Requiring `telegram-bot-service.js` creates the bot but doesn't poll; `listen()` starts polling. Still mock `node-telegram-bot-api` in tests.
- Lambda doesn't read `.env`; its settings are the function's environment variables. `lambda.js` throws at startup instead of calling `process.exit`.
- AWS CLI calls on the function, such as `update-function-code`, print its environment variables, tokens included. In workflows, always limit the output with `--query`, because the logs of a public repo are public.
- A bot can't poll while it has a webhook set (Telegram answers `409 Conflict`), so local runs need a separate test bot.
- `tagging-service.js` and `utils/url-utils.js` load `rules.json` at require time. Jest is configured to load `rules.sample.json` instead, so changing the sample can break tests. `trackers.json` isn't mapped: the tests use the real list.
- `package-lock.json` is committed. Use `npm install <package>` to add or update a dependency, and commit the lock file with `package.json`. CI and `npm run package:lambda` use `npm ci`, which fails if the two don't match.
- `testEnv.js` sets the fake environment for Jest. Add variables there when a test needs them.
- The Pinboard token is sent in the query string. Don't log request URLs or whole Axios errors, which include it.

## Workflow

Work on one change at a time:

1. Create a new branch from the latest `master`. Never commit to `master` directly.
2. Open a PR and stop. The owner reviews and merges it.
3. After the merge, make sure the branch is deleted and update `master`.
4. Only then start the next change.

Documentation goes in one of two places:

- **Docs for a code change**, such as `README.md` or `CLAUDE.md` lines it makes wrong, go in the same PR as the code.
- **General docs** not tied to a code change collect on the `docs` branch. Don't open a PR from `docs` until the owner asks for it.

## Conventions

- CommonJS. Biome handles formatting (`biome.json`)
- Tests sit next to the code as `*.test.js`
- Commit and PR titles look like `fix(telegram): inform user when bookmarking fails`, using `feat`, `fix`, `tech`, `refactor` or `docs`
- PRs are squash-merged into `master`
- Releases are recorded in `changelog.md` with a matching `version` in `package.json`
