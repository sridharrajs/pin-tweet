# CLAUDE.md

Guidance for Claude Code when working in this repository.

## What this is

A long-running Node.js process that saves links to [Pinboard](https://pinboard.in) from three sources:

- **Twitter likes**: polled every 30 minutes, saved, then unliked
- **Mastodon bookmarks**: polled every 30 minutes, saved, then unbookmarked
- **Telegram bot**: links messaged to the bot by the owner, saved straight away

There is no database. Removing the like or bookmark is how an item is marked as done, so **never remove it at the source until Pinboard has confirmed the save**.

## Commands

```sh
npm install
cp rules.sample.json rules.json       # required, even for tests
cp .env.sample .env                   # required to run the app, not for tests

npm test                              # all tests (Jest)
npx jest service/pinboard-service.test.js   # one file
npx jest -t "happy path"              # by test name

npm run dev                           # nodemon
npm start                             # plain node
npm run deploy                        # starts the app under pm2
```

There is no linter, build step or CI. `package.json` targets Node 16.

`npm start` and `npm run dev` act on real accounts: they unlike tweets, remove bookmarks and reply on Telegram. Don't run them to check a change; write a test with the network calls mocked.

## Layout

- `index.js`: entry point. Checks config, schedules the cron job, starts the Telegram bot
- `cli.js`: one-off bulk import. URLs go in the hardcoded `urls` array
- `bin/assert-env.js`: startup checks for `.env`, `rules.json` and required variables
- `service/pinboard-service.js`: `addUrl()`, the single path every source uses to save a link
- `service/tagging-service.js`: works out tags from the rules
- `service/{twitter,mastodon,telegram-bot}-service.js`: one client per source
- `service/crawler-service.js`: fetches page titles, used only by `cli.js`
- `utils/`: URL cleaning, HTML stripping, time formatting. Import from `utils`, not the individual files
- `docs/`: sample API payloads and a Pinboard Postman collection

## Configuration

- `.env` holds credentials and `rules.json` holds personal rules. Both are gitignored; never commit them. Update `.env.sample` or `rules.sample.json` when adding a setting.
- `rules.json` has two keys: `trackers` (query parameters to strip from URLs) and `text` (pattern to tag). Patterns are case-insensitive **regular expressions** matched against the title and URL, so `.` matches any character.
- New required variables also go in `ATTRIBUTES` in `bin/assert-env.js`. Mastodon's are not checked there at present.

## Things to know

- Services read `process.env` when they are first required, so `dotenv` must be loaded before them. Keep the require order in `index.js` and `cli.js`.
- Requiring `telegram-bot-service.js` starts polling Telegram immediately. Mock `node-telegram-bot-api` in tests.
- `tagging-service.js` and `utils/url-utils.js` load `rules.json` at require time. `jest.mock('../utils')` still loads the real module, so it does not avoid this.
- `testEnv.js` sets the fake environment for Jest. Add variables there when a test needs them.
- The Pinboard token is sent in the query string. Don't log request URLs or whole Axios errors, which include it.

## Known issues

Remove entries as they are fixed.

- Pinboard can return HTTP 200 with a failure in `result_code`. `addUrl()` doesn't check it, so a failed save still removes the like or bookmark.
- `pinToots()` doesn't catch a failed `fetchBookmark()`. The unhandled rejection ends the whole process, including when Mastodon isn't configured.
- `index.js` sets `NODE_TLS_REJECT_UNAUTHORIZED = 0`, which turns off certificate checks for every request. Don't copy this pattern.
- `listLikes()` doesn't request `entities` or `author_id`, so tagging by linked URL doesn't run and the author falls back to `twitter`.

## Conventions

- CommonJS, two-space indent, single quotes, semicolons
- Tests sit next to the code as `*.test.js`
- Commit and PR titles look like `fix(telegram): inform user when bookmarking fails`, using `feat`, `fix`, `tech`, `refactor` or `docs`
- PRs are squash-merged into `master`
- Releases are recorded in `changelog.md` with a matching `version` in `package.json`
