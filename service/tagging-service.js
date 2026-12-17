const { text: textRules } = require('../rules.json');

function getTags({ articleUrl, title }) {
  const tags = [];

  for (const [word, tag] of Object.entries(textRules)) {
    const isUrlMatching = new RegExp(word, 'gi').test(articleUrl);
    const isTitleMatching = new RegExp(word, 'gi').test(title);
    if (isTitleMatching || isUrlMatching) {
      tags.push(tag);
    }
  }

  return tags;
}

module.exports = { getTags };
