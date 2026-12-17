# CLAUDE.md

Guidance for Claude Code when working in this repository.

## What this is

A long-running Node.js process that runs a Telegram bot. The owner sends the bot a message with links in it, and the bot saves each link to [Pinboard](https://pinboard.in) and replies with the result.

There is no database. **Only tell the owner a link was saved once Pinboard has confirmed it.**

## Commands

```sh
npm install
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
```

Run `npm run lint` and `npm test` before every commit. GitHub Actions (`.github/workflows/checks.yml`) runs both on every PR. There is no build step. The app needs Node 26 or later; `.nvmrc` sets it for nvm.

`npm start` and `npm run dev` act on real accounts: they save to Pinboard and reply on Telegram. Don't run them to check a change; write a test with the network calls mocked.

## Layout

- `index.js`: entry point. Checks config, then starts the Telegram bot
- `bin/assert-env.js`: startup checks for `.env`, `rules.json` and required variables
- `service/pinboard-service.js`: `addUrl()`, the single path for saving a link
- `service/tagging-service.js`: works out tags from the rules
- `service/title-service.js`: `fetchTitle()` gets the page title used for a bookmark. Tweets go through X's embed service. Returns an empty string instead of failing
- `service/telegram-bot-service.js`: handles messages. Only `TELEGRAM_USER_NAME` can use the bot
- `utils/`: URL cleaning. Import from `utils`, not the individual files
- `docs/`: sample API payloads and a Pinboard Postman collection

## Configuration

- `.env` holds credentials and `rules.json` holds personal rules. Both are gitignored; never commit them. Update `.env.sample` or `rules.sample.json` when adding a setting.
- `rules.json` has two keys: `trackers` (query parameters to strip from URLs) and `text` (pattern to tag). Patterns are case-insensitive **regular expressions** matched against the title and URL, so `.` matches any character.
- New required variables also go in `ATTRIBUTES` in `bin/assert-env.js`.

## Things to know

- Services read `process.env` when they are first required, so `dotenv` must be loaded before them. Keep the require order in `index.js`.
- Requiring `telegram-bot-service.js` starts polling Telegram immediately. Mock `node-telegram-bot-api` in tests.
- `tagging-service.js` and `utils/url-utils.js` load `rules.json` at require time. Jest is configured to load `rules.sample.json` instead, so changing the sample can break tests.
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
