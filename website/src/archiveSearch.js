// Match both repository slugs and the words people see in the archive.
export function normalize(text) {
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

// The words of an indexed entry that its visible description lacks. The page carries
// only these (data-search); the browser adds the description back from the row itself.
export function extraWords({ searchText, description }) {
  const shown = new Set(normalize(description || '').split(/\s+/))
  return [...new Set(searchText.split(/\s+/))].filter(word => !shown.has(word)).join(' ')
}

export function archiveStatus(projects, count) {
  const label = projects ? 'project' : 'contribution'
  if (!count) return `No matching ${label}s. Try another search.`
  return `${count} ${label}${count === 1 ? '' : 's'}. ${projects ? 'Use ↗ to open a project directly.' : 'Use ↗ to view the changes on GitHub.'}`
}
