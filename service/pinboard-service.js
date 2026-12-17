const axios = require('axios');

const { getTags } = require('./tagging-service');
const { removeTrackers } = require('../utils');

const { PINBOARD_API_TOKEN } = process.env;

const getAddBookmarkEndpoint = ({ articleUrl, title }) => {
  const addBookmarkEndpoint = new URL('https://api.pinboard.in/v1/posts/add');
  addBookmarkEndpoint.searchParams.set('format', 'json');
  addBookmarkEndpoint.searchParams.set('auth_token', PINBOARD_API_TOKEN);
  addBookmarkEndpoint.searchParams.set('url', removeTrackers(articleUrl));
  addBookmarkEndpoint.searchParams.set('description', title);

  const tags = getTags({ articleUrl, title });
  tags.length > 0 && addBookmarkEndpoint.searchParams.set('tags', tags);

  return addBookmarkEndpoint.toString();
};

/**
 * Ref https://pinboard.in/api#posts_add
 * @param articleUrl
 * @param title
 * @returns {Promise<Response>}
 */

function addUrl({ articleUrl, title }) {
  const addBookmarkEndpoint = getAddBookmarkEndpoint({ articleUrl, title });

  return axios.post(addBookmarkEndpoint.toString()).then((res) => {
    // Pinboard can return HTTP 200 for a save that failed
    const { result_code: resultCode } = res.data;
    if (resultCode !== 'done') {
      throw new Error(`Pinboard did not save the link: ${resultCode}`);
    }
    return { ...res.data };
  });
}

module.exports = {
  addUrl,
  getAddBookmarkEndpoint,
};
