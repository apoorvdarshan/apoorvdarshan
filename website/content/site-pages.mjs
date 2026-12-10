// Hand-written pages: hiring, about and contact. Project, open-source and Omi
// pages are generated from the JSON files beside this module.
//
// Every claim here must be backed by a project in the profile README. `proof`
// and `related` hold project names exactly as they appear there; names without
// a project page are skipped at build time.

export const CONTENT_UPDATED = '2026-12-07'

export const CONTACT = {
  email: 'apoorv@fud-ai.app',
  booking: 'https://cal.com/apoorvdarshan',
  github: 'https://github.com/apoorvdarshan',
  linkedin: 'https://www.linkedin.com/in/apoorvdarshan/',
  upwork: 'https://www.upwork.com/freelancers/apoorvdarshan',
}

// README section name → hub page. Order follows the README.
export const CATEGORIES = [
  { section: 'Mobile Apps', slug: 'mobile-apps', title: 'Mobile apps', intro: 'iOS and Android apps Apoorv Darshan has built and shipped to the App Store and Google Play, most of them open source.' },
  { section: 'Games', slug: 'games', title: 'Games', intro: 'Games designed and built by Apoorv Darshan, from a pixel-art deep-sea dive to a first-person horror game on a night bus.' },
  { section: 'Chrome Extensions', slug: 'chrome-extensions', title: 'Chrome extensions', intro: 'Browser extensions by Apoorv Darshan for X, YouTube, Netflix and Prime Video.' },
  { section: 'AI & Agents', slug: 'ai-agents', title: 'AI and agent tooling', intro: 'MCP servers, plugins and automation Apoorv Darshan has built for coding agents such as Claude Code, Codex and OpenCode.' },
  { section: 'Apps & Utilities', slug: 'apps-utilities', title: 'Apps and utilities', intro: 'Native Mac apps, release tooling and small utilities by Apoorv Darshan.' },
  { section: 'Web Apps & Tools', slug: 'web-apps', title: 'Web apps and tools', intro: 'Web apps and developer tools built by Apoorv Darshan.' },
  { section: 'Creative, 3D & Vision', slug: 'creative-3d-vision', title: 'Creative, 3D and vision', intro: 'Scripted Blender scenes and computer-vision experiments by Apoorv Darshan.' },
  { section: 'Experiments & Fun', slug: 'experiments', title: 'Experiments', intro: 'Small experiments and toy interfaces by Apoorv Darshan.' },
]

export const HIRE_HUB = {
  path: '/hire',
  title: 'Hire Apoorv Darshan',
  metaTitle: 'Hire Apoorv Darshan — iOS, Android and AI App Developer',
  description: 'Hire Apoorv Darshan for iOS, Android, AI and Mac app development. Remote, contract or long-term, with shipped apps and merged open-source work as proof.',
  lede: 'I build and ship apps on my own, from the first screen to the App Store and Google Play. I take contract and long-term remote work.',
  paragraphs: [
    'My main product is Fud AI, an open-source AI calorie tracker with native apps on iOS and Android. Around it I have built the pieces a real product needs: a backend, tests that run in CI, and a release pipeline that ships my apps to both stores.',
    'I work remotely from India and I am comfortable being judged on a paid trial or a small first project. Everything below links to something I have shipped, so you can check the work before you write to me.',
  ],
}

