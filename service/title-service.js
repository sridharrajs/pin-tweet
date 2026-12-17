const axios = require('axios');
const cheerio = require('cheerio');

const TIMEOUT_MS = 10 * 1000;
const MAX_PAGE_BYTES = 5 * 1024 * 1024;
// Pinboard's limit for a bookmark title
const MAX_TITLE_LENGTH = 255;

const TWEET_URL = /^https?:\/\/(www\.|mobile\.)?(twitter|x)\.com\/[^/]+\/status\/\d+/i;

function cleanTitle(title = '') {
  const characters = Array.from(title.replace(/\s+/g, ' ').trim());
  if (characters.length > MAX_TITLE_LENGTH) {
    return `${characters.slice(0, MAX_TITLE_LENGTH - 1).join('')}…`;
  }
  return characters.join('');
}

async function get(url, options = {}) {
  // axios' own timeout doesn't cover a page that keeps sending data slowly
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    return await axios.get(url, {
      headers: { 'User-Agent': 'Mozilla/5.0 (compatible; pin-tweet; +https://github.com/sridharrajs/pin-tweet)' },
      maxContentLength: MAX_PAGE_BYTES,
      signal: controller.signal,
      ...options,
    });
  } finally {
    clearTimeout(timer);
  }
}

// X pages have no useful title without JavaScript, so ask its embed service
// Ref https://docs.x.com/x-for-websites/oembed-api
async function fetchTweetTitle(url) {
  const { data } = await get('https://publish.x.com/oembed', { params: { url, omit_script: true } });
  const $ = cheerio.load(data.html);
  $('br').replaceWith(' ');
  const text = $('blockquote > p').text().trim();
  return text ? `${data.author_name}: ${text}` : `Tweet by ${data.author_name}`;
}

async function fetchPageTitle(url) {
  const { data, headers } = await get(url, { responseType: 'text' });
  if (!/html/i.test(headers['content-type'])) {
    return '';
  }
  const $ = cheerio.load(data);
  return $('head > title').first().text().trim() || $('meta[property="og:title"]').attr('content');
}

/**
 * Never rejects, so that a page without a title can still be saved
 * @param {string} link
 * @returns {Promise<string>} empty when there is no title
 */
async function fetchTitle(link) {
  // Telegram also detects links without a scheme, such as example.org
  const url = /^https?:\/\//i.test(link) ? link : `http://${link}`;
  try {
    const title = TWEET_URL.test(url) ? await fetchTweetTitle(url) : await fetchPageTitle(url);
    return cleanTitle(title);
  } catch (e) {
    console.log(`No title for ${url}: ${e.message}`);
    return '';
  }
}

module.exports = { fetchTitle };
