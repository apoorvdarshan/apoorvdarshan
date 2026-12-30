// Hand-written pages: hiring, about and contact. Project, open-source and Omi
// pages are generated from the JSON files beside this module.
//
// Every claim here must be backed by a project in the profile README. `proof`
// and `related` hold project names exactly as they appear there; names without
// a project page are skipped at build time. `packages` holds ids from SERVICES.

export const CONTENT_UPDATED = '2026-12-07'
// Last change to the hire, services, about and contact pages in this file.
export const SITE_PAGES_UPDATED = '2026-12-30'

export const CONTACT = {
  email: 'apoorv@fud-ai.app',
  booking: 'https://call.x.com/book/e4tvm7l6aayo-u5tbdASa4TPn',
  github: 'https://github.com/apoorvdarshan',
  linkedin: 'https://www.linkedin.com/in/apoorvdarshan/',
  upwork: 'https://www.upwork.com/freelancers/apoorvdarshan',
  contra: 'https://contra.com/apoorvxi',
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
  description: 'Hire Apoorv Darshan for iOS, Android, AI, web and Mac app development. Remote, contract or long-term, with shipped apps and merged open-source work as proof.',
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
    packages: ['app', 'ai-feature', 'store-releases'],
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
    packages: ['app', 'ai-feature', 'store-releases'],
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
    packages: ['app', 'ai-feature'],
  },
  {
    slug: 'jetpack-compose-developer',
    title: 'Jetpack Compose developer',
    metaTitle: 'Hire a Jetpack Compose Developer — Apoorv Darshan',
    description: 'Hire Apoorv Darshan for Jetpack Compose work in Kotlin: new screens, full Android apps, Material 3, camera, Health Connect, widgets and UI tests.',
    lede: 'Jetpack Compose is what my Android apps are written in, from the first screen to the home-screen widget.',
    paragraphs: [
      'Fud AI on Android is a native Kotlin app built with Compose and Material 3. It has camera capture with CameraX, barcode scanning with ML Kit, charts, Health Connect sync, Glance home-screen widgets, background work with WorkManager and subscriptions through RevenueCat. Verceltics on Android is a separate Compose app that connects to 27 hosting, domain and site services and encrypts credentials with Android Keystore.',
      'If you have a Compose app that needs a new feature, a few screens redesigned, or someone to work out why a screen keeps recomposing, that is work I can pick up quickly.',
    ],
    services: [
      'New Compose screens and flows from a design or a description',
      'Full Android apps in Kotlin, Compose and Material 3',
      'Navigation and state that stay easy to test',
      'Camera, barcode scanning and Health Connect features',
      'Glance home-screen widgets and background work with WorkManager',
      'Compose UI tests that run on an emulator in CI',
    ],
    proof: ['fud-ai', 'verceltics', 'store-release'],
    packages: ['app', 'ai-feature', 'store-releases'],
  },  {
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
    proof: ['fud-ai', 'scowld', 'coincide', 'glow-agent', 'OpenCode Extension'],
    packages: ['ai-feature', 'app'],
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
    proof: ['fud-mail', 'dot-bridge', 'OpenCode Extension', 'opencode-rex', 'macbook-24x7-agents'],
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
    packages: ['chrome-extension'],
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
  {
    slug: 'web-developer',
    title: 'web developer',
    metaTitle: 'Hire a Web Developer — React, Next.js and Cloudflare Workers',
    description: 'Hire Apoorv Darshan to build a website or web app in React, Next.js or plain JavaScript, deployed on Cloudflare Workers with pages search engines can read.',
    lede: 'I build websites and web apps in React, Next.js and plain JavaScript, and run them on Cloudflare Workers.',
    paragraphs: [
      'This site is a React and Vite app on Cloudflare Workers, with its content pages generated as static HTML at build time. Nornlore is a Next.js and TypeScript site that lays out the events of any birth date as a newspaper page. Omi Leaderboard ranks open-source contributors from data that a scheduled workflow publishes to Cloudflare KV, and Glow Agent is a shopping agent with a tool-calling loop and a PayPal sandbox checkout behind a Worker.',
      'I was a full-stack developer intern at XIRCLS, where I led a team of five interns. I am comfortable owning a web project end to end: the front end, the API behind it, the deployment, and the pages search engines read.',
    ],
    services: [
      'Product and marketing websites that load fast and can be crawled',
      'Web apps in React, Next.js and TypeScript',
      'APIs and backends on Cloudflare Workers, with KV storage',
      'Small tools in plain HTML, CSS and JavaScript with no build step',
      'Third-party API integrations and scheduled data jobs',
      'Deployment, custom domains and automatic deploys from GitHub',
    ],
    proof: ['apoorvdarshan', 'nornlore', 'glow-agent', 'omi-leaderboard', 'opengraph-studio', 'github-readme-contribution-merger'],
    packages: ['seo-pages'],
  },
  {
    slug: 'game-developer',
    title: 'game developer',
    metaTitle: 'Hire a Game Developer — Godot, SpriteKit and Three.js',
    description: 'Hire Apoorv Darshan to build a game in Godot, SpriteKit or Three.js and ship it on desktop, the App Store, Google Play or the web, with in-app purchases.',
    lede: 'I design and build games on my own, and ship them on desktop, mobile and the web.',
    paragraphs: [
      'Last Bus to Bellwick is a first-person 3D horror game built in Godot 4, with ten chapters, 45 different passengers and voiced dialogue, on Windows, macOS, iOS and Android. ABYSM is a pixel-art deep-sea exploration game for iPhone and iPad, written in Swift with SpriteKit, with procedurally generated art and audio and 16 languages. Zombie Survival FPS is a wave shooter that runs in the browser on Three.js.',
      'I handle the parts around the game as well: touch controls and controller support, saves, an in-app purchase that unlocks the full game, localisation and the store releases.',
    ],
    services: [
      '3D games in Godot 4 for Windows, macOS, iOS and Android',
      '2D games for iPhone and iPad in Swift and SpriteKit',
      'Browser games in Three.js and plain JavaScript',
      'Touch controls, game controller support and haptics',
      'In-app purchases that unlock the full game, through RevenueCat',
      'Saves, localisation and releases on the stores and itch.io',
    ],
    proof: ['Last Bus to Bellwick', 'abysm', 'zombie-game'],
  },
  {
    slug: 'spritekit-developer',
    title: 'SpriteKit developer',
    metaTitle: 'Hire a SpriteKit Developer for Your iPhone or iPad Game',
    description: 'Hire Apoorv Darshan, a SpriteKit developer with a game on the App Store, to build, finish or fix a 2D iPhone and iPad game in Swift. Remote, contract work.',
    lede: 'I build 2D games for iPhone and iPad in Swift and SpriteKit, and take them all the way to the App Store.',
    paragraphs: [
      'ABYSM is my SpriteKit game: a pixel-art dive from the surface to the Challenger Deep, past 75 real sea creatures at their true depths. It is on the App Store, and its full source code is on GitHub, so you can read how I write SpriteKit before you hire me.',
      'Its textures and depth gradients are generated in code instead of shipping as large image files. Light and water use custom shaders, bubbles and particles use emitters, and the ambient sound is mixed by depth with AVFoundation. It plays with an on-screen joystick or a game controller, with haptics, in 16 languages.',
      'The parts around the game are done too: a one-time in-app purchase through RevenueCat, saved progress, unit and UI tests, and releases built and uploaded from GitHub Actions. If SpriteKit is not the right fit, for example because you also need Android or 3D, I will say so; I have shipped a game in Godot as well.',
    ],
    services: [
      'New 2D games for iPhone and iPad in Swift and SpriteKit',
      'Finishing or fixing an existing SpriteKit game',
      'Scenes, cameras, particles, shaders and procedural textures',
      'Touch controls, game controller support and haptics',
      'In-app purchases, saves and localisation',
      'Tests, TestFlight builds and the App Store release',
    ],
    proof: ['abysm', 'Last Bus to Bellwick', 'store-release'],
    packages: ['store-releases'],
  },
  {
    slug: 'mobile-release-engineer',
    title: 'mobile release engineer',
    metaTitle: 'Hire a Mobile Release Engineer — App Store and Google Play CI/CD',
    description: 'Hire Apoorv Darshan to automate iOS and Android releases with GitHub Actions: code signing, App Store Connect and Google Play uploads, tests and review.',
    lede: 'I set up release pipelines that build, sign and upload iOS and Android apps to the stores from a git tag.',
    paragraphs: [
      'I wrote store-release, an open-source set of GitHub Actions workflows and Python tooling that releases an app to App Store Connect and Google Play without Fastlane or a Mac of your own. I use it to release my own apps, including Fud AI, Scowld and Verceltics.',
      'Every store step has its own switch, and a manual run only validates: it builds and signs the app exactly as a release would and uploads nothing. Only a tag push releases, so a release cannot go out by accident.',
    ],
    services: [
      'Tag-triggered release workflows for iOS, Android or both',
      'Code signing in GitHub Actions, with credentials kept in repository secrets',
      'Uploads to App Store Connect and Google Play through their own APIs',
      'Store listing, screenshots, What’s New and review submission as separate steps you switch on',
      'Unit and UI tests on a simulator or emulator before anything is built for release',
      'Moving an app off Xcode Cloud or a manual release checklist',
    ],
    proof: ['store-release', 'fud-ai', 'verceltics', 'scowld', 'abysm'],
    packages: ['store-releases'],
  },
  {
    slug: 'seo-developer',
    title: 'SEO developer',
    metaTitle: 'Hire an SEO Developer — Search Pages Built Into Your Site',
    description: 'Hire Apoorv Darshan to plan and build search pages into your product’s website, with sitemaps, structured data, Search Console and IndexNow set up.',
    lede: 'I plan, write and build search pages into a product’s website, and set up the technical side so search engines can find them.',
    paragraphs: [
      'I do this for my own products. fud-ai.app, the site for Fud AI, has 73 pages, most of them guides. Between 1 April and 10 December 2026, Google Search Console recorded 3.93K clicks and 80.2K impressions for it, at an average position of 5.8. verceltics.com has 237 pages of docs, guides and integrations.',
      'This site is built the same way: projects and open-source contributions have their own static pages, each with a unique title, description, canonical URL and structured data, and the sitemap is generated at build time. I cannot promise a ranking, and nobody honest can. What I control is that the pages are useful, technically correct and properly submitted.',
    ],
    services: [
      'A page plan built from what your product does and what people search for',
      'Pages written and built into your site’s own code',
      'Unique titles, descriptions, canonical URLs, internal links and structured data',
      'An XML sitemap with accurate dates, robots.txt and Open Graph tags',
      'Google Search Console setup and sitemap submission',
      'IndexNow, so Bing and other search engines hear about new pages',
    ],
    proof: ['fud-ai', 'verceltics', 'apoorvdarshan', 'Compilm', 'opengraph-studio'],
    packages: ['seo-pages'],
  },
  {
    slug: 'launch-video-maker',
    title: 'launch video maker',
    metaTitle: 'Hire a Launch Video Maker — Films Made in Code by Compilm',
    description: 'Hire Apoorv Darshan and his studio Compilm for a product launch video made entirely in code: launch films, teasers and title stings at fixed prices.',
    lede: 'I make launch films for products through Compilm, my film studio, where every film is made entirely in code.',
    paragraphs: [
      'Nothing in a Compilm film is modelled, painted or keyframed by hand. AI writes the code that builds every set, light and camera move, every frame is rendered one by one, and I direct. The first film, blink, runs 84 seconds: Python builds it in Blender, and Cycles path-traces all 2,016 frames.',
      'Because the film is code, a small change after launch, such as a new name or date on screen, is an edit and a new render rather than a new film. My other Blender scenes are built the same way: HELIOS-01, MACHINA CORDIS and the Tesla Roadster flying-car scene are each generated by a Python script.',
    ],
    services: [
      'Launch films of 60 to 90 seconds, written for your launch, with original music and sound',
      'Teasers of 15 to 30 seconds, in vertical and horizontal versions',
      'Title stings of 5 to 10 seconds, with your product’s name typed on screen',
      'A version for each place the film will be shown, such as your website, YouTube and social feeds',
      'The code that made the film, handed over with it',
    ],
    proof: ['Compilm', 'helios-01', 'machina-cordis', 'tesla-roadster-flying-car'],
    packages: ['launch-film', 'teaser', 'title-sting'],
  },
]