export const HIRE_PAGES = [
  {
    slug: 'ios-developer',
    title: 'iOS developer',
    metaTitle: 'Hire an iOS Developer — Apoorv Darshan',
    description: 'Hire Apoorv Darshan to build or fix a native iOS app in Swift and SwiftUI. Shipped App Store apps, in-app purchases, tests and automated releases.',
    lede: 'I build native iOS apps in Swift and SwiftUI and take them through App Store review.',
    paragraphs: [
      'I have shipped several of my own apps to the App Store, including Fud AI, Verceltics and Scowld. They cover the things client apps usually need: sign-in, subscriptions and in-app purchases, camera and microphone input, on-device storage, localisation, and iPad layouts.',
      'I can start a new app, take over an existing codebase, or fix a specific problem such as a crash, a rejected review, or a release process that keeps breaking.',
    ],
    services: [
      'New iPhone and iPad apps in SwiftUI',
      'Features added to an existing Swift or SwiftUI codebase',
      'In-app purchases and subscriptions, including RevenueCat',
      'App Store submission, metadata, screenshots and review fixes',
      'Unit and UI tests that run on every pull request',
      'Automated builds and releases with GitHub Actions',
    ],
    proof: ['fud-ai', 'verceltics', 'scowld', 'abysm', 'quit-all', 'pcm-notes', 'store-release'],
  },
  {
    slug: 'android-developer',
    title: 'Android developer',
    metaTitle: 'Hire an Android Developer — Apoorv Darshan',
    description: 'Hire Apoorv Darshan to build a native Android app in Kotlin and Jetpack Compose, with Google Play releases, billing and automated testing.',
    lede: 'I build native Android apps in Kotlin and Jetpack Compose and publish them on Google Play.',
    paragraphs: [
      'Fud AI and Verceltics both ship on Android as separate native apps, written in Kotlin with Jetpack Compose. Neither is a wrapper around the iOS version, so I am used to keeping two codebases behaving the same way.',
      'I can build an Android app from scratch, bring an iOS app to Android, or sort out a Play Console release that is stuck.',
    ],
    services: [
      'New Android apps in Kotlin and Jetpack Compose',
      'Android versions of existing iOS apps, with matching behaviour',
      'Google Play billing and subscriptions',
      'Play Console releases across internal, closed and production tracks',
      'Emulator-based UI tests in CI',
      'Signed release builds automated with GitHub Actions',
    ],
    proof: ['fud-ai', 'verceltics', 'Last Bus to Bellwick', 'store-release'],
  },
  {
    slug: 'swiftui-developer',
    title: 'SwiftUI developer',
    metaTitle: 'Hire a SwiftUI Developer — Apoorv Darshan',
    description: 'Hire Apoorv Darshan for SwiftUI work on iPhone, iPad and Mac: new screens, full apps, performance fixes and migration from UIKit-era code.',
    lede: 'SwiftUI is the framework I use every day, on iPhone, iPad and Mac.',
    paragraphs: [
      'My iOS apps are written in SwiftUI throughout, and my Mac apps use it for their windows and settings. That includes adaptive iPad layouts, custom controls, charts, camera views and long scrolling lists that have to stay smooth.',
      'If you have a SwiftUI app that needs a new feature, a redesign of a few screens, or someone to track down why a view keeps redrawing, that is work I can pick up quickly.',
    ],
    services: [
      'New SwiftUI screens and flows from a design or a description',
      'Adaptive layouts for iPhone, iPad and Mac from one codebase',
      'State and data-flow cleanup in apps that have grown messy',
      'Rendering and scrolling performance fixes',
      'Accessibility labels, Dynamic Type and localisation',
    ],
    proof: ['fud-ai', 'verceltics', 'scowld', 'TetherShot', 'coincide', 'quit-all'],
  },
  {
    slug: 'ai-app-developer',
    title: 'AI app developer',
    metaTitle: 'Hire an AI App Developer — Apoorv Darshan',
    description: 'Hire Apoorv Darshan to add AI features to a mobile or desktop app: photo recognition, voice, chat and LLM integrations, on-device or with your own key.',
    lede: 'I build apps where a language model does real work for the user, and I ship them.',
    paragraphs: [
      'Fud AI estimates the nutrition in a meal from a photo, a voice note or a line of text. Scowld holds a live spoken conversation with an animated character. Coincide asks a model whether each incoming email is spam. In all three the hard part was the product around the model: letting people check and correct the answer, handling failures, and keeping costs and latency sensible.',
      'I have worked with OpenAI, Anthropic, Google Gemini and OpenRouter APIs, live speech-to-speech sessions, and models that run on the device.',
    ],
    services: [
      'AI features in iOS, Android and Mac apps: vision, voice and chat',
      'LLM API integration with fallbacks when a provider fails or is slow',
      'Bring-your-own-key and on-device model options',
      'Live voice conversations over realtime APIs',
      'Review-and-correct flows so users can trust the output',
      'Backends for AI features on Cloudflare Workers',
    ],
    proof: ['fud-ai', 'scowld', 'coincide', 'glow-agent', 'OpenCode Image Gen'],
  },
  {
    slug: 'mcp-server-developer',
    title: 'MCP server developer',
    metaTitle: 'Hire an MCP Server Developer — Apoorv Darshan',
    description: 'Hire Apoorv Darshan to build Model Context Protocol servers and agent tooling for Claude Code, Codex and OpenCode, with OAuth, tests and clear tool design.',
    lede: 'I build MCP servers and plugins that let coding agents use real services.',
    paragraphs: [
      'I work with coding agents every day and have written the tools I needed: fud-mail gives an agent several Gmail accounts through one MCP server, and dot-bridge connects ChatGPT to a Mac. I have also written OpenCode plugins and contributed fixes to other MCP servers.',
      'If your product has an API and you want agents to use it well, I can design the tools, build the server, and test it against the clients your customers run.',
    ],
    services: [
      'MCP servers in TypeScript or Python for an existing API',
      'Tool design: names, schemas and descriptions agents use correctly',
      'OAuth sign-in and per-account credential handling',
      'Plugins and skills for Claude Code, Codex and OpenCode',
      'Local and hosted deployment, including Cloudflare Workers',
      'Tests and documentation for each tool',
    ],
    proof: ['fud-mail', 'dot-bridge', 'OpenCode Image Gen', 'opencode-rex', 'macbook-24x7-agents'],
  },
  {
    slug: 'chrome-extension-developer',
    title: 'Chrome extension developer',
    metaTitle: 'Hire a Chrome Extension Developer — Apoorv Darshan',
    description: 'Hire Apoorv Darshan to build a Manifest V3 Chrome extension and publish it on the Chrome Web Store, including content scripts for complex sites.',
    lede: 'I build Manifest V3 extensions and publish them on the Chrome Web Store.',
    paragraphs: [
      'My extensions change how large sites behave: filtering the X home feed, sorting YouTube search by newest, and pausing Netflix and Prime Video when you switch tabs. That means content scripts that keep working when the site changes its markup, and settings that sync without a server.',
      'I can build an extension from an idea, port an old Manifest V2 extension, or handle the store listing and review.',
    ],
    services: [
      'New Manifest V3 extensions with popup, options and content scripts',
      'Content scripts for single-page sites that re-render constantly',
      'Migration from Manifest V2',
      'Chrome Web Store listing, screenshots and review',
      'Settings storage and sync without a backend',
    ],
    proof: ['x-country-filter', 'newest-youtube-search', 'streaming-autopause', 'streaming-indian-filter'],
  },
  {
    slug: 'macos-app-developer',
    title: 'macOS app developer',
    metaTitle: 'Hire a macOS App Developer — Apoorv Darshan',
    description: 'Hire Apoorv Darshan to build a native Mac app in Swift: menu-bar utilities, Mail and system extensions, signed and notarized, with Homebrew distribution.',
    lede: 'I build native Mac apps in Swift, signed, notarized and easy to install.',
    paragraphs: [
      'TetherShot captures an iPhone or Android screen from the Mac menu bar. Coincide is a Mail extension that filters spam with a language model. Both are distributed outside the App Store, which means handling code signing, notarization, in-app updates and a Homebrew cask myself.',
      'I can build a menu-bar tool, a full windowed app, or an extension that plugs into a system app.',
    ],
    services: [
      'Menu-bar apps and background utilities',
      'Windowed apps in SwiftUI and AppKit',
      'Mail and other system extensions',
      'Developer ID signing and notarization',
      'In-app updates and Homebrew cask distribution',
      'Global hotkeys, launch at login and device access',
    ],
    proof: ['TetherShot', 'coincide', 'browser-cookie-bridge', 'lithosai-bar', 'DesktopWorm', 'macbook-24x7-agents'],
  },
]

