const axios = require('axios');
const { addUrl, getAddBookmarkEndpoint } = require('./pinboard-service');
const { removeTrackers } = require('../utils');

jest.mock('axios');
jest.mock('../utils');

const articleURL = 'https://example.org';

describe('getAddBookmarkEndpoint()', () => {
  it('should return full URL for happy path', () => {
    const title = 'sample';
    removeTrackers.mockReturnValueOnce(articleURL);
    const addBookmarkEndpoint = getAddBookmarkEndpoint({ articleURL, title });
    const encodedURIArticleURL = encodeURIComponent(articleURL);
    expect(addBookmarkEndpoint).toEqual(
      `https://api.pinboard.in/v1/posts/add?format=json&auth_token=PINBOARD_TOKEN_HERE&url=${encodedURIArticleURL}&description=${title}`,
    );
  });
  it('should return URL with tags if applicable', () => {
    removeTrackers.mockReturnValueOnce(articleURL);
    const title = 'some javascript article';
    const addBookmarkEndpoint = getAddBookmarkEndpoint({ articleURL, title });
    const queryParams = [
      'format=json',
      `auth_token=PINBOARD_TOKEN_HERE`,
      `url=${encodeURIComponent(articleURL)}`,
      `description=some+javascript+article`,
      `tags=js`,
    ];
    expect(addBookmarkEndpoint).toEqual(`https://api.pinboard.in/v1/posts/add?${queryParams.join('&')}`);
  });
});

describe('addUrl()', () => {
  beforeEach(() => {
    removeTrackers.mockReturnValueOnce(articleURL);
  });

  it('should resolve when Pinboard confirms the save', async () => {
    axios.post.mockResolvedValueOnce({ status: 200, data: { result_code: 'done' } });
    await expect(addUrl({ articleUrl: articleURL, title: 'sample' })).resolves.toEqual({ result_code: 'done' });
  });

  it('should reject when Pinboard returns 200 with a failure', async () => {
    axios.post.mockResolvedValueOnce({ status: 200, data: { result_code: 'something went wrong' } });
    await expect(addUrl({ articleUrl: articleURL, title: 'sample' })).rejects.toThrow('something went wrong');
  });
});
