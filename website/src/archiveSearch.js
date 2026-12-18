// Match both repository slugs and the words people see in the archive.
function normalize(text) {
  return text.toLowerCase().replace(/[-_/]+/g, ' ').trim()
}

export function filterGroups(groups, query) {
  const search = normalize(query)
  if (!search) return groups
  const terms = search.split(/\s+/)
  return groups.map(group => ({
    ...group,
    items: group.items.filter(item => terms.every(term => item.searchText.includes(term))),
  })).filter(group => group.items.length)
}

export function indexGroup(group, displayName, keywords = {}) {
  return {
    ...group,
    items: group.items.map(item => ({
      ...item,
      searchText: normalize([
        group.name, item.name, displayName(item.name), item.description, item.status,
        item.url?.match(/^https:\/\/github\.com\/([^/]+\/[^/?#]+)/i)?.[1],
        keywords[item.name],
      ].join(' ')),
    })),
  }
}