export const ABOUT_PAGE = {
  path: '/about',
  title: 'About Apoorv Darshan',
  metaTitle: 'About Apoorv Darshan — Developer in Delhi',
  description: 'Who Apoorv Darshan is: an independent developer in Delhi who builds mobile apps, AI tools and games, and contributes fixes to open-source projects.',
  lede: 'Apoorv Darshan is an independent developer in Delhi who builds mobile apps, AI tools and games, and fixes bugs in other people’s open-source software.',
  paragraphs: [
    'Apoorv is the founder of Fud AI, an open-source AI calorie tracker for iOS and Android. He designs, builds and ships his products on his own, including their backends, tests and store releases.',
    'He holds a Bachelor of Science in Computer Science from University of the People and studied Electrical Engineering at Delhi Technological University before that. He was a full-stack developer intern at XIRCLS, where he led a team of five interns.',
    'Alongside his own products he contributes to open source. His merged pull requests include fixes in TensorFlow, Kubernetes, Flutter, pandas, Svelte and Spring Boot, and a long run of work on Omi, an open-source AI wearable.',
  ],
}

export const CONTACT_PAGE = {
  path: '/contact',
  title: 'Contact Apoorv Darshan',
  metaTitle: 'Contact Apoorv Darshan',
  description: 'How to reach Apoorv Darshan about contract work, a project, or one of his apps: email, a booking link, GitHub and LinkedIn.',
  lede: 'The quickest way to reach me about work is email or a short call.',
  paragraphs: [
    'Tell me what you are building, what you need done, and roughly when. If it is a fit I will reply with questions or a proposal. I work remotely from India (UTC+5:30) and can overlap with European and US mornings.',
  ],
}

