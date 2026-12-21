# Changelog

## 3.0.0

Breaking changes:
* Needs Node.js 26 or later
* Mastodon and Twitter support are removed. The bot only takes links from Telegram
* Install with `npm ci`: `package-lock.json` is now committed

Changes:
* tech: deploy to Lambda from GitHub on every push to master [#43](https://github.com/sridharrajs/pin-tweet/pull/43)
* build(deps): bump axios from 0.27.2 to 0.34.0 [#41](https://github.com/sridharrajs/pin-tweet/pull/41)
* tech: commit package-lock.json and install with npm ci [#37](https://github.com/sridharrajs/pin-tweet/pull/37)
* tech: add raw/ for pair programming with the AI [#36](https://github.com/sridharrajs/pin-tweet/pull/36)
* feat: add lambda webhook [#35](https://github.com/sridharrajs/pin-tweet/pull/35)
* tech: add biome and github actions [#34](https://github.com/sridharrajs/pin-tweet/pull/34)
* tech: upgrade to node 26 [#33](https://github.com/sridharrajs/pin-tweet/pull/33)
* docs: update README and add workflow to CLAUDE.md [#32](https://github.com/sridharrajs/pin-tweet/pull/32)
* fix(telegram): keep the Pinboard token out of the logs [#31](https://github.com/sridharrajs/pin-tweet/pull/31)
* feat(telegram): save links with their page title [#30](https://github.com/sridharrajs/pin-tweet/pull/30)
* fix: turn TLS certificate checks back on [#29](https://github.com/sridharrajs/pin-tweet/pull/29)
* fix(pinboard): treat a failed save as an error [#28](https://github.com/sridharrajs/pin-tweet/pull/28)
* refactor: remove twitter support [#27](https://github.com/sridharrajs/pin-tweet/pull/27)
* refactor: remove mastodon support [#26](https://github.com/sridharrajs/pin-tweet/pull/26)
* docs: add CLAUDE.md to onboard Claude [#25](https://github.com/sridharrajs/pin-tweet/pull/25)
* tech: using native URL() for setting the URL [#20](https://github.com/sridharrajs/pin-tweet/pull/20)
* fix: cron schedule [#19](https://github.com/sridharrajs/pin-tweet/pull/19)
* tech: upgrade to twitter official npm [#18](https://github.com/sridharrajs/pin-tweet/pull/18)
* tech(trackers): refactor stripping away the tracker from URL [#17](https://github.com/sridharrajs/pin-tweet/pull/17)
* fix: empty [] in ack response [#16](https://github.com/sridharrajs/pin-tweet/pull/16)

## 2.0.0
* refactor: tagging [#14](https://github.com/sridharrajs/pin-tweet/pull/14)

## 1.2.0
* docs: adding changelog.md [#13](https://github.com/sridharrajs/pin-tweet/pull/13)
* feat: add support for mastodon [#12](https://github.com/sridharrajs/pin-tweet/pull/12)

## 1.1.0

* fix(telegram): inform user when bookmarking fails [#11](https://github.com/sridharrajs/pin-tweet/pull/11)
* tech: replace node-fetch with axios [#10](https://github.com/sridharrajs/pin-tweet/pull/10)
* feat(telegram): adding support for posting links directly from telegram to pinboard [#9](https://github.com/sridharrajs/pin-tweet/pull/9)
* feat(normalize-url): using normalize-url to strip tracking codes [#8](https://github.com/sridharrajs/pin-tweet/pull/8)

## 1.0.0

* Base version
