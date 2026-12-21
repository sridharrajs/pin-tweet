const { removeTrackers } = require('./url-utils');
const trackers = require('../trackers.json');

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
    [
      'remove every utm_ parameter',
      'https://example.org/?utm_term=a&utm_id=b&utm_source_platform=c&id=1',
      'https://example.org/?id=1',
    ],
    ['ignore capitals in parameter names', 'https://example.org/?UTM_Source=a&FBCLID=b', 'https://example.org'],
    [
      'remove click IDs from ad and social links',
      'https://example.org/post?fbclid=a&gclid=b&msclkid=c&igshid=d',
      'https://example.org/post',
    ],
    [
      'remove the Substack trackers from an email link, including the reader referral code',
      'https://newsletter.pragmaticengineer.com/p/building-a-bare-metal-cloud-provider?utm_source=post-email-title&publication_id=458709&post_id=228357006&utm_campaign=email-post-title&isFreemail=true&r=3bc6z&triedRedirect=true&utm_medium=email',
      'https://newsletter.pragmaticengineer.com/p/building-a-bare-metal-cloud-provider',
    ],
    [
      'keep r and post_id on links that are not from Substack',
      'https://example.org/thread?post_id=42&r=1',
      'https://example.org/thread?post_id=42&r=1',
    ],
  ])('should %s', (_, url, expected) => {
    expect(removeTrackers(url)).toBe(expected);
  });

  it('should throw for something that is not a URL', () => {
    expect(() => removeTrackers('not a url')).toThrow('Invalid URL');
  });

  it('should also remove the trackers listed in rules.json', () => {
    jest.isolateModules(() => {
      jest.doMock('../rules.json', () => ({ text: {}, trackers: ['session'] }));
      const { removeTrackers: withPersonal } = require('./url-utils');
      expect(withPersonal('https://example.org/?session=1&utm_source=x&id=2')).toBe('https://example.org/?id=2');
    });
  });
});

describe('trackers.json', () => {
  const patterns = [...trackers.always, ...trackers.when.flatMap(({ present, remove }) => [present, ...remove])];

  it('should have a list of trackers and a list of conditional rules', () => {
    expect(Array.isArray(trackers.always)).toBe(true);
    expect(Array.isArray(trackers.when)).toBe(true);
    for (const rule of trackers.when) {
      expect(typeof rule.present).toBe('string');
      expect(Array.isArray(rule.remove)).toBe(true);
    }
  });

  it.each(patterns)('should have a valid pattern: %s', (pattern) => {
    expect(() => new RegExp(pattern)).not.toThrow();
  });
});
