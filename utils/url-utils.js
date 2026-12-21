const normalizeUrl = require('normalize-url');

const { always = [], when = [] } = require('../trackers.json');
// trackers in rules.json are still removed, for rules written before trackers.json
const { trackers: personal = [] } = require('../rules.json');

// Each entry is a case-insensitive regular expression for the whole parameter name,
// so "ref" doesn't match "preference" and "utm_.*" matches every utm_ parameter
function toPattern(name) {
  return new RegExp(`^(?:${name})$`, 'i');
}

const alwaysRemove = [...always, ...personal].map(toPattern);
const conditionalRules = when.map(({ present, remove }) => ({
  present: toPattern(present),
  remove: remove.map(toPattern),
}));

function removeTrackers(url) {
  const normalized = normalizeUrl(url, { stripHash: true, removeQueryParameters: [] });

  // checked before anything is removed, because the parameter that shows the kind of link,
  // such as Substack's publication_id, can be a tracker itself
  const names = [...new URL(normalized).searchParams.keys()];
  const remove = [...alwaysRemove];
  for (const rule of conditionalRules) {
    if (names.some((name) => rule.present.test(name))) {
      remove.push(...rule.remove);
    }
  }

  return normalizeUrl(normalized, { stripHash: true, removeQueryParameters: remove });
}

module.exports = {
  removeTrackers,
};