// Covers this website and the personal Google OAuth app ("YouTube API
// Personal") that Google's consent screen links here. Each product app keeps
// its own privacy policy on its own site.
export const PRIVACY_PAGE = {
  path: '/privacy',
  title: 'Privacy policy',
  metaTitle: 'Privacy Policy — Apoorv Darshan',
  description: 'Privacy policy for apoorvdarshan.com and for Apoorv Darshan’s personal YouTube API tool, which only manages videos on his own YouTube channels.',
  lede: 'This policy covers apoorvdarshan.com and the personal YouTube tool Apoorv Darshan uses to publish his own videos.',
  updated: '2026-12-10',
  sections: [
    ['This website', [
      'apoorvdarshan.com sets no cookies and runs no analytics, advertising or tracking scripts. It has no accounts or forms, so it does not ask you for personal information.',
      'The site is hosted on Cloudflare, which processes standard request data such as IP addresses to deliver and protect the site.',
    ]],
    ['YouTube API Personal', [
      'YouTube API Personal is a private tool that only Apoorv Darshan uses. It signs in to his own YouTube channels through Google OAuth and uses the YouTube Data API to upload videos, set thumbnails, captions and publish times, and read his own channels’ videos and analytics.',
      'It does not access anyone else’s Google or YouTube account. Its sign-in tokens are kept in Apoorv’s own password manager and are not shared, sold or used for advertising.',
      'By using YouTube API Services, the tool is bound by the YouTube Terms of Service (https://www.youtube.com/t/terms). Google’s handling of data is described in the Google Privacy Policy (https://policies.google.com/privacy). Access can be revoked at any time at https://myaccount.google.com/connections.',
    ]],
    ['Apoorv’s apps', [
      'Each of Apoorv’s apps, such as Fud AI, has its own privacy policy on its own website. This page does not cover them.',
    ]],
  ],
}
