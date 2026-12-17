const { getTags } = require('./tagging-service');

const articleUrl = 'https://example.org';

describe('getTags()', () => {
  it.each([
    ['match the title', { articleUrl, title: 'Learn javascript' }, ['js']],
    ['match the URL', { articleUrl: 'https://www.youtube.com/watch?v=1', title: 'A talk' }, ['video']],
    ['ignore case', { articleUrl, title: 'GraphQL basics' }, ['graphql']],
    ['return every matching tag', { articleUrl, title: 'react and graphql' }, ['react', 'graphql']],
    ['tag once when both title and URL match', { articleUrl: 'https://graphql.org', title: 'graphql' }, ['graphql']],
    ['return nothing when no rule matches', { articleUrl, title: 'Gardening' }, []],
  ])('should %s', (_, article, expected) => {
    expect(getTags(article)).toEqual(expected);
  });
});