// Fixed-price packages. The same packages are sold on Contra, in Upwork's
// Project Catalog and, for the three films, on compilm.com: when a price,
// delivery time or scope changes in one place, change it in all of them.
export const SERVICES_PAGE = {
  path: '/services',
  title: 'Services and prices',
  metaTitle: 'Fixed-Price Services: Apps, AI Features, Films and SEO — Apoorv Darshan',
  description: 'Eight fixed-price packages from Apoorv Darshan, from a $149 title sting to a native iOS or Android app from $4,000, each with a set scope and delivery time.',
  lede: 'Eight packages with a fixed scope, price and delivery time. Each one is something I already do for my own products.',
  paragraphs: [
    'Every price below covers the scope listed under it. If your project is bigger, or sits between two packages, write to me first and I will give you a fixed price before any work starts.',
    'Every package can be booked on Contra or on Upwork at the same price. The three film packages are made by Compilm, my film studio, and can also be booked on compilm.com.',
  ],
}

export const SERVICES = [
  {
    id: 'app',
    title: 'Your iOS or Android app, from the first screen to the store',
    short: 'A native iOS or Android app',
    price: 4000,
    from: true,
    delivery: '4 weeks',
    summary: 'I build the first version of your app in native code, SwiftUI on iOS or Kotlin and Jetpack Compose on Android, and take it from the first screen to the App Store or Google Play. The price starts at $4,000 for a small app on one platform. A larger app, a second platform or a new backend costs more, and I give you a fixed price before any work starts.',
    includes: [
      'A native app for one platform, iOS or Android',
      'The core feature of your product and the screens around it',
      'Tests, and automated builds on GitHub Actions',
      'The store listing set up and the app submitted for review',
      'The source code in your repository from the first day',
    ],
    book: [['Book on Contra', 'https://contra.com/s/OlMkmLLm-your-i-os-or-android-app-from-the-first-screen-to-the-store'], ['Book on Upwork', 'https://www.upwork.com/services/product/development-it-a-native-ios-or-android-app-built-and-shipped-to-the-store-2131720710095669048']],
    hire: ['ios-developer', 'android-developer'],
  },
  {
    id: 'ai-feature',
    title: 'An AI feature for your iOS or Android app',
    short: 'An AI feature in your app',
    price: 1200,
    delivery: '1 week',
    summary: 'I add one AI feature to your iOS or Android app and take it from a prototype to a build you can ship. It can be photo recognition, voice, chat, or another feature built on a language model. The cost of using the AI model is paid by you, directly to your provider.',
    includes: [
      'One AI feature on one platform, built natively',
      'The connection to the AI provider you choose',
      'Loading and error states, so the feature holds up when the model is slow or fails',
      'Tests for the new code',
      'A pull request to your repository, with a short note on how the feature works',
    ],
    book: [['Book on Contra', 'https://contra.com/s/eAkXmOqB-an-ai-feature-for-your-i-os-or-android-app'], ['Book on Upwork', 'https://www.upwork.com/services/product/development-it-an-ai-feature-built-into-your-ios-or-android-app-2131722288474332091']],
    hire: ['ai-app-developer'],
  },
  {
    id: 'store-releases',
    title: 'Automated App Store and Google Play releases from a git tag',
    short: 'Automated store releases',
    price: 600,
    delivery: '3 days',
    summary: 'I set up your iOS or Android app so that pushing a git tag builds it, signs it and uploads it to App Store Connect or Google Play. Everything runs on GitHub Actions, with no Fastlane and no Mac of your own. The price covers one app on one store.',
    includes: [
      'A release workflow for one app on one store',
      'Code signing set up in GitHub Actions, with the credentials stored as repository secrets',
      'A validation run that builds and signs the app exactly as a release would, and uploads nothing',
      'Checks before every build: the tag, the version and the build number',
      'A switch for each store step, so you choose what a release does',
      'A short guide to releasing a new version',
    ],
    book: [['Book on Contra', 'https://contra.com/s/2grX6U76-automated-app-store-and-google-play-releases-from-a-git-tag'], ['Book on Upwork', 'https://www.upwork.com/services/product/development-it-automated-app-store-and-google-play-releases-from-a-git-tag-2131724254906653627']],
    hire: ['mobile-release-engineer'],
  },
  {
    id: 'chrome-extension',
    title: 'A Chrome extension, built and ready for the Chrome Web Store',
    short: 'A Chrome extension',
    price: 800,
    delivery: '5 days',
    summary: 'I build your Chrome extension on Manifest V3 and get it ready for the Chrome Web Store: the code, the store package and the listing. Google’s developer registration fee, a backend, user accounts and other browsers are not included.',
    includes: [
      'A Manifest V3 extension with one core feature',
      'A popup or an options page for its settings',
      'The packaged extension, ready to upload to the Chrome Web Store',
      'The listing text, and screenshots in the sizes the store asks for',
      'The source code in your repository',
    ],
    book: [['Book on Contra', 'https://contra.com/s/mB2BrNkU-a-chrome-extension-built-and-ready-for-the-chrome-web-store'], ['Book on Upwork', 'https://www.upwork.com/services/product/development-it-a-chrome-extension-built-and-ready-for-the-chrome-web-store-2131717442502166328']],
    hire: ['chrome-extension-developer'],
  },
  {
    id: 'seo-pages',
    title: 'SEO pages for your app’s website, built and submitted to Google',
    short: 'SEO pages for your website',
    price: 800,
    delivery: '1 week',
    summary: 'I plan, write and build 10 search pages into your product’s website, set up the technical side, and submit everything to Google. I cannot promise a ranking. You get pages that are useful, technically correct and properly submitted.',
    includes: [
      'A page plan: 10 topics picked from what your product does and what people search for',
      '10 pages written and built into your site, each with its own title, description, canonical URL, internal links and structured data',
      'Technical setup: XML sitemap, robots.txt, canonical tags and Open Graph tags',
      'Google Search Console set up, with the sitemap submitted',
      'IndexNow set up, so Bing and other search engines hear about new pages',
      'A check that every page is live and in the sitemap, and a short note on how to add more',
    ],
    book: [['Book on Contra', 'https://contra.com/s/3YLeeLN7-seo-pages-for-your-apps-website-built-and-submitted-to-google'], ['Book on Upwork', 'https://www.upwork.com/services/product/marketing-10-seo-pages-built-into-your-app-s-website-and-submitted-to-google-2131731478320912361']],
    hire: ['seo-developer'],
  },
  {
    id: 'launch-film',
    title: 'Launch film: a 60 to 90 second short made in code',
    short: 'A launch film',
    price: 1499,
    delivery: '2 weeks',
    summary: 'A 60 to 90 second film written for your launch and made entirely in code by Compilm, my film studio. It is the package closest to blink, the studio’s first film, with a new story written for what you are launching.',
    includes: [
      'A 60 to 90 second film written for your launch',
      'Original music and sound',
      'Every format you need',
      'Two rounds of changes',
      'The code that made it',
    ],
    book: [['Book on compilm.com', 'https://compilm.com/work/launch-film/'], ['Book on Contra', 'https://contra.com/s/mr2MFqAF-launch-film-a-60-to-90-second-short-made-in-code'], ['Book on Upwork', 'https://www.upwork.com/services/product/video-audio-a-60-to-90-second-launch-film-made-entirely-in-code-2131726004904500155']],
    hire: ['launch-video-maker'],
  },
  {
    id: 'teaser',
    title: 'Teaser: a 15 to 30 second launch film, made in code',
    short: 'A teaser film',
    price: 499,
    delivery: '5 days',
    summary: 'An original 15 to 30 second film about what you are launching, with music and sound, made in code by Compilm. A teaser has room for one idea, told clearly.',
    includes: [
      'An original film about your launch, 15 to 30 seconds long',
      'Music and sound',
      'A vertical version and a horizontal version',
      'One round of changes',
      'The code that made it',
    ],
    book: [['Book on compilm.com', 'https://compilm.com/work/teaser/'], ['Book on Contra', 'https://contra.com/s/ORMMUPcb-teaser-a-15-to-30-second-launch-film-made-in-code'], ['Book on Upwork', 'https://www.upwork.com/services/product/video-audio-a-15-to-30-second-teaser-film-for-your-product-launch-2131727652003486651']],
    hire: ['launch-video-maker'],
  },
  {
    id: 'title-sting',
    title: 'Title sting: your product’s name, typed by the cursor',
    short: 'A title sting',
    price: 149,
    delivery: '2 days',
    summary: 'A 5 to 10 second clip in which the cursor from blink, the first Compilm film, types your product’s name. It suits the first or last seconds of a demo, or the top of a launch post.',
    includes: [
      'Your product’s name, typed by the blink cursor',
      'A running time of 5 to 10 seconds',
      'A horizontal version and a vertical version',
      'The code that made it',
    ],
    book: [['Book on compilm.com', 'https://compilm.com/work/title-sting/'], ['Book on Contra', 'https://contra.com/s/Qc7AOPgX-title-sting-your-products-name-typed-by-the-cursor'], ['Book on Upwork', 'https://www.upwork.com/services/product/video-audio-a-5-to-10-second-title-sting-with-your-product-s-name-2131729618218732649']],
    hire: ['launch-video-maker'],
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
  description: 'How to reach Apoorv Darshan about contract work, a project, or one of his apps: email, a booking link, GitHub, LinkedIn, Upwork and Contra.',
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
  updated: '2026-12-15',
  sections: [
    ['This website', [
      'apoorvdarshan.com uses Cloudflare Web Analytics (https://www.cloudflare.com/web-analytics/) to see how many people visit and which pages they view. Cloudflare Web Analytics sets no cookies, stores nothing on your device and does not follow you to other sites. Apoorv only sees totals, such as page views, referring sites, countries, browser and device types, and page load times.',
      'The site’s visitor count comes from Apoorv’s own counter at visits.apoorvdarshan.com. So that each browser counts at most once a day, the site keeps the date in your browser’s storage, and the counter keeps only a salted hash of your IP address and browser, for six hours. Only the total is shown.',
      'The site sets no cookies and runs no advertising scripts. It keeps a few display settings in your browser, such as your light or dark theme choice. It has no accounts or forms, so it does not ask you for personal information.',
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
