const axios = require('axios');
const { fetchTitle } = require('./title-service');

jest.mock('axios');

const page = (data, contentType = 'text/html; charset=utf-8') => ({ data, headers: { 'content-type': contentType } });

describe('fetchTitle()', () => {
  beforeEach(() => {
    axios.get.mockReset();
    jest.spyOn(console, 'log').mockImplementation(() => {});
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('should return the page title with entities decoded and spaces tidied', async () => {
    axios.get.mockResolvedValueOnce(
      page('<head><title>\n Tom &amp;  Jerry </title></head><svg><title>icon</title></svg>'),
    );
    expect(await fetchTitle('https://example.org')).toBe('Tom & Jerry');
  });

  it('should use og:title when there is no title', async () => {
    axios.get.mockResolvedValueOnce(page('<head><meta property="og:title" content="From og"></head>'));
    expect(await fetchTitle('https://example.org')).toBe('From og');
  });

  it('should add a scheme when the link has none', async () => {
    axios.get.mockResolvedValueOnce(page('<title>Example</title>'));
    await fetchTitle('example.org');
    expect(axios.get.mock.calls[0][0]).toBe('http://example.org');
  });

  it('should shorten a title that is too long for Pinboard', async () => {
    axios.get.mockResolvedValueOnce(page(`<title>${'a'.repeat(300)}</title>`));
    expect(await fetchTitle('https://example.org')).toBe(`${'a'.repeat(254)}…`);
  });

  it.each([
    ['the page has no title', () => Promise.resolve(page('<p>hello</p>'))],
    ['the link is not a page', () => Promise.resolve(page('%PDF <title>x</title>', 'application/pdf'))],
    ['the request fails', () => Promise.reject(new Error('timeout'))],
  ])('should return an empty string when %s', async (_, response) => {
    axios.get.mockImplementationOnce(response);
    expect(await fetchTitle('https://example.org')).toBe('');
  });

  it.each(['https://x.com/NASA/status/1?s=20', 'https://twitter.com/NASA/status/1'])(
    'should use the author and text for the tweet %s',
    async (url) => {
      axios.get.mockResolvedValueOnce({
        data: {
          author_name: 'NASA',
          html: '<blockquote class="twitter-tweet"><p>Hello<br>Moon &amp; Mars</p>&mdash; NASA (@NASA)</blockquote>',
        },
      });
      expect(await fetchTitle(url)).toBe('NASA: Hello Moon & Mars');
      expect(axios.get.mock.calls[0][0]).toBe('https://publish.x.com/oembed');
      expect(axios.get.mock.calls[0][1].params.url).toBe(url);
    },
  );
});
