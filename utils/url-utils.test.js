const { removeTrackers } = require('./url-utils');

describe('removeTrackers()', () => {
  it.each([
    [
      'remove trackers and keep other parameters',
      'https://example.org/?utm_source=x&id=1&ref=y',
      'https://example.org/?id=1',
    ],
    ['remove the hash', 'https://example.org/page#top', 'https://example.org/page'],
    ['keep https and the path', 'https://example.org/a/B', 'https://example.org/a/B'],
    ['add a scheme when there is none', 'example.org/page', 'http://example.org/page'],
    [
      'keep parameters that only contain a tracker name',
      'https://example.org/?preference=1',
      'https://example.org/?preference=1',
    ],
  ])('should %s', (_, url, expected) => {
    expect(removeTrackers(url)).toBe(expected);
  });

  it('should throw for something that is not a URL', () => {
    expect(() => removeTrackers('not a url')).toThrow('Invalid URL');
  });
});
