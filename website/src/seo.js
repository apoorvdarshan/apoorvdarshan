export const SITE_URL = 'https://apoorvdarshan.com'
export const JOB_TITLE = 'Agentic Engineer'
export const SOCIAL_IMAGE = `${SITE_URL}/apoorv-darshan-social.png?v=m87`
export const SOCIAL_IMAGE_ALT = 'Apoorv Darshan — Agentic Engineer · Open Source. The first image of M87*, released in 2019 by the EHT Collaboration.'

export const SEO_BY_PATH = {
  '/': {
    title: `Apoorv Darshan — ${JOB_TITLE}`,
    description: 'Apoorv Darshan is an agentic engineer based in Delhi. He builds AI agents, mobile apps, web tools, browser extensions, and open-source software.',
  },
  '/experience': {
    title: 'Experience — Apoorv Darshan',
    description: 'Explore Apoorv Darshan’s experience across full-stack development, AI training, mobile products, browser extensions, and content creation.',
  },
  '/education': {
    title: 'Education — Apoorv Darshan',
    description: 'Apoorv Darshan’s education in computer science, engineering, mathematics, and competitive examination preparation.',
  },
  '/projects': {
    title: 'Projects — Apoorv Darshan',
    description: 'Apps, AI experiments, developer tools, browser extensions, and independent software projects built by Apoorv Darshan.',
  },
  '/open-source': {
    title: 'Open Source — Apoorv Darshan',
    description: 'Open-source contributions by Apoorv Darshan across TensorFlow, Kubernetes, Flutter, freeCodeCamp, and other software communities.',
  },
}

export const SOCIAL_PROFILES = [
  'https://github.com/apoorvdarshan',
  'https://www.linkedin.com/in/apoorvdarshan/',
  'https://x.com/apoorvdarshan',
  'https://www.youtube.com/@apoorvdarshan',
  'https://www.upwork.com/freelancers/apoorvdarshan',
  'https://contra.com/apoorvxi',
  'https://www.producthunt.com/@apoorvdarshan',
  'https://gitlab.com/apoorvdarshan',
  'https://orcid.org/0009-0006-8989-0151',
  'https://www.credly.com/users/apoorvdarshan',
  'https://news.ycombinator.com/user?id=apoorvdarshan',
  'https://apoorvdarshan.medium.com',
  'https://bsky.app/profile/apoorvdarshan.com',
  'https://mastodon.social/@apoorvcodes',
  'https://dev.to/apoorvdarshan',
  'https://www.indiehackers.com/apoorvdarshan',
  'https://apoorvdarshan.itch.io/',
  'https://rive.app/realm?creator=apoorvdarshan',
  'https://www.twitch.tv/apoorvv',
  'https://www.instagram.com/apoorvxi',
]

export function canonicalUrl(path) {
  return path === '/' ? `${SITE_URL}/` : `${SITE_URL}${path}`
}

export function structuredData(path) {
  const page = SEO_BY_PATH[path] || SEO_BY_PATH['/']
  const url = canonicalUrl(path)
  const personId = `${SITE_URL}/#person`

  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Person',
        '@id': personId,
        name: 'Apoorv Darshan',
        givenName: 'Apoorv',
        familyName: 'Darshan',
        url: `${SITE_URL}/`,
        image: `${SITE_URL}/android-chrome-512x512.png?v=m87`,
        email: 'mailto:ad13dtu@gmail.com',
        address: { '@type': 'PostalAddress', addressLocality: 'Delhi', addressCountry: 'IN' },
        jobTitle: JOB_TITLE,
        knowsAbout: ['Artificial intelligence', 'Open-source software', 'Web development', 'iOS development', 'Android development', 'Browser extensions'],
        sameAs: SOCIAL_PROFILES,
      },
      {
        '@type': path === '/' ? 'ProfilePage' : 'WebPage',
        '@id': `${url}#webpage`,
        url,
        name: page.title,
        description: page.description,
        inLanguage: 'en',
        isPartOf: { '@id': `${SITE_URL}/#website` },
        about: { '@id': personId },
        mainEntity: { '@id': personId },
      },
      {
        '@type': 'WebSite',
        '@id': `${SITE_URL}/#website`,
        url: `${SITE_URL}/`,
        name: 'Apoorv Darshan',
        description: SEO_BY_PATH['/'].description,
        inLanguage: 'en',
        publisher: { '@id': personId },
      },
    ],
  }
}
