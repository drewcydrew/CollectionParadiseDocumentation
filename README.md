# Collection Paradise Wiki

A standalone, read-only documentation site built with Vite and TypeScript. Wording is edited in Word and reconciled into the published JSON with assistant help; no backend, account, or original application is required.

## Development

Use Node.js 22.12+ (verified with Node 22.22) and npm.

```sh
npm install
npm run dev
```

Open the URL Vite prints. On Windows, use `npm.cmd` in place of `npm` if PowerShell blocks the npm script. Vite chooses another port automatically when its default port is occupied.

```sh
npm test
npm run build
npx playwright install chromium
npm run test:browser
npm run preview
```

The browser suite starts a production preview on port 4174, so build first and keep that port free. Set `PLAYWRIGHT_BASE_URL` to test an already-running dev server instead. Screenshots and failure traces are saved under `test-results/` and are not committed.

## Editing Content

Use [authoring/documentation-content.docx](authoring/documentation-content.docx) for wording edits. The website continues to read [public/documentation-content.json](public/documentation-content.json); saving Word does not update the site automatically.

### Word Editing

- Edit titles, summaries, paragraph and heading wording, existing list-item text, alt text and captions. Images/videos are reference placeholders, not embedded media.
- Each `REF` line identifies the editable paragraph immediately below it by section/article identity and JSON field path. Keep reference lines and Word bookmarks intact. Blank editable paragraphs represent currently absent or empty fields; do not remove them.
- Preserve article/block order, list-item count, heading levels, IDs/slugs, keywords, hyperlink destinations and media configuration. Request additions, deletions, reordering, new links or media replacements separately.
- Change link display wording without changing the destination. Read-only link-reference lines preserve the exact original destination, including relative `/docs/...` paths.
- Word formatting is not a website layout instruction. Existing supported inline emphasis and links can be retained; fonts, margins, colours and page breaks are not imported.
- Before reconciliation, accept or reject tracked changes and resolve/remove comments. Comments and deleted revision text must never become article prose.

The original blank Word document is preserved as [authoring/documentation-content.original.docx](authoring/documentation-content.original.docx). The working document and backup are outside `public`, so subsequent builds do not deploy them. The working document uses Word Heading 1/2 for section/article navigation and separate styles for article-internal headings.

### Publishing Word Edits

Ask the assistant:

> Reconcile authoring/documentation-content.docx against authoring/documentation-content.baseline.json and public/documentation-content.json. Apply only wording edits, preserve technical fields and link destinations, and flag conflicts, structural changes and changed heading anchors before applying ambiguous changes. Validate the result and refresh the baseline only after successful reconciliation.

The baseline is [authoring/documentation-content.baseline.json](authoring/documentation-content.baseline.json), initially an exact snapshot of the published JSON. Its SHA-256 is recorded in the Word front matter. Reconciliation must compare all three versions, using `REF` labels and bookmarks rather than matching changed headings or guessing paragraph positions.

1. Inspect the Word document using an OOXML-aware tool, including hyperlinks, bookmarks, numbering, comments and tracked revisions. Require explicit resolution of pending revisions/comments.
2. Match existing fields using their references and baseline. Flag missing/duplicate markers, changed structure, unrecognized formatting and modified link destinations; do not guess replacements.
3. Compare Word wording and current JSON wording against the baseline. Preserve unrelated JSON changes; if both versions changed the same wording differently, request a decision. Treat unchanged empty fields as unchanged, preserving absent JSON properties.
4. Apply only approved textual changes, preserving block types/order and technical metadata. Convert inline formatting into the wiki's supported HTML subset without double-escaping text. Report changed heading anchors and review affected internal links. Article routes remain stable when IDs/slugs are unchanged, but old external heading bookmarks may stop working.
5. Run `npm test` and `npm run build`; review affected articles, search and links in the wiki. Summarize the edited fields and any unresolved questions.
6. After successful reconciliation, update the baseline to the resulting JSON and refresh the Word baseline version/hash and technical references without overwriting approved Word prose. Keep Word, baseline and JSON in the same reviewed version-control change. Do not refresh the baseline while conflicts remain.

There is no automatic Word importer or build-time conversion. Do not regenerate Word from JSON over pending editorial edits, and do not edit the baseline independently. Keep any temporary extraction or review files outside `public` too. Moving the DOCX out of `public` prevents future deployments from including it, but does not revoke previously downloaded or cached copies.

### JSON Structure Reference

The following is for technical maintenance and separately agreed structural changes. Sections and articles appear in JSON order; previous/next navigation follows that same order, even during search. Add articles to an existing section or add another section to the `sections` array only as an explicit structural update, then realign the Word references and baseline. Refresh the page after editing JSON during development; publish a new build after editing deployed content.

Each section needs `id`, `title`, and an `articles` array. Each article needs `id` and `title`; `summary`, a string-array `keywords`, and a `content` array are supported. An optional `slug` overrides the URL segment derived from the ID. Keep section IDs/slugs unique and article IDs/slugs unique within their section. Keep existing IDs/slugs stable to preserve links.

Supported content blocks:

| Type                   | Fields                                                                            |
| ---------------------- | --------------------------------------------------------------------------------- |
| `paragraph`, `quote`   | `text`                                                                            |
| `heading`              | `text`, optional `level` from 2 to 6 (default 2)                                  |
| `list`, `ordered-list` | `items`: array of text strings                                                    |
| `image`                | `src`, optional `alt`, `caption`, `layout`, `align`, `width`                      |
| `video`                | Image fields plus `poster`, `autoplay`, `muted`, `loop`, `playsinline`, `preload` |

Text blocks, list items, and captions allow a restricted set of inline HTML: links, emphasis, bold, code, line breaks, superscript and subscript. Scripts, embedded elements and event attributes are stripped. Titles and summaries are plain text.

```json
{
  "type": "paragraph",
  "text": "Continue to the <a href=\"/docs/harvesting/harvest-screen\">Harvest screen</a>."
}
```

Headings generate linkable IDs from their text; repeated headings receive numeric suffixes. Use the link icon beside a heading to obtain its URL. Search includes article metadata, text, list items, media descriptions, and captions. Typing filters the contents list without resetting the current article or media.

Heading levels 2 and 3 start a new section below preceding images or videos and appear in "On this page" navigation. Levels 4 through 6 are minor headings: like paragraphs, they flow beside earlier left- or right-aligned aside media when space permits. They retain their heading links but are excluded from "On this page"; the navigation is omitted when there are no level 2 or 3 headings. On mobile, media remains stacked at full width. Choose heading levels for the content hierarchy; minor headings do not force a column layout.

## Images and Video

The 22 referenced local files have been copied into `public/docs-images/`, retaining their exact filenames. Paths such as `/docs-images/cultivate-screen.png` refer to this folder, not to the current article URL. Filenames are case-sensitive on most production hosts, so retain spelling and case, including `acquisitions-acquisitons-panel.png`.

For images/videos beside text, use `"layout": "aside"` and `"align": "left"` or `"right"`. Inline media uses `"layout": "inline"`. Width accepts positive percentages, pixels or rem values, for example `"50%"`; it applies once to the figure. Media stacks at full content width on mobile. Missing media retains an accessible description and its caption.

To relocate the local media directory, set a build-time variable in `.env.local`, then restart Vite or rebuild:

```dotenv
VITE_DOCS_MEDIA_BASE_URL=/images/wiki
```

This maps `/docs-images/example.png` to `/images/wiki/example.png`. A complete HTTPS CDN URL is also accepted. Move/deploy the actual files to that location separately; the setting does not move files. Relative media paths resolve from the application base. Parent-directory traversal and executable URL schemes are rejected.

Existing absolute Squarespace image URLs remain external and depend on that service. Google Fonts supplies the typography, with local font fallbacks if unavailable. Local assets and the app itself need no source-server connection.

Videos preserve autoplay, mute, loop and inline preferences. Controls are always available so readers can pause playback. Autoplay is disabled when the reader prefers reduced motion; browsers may also block unmuted autoplay.

## URLs and Deployment

Run `npm run build` and publish `dist/` as a static site. The root opens Home, `/docs` opens the documentation landing page (every section and article with its summary), `/docs/<section-slug>` opens a section overview, and `/demo` opens the "Request a demo" form (submitted through the anonymous support endpoint to Teams; override with `VITE_DEMO_API_URL`). `/support` opens the anonymous support form only while `supportEnabled` is true in `src/components/shell.ts`. `/homenew` shows an unlisted alternate home page with the full feature showcase; it is not linked from navigation and sets `noindex, nofollow`, so it is shareable but not secured. Articles use `/docs/<section-slug>/<article-slug>` and heading links append `#<heading-id>`. Older `/docs#<article-or-heading>` links still open the matching article. Unknown addresses display a not-found state.

Home (`src/components/home-main.ts`) follows the demo video: a hero, a short introduction with a link to each section, then one section per chapter with a silent loop, a "Watch this part" button and a link to its article. The video opens in a pop-up (`src/components/video-dialog.ts`) from "Watch the demo" or any "Watch this part", at that chapter; it only loads Vimeo when first opened. The `chapters` list in that file makes the sections, the links and the pop-up's chapter buttons. Home does not depend on the documentation request succeeding.

Book Clubs (`src/components/book-clubs.ts`, at `/book-clubs`) presents Book Club Paradise, a free sister app, in the same layout's lighter tone: a pale hero with a "Free" badge, no app links in the sections, and a closing panel that introduces Collection Paradise. Both pages are built by `src/components/landing.ts` (`tone: 'brand'` or `'light'`) and share the `hm-` and `.page-landing` styles. Each page keeps its own video, chapters, copy and media in its own file. Set `bookClubsNavEnabled` in `src/components/shell.ts` to `false` to hide the tab and footer link and keep the page out of search engines.

The site footer (`shellHtml` in `src/components/shell.ts`) is the same on every page: the Collection Paradise name, links to the documentation, the demo request and Book Club Paradise, the contact address and the copyright line.

- **New video:** change `promo.src`, then check each chapter's `start` against `PromotionalVideo/timeline.json`.
- **New or changed loop:** edit the table in `scripts/home-media.mjs` and run `node scripts/home-media.mjs <name>`. It reads `../PromotionalVideo/source`, needs ffmpeg, and writes a video and a still to `public/home-media/`. Watch the result at full size for names, initials and email addresses, because the recordings show more than the video does.
- **Book Clubs pictures and loops:** edit the tables in `scripts/book-club-media.mjs` and run `node scripts/book-club-media.mjs [name]`. It reads the Book Club Paradise promo's recordings from `../../Book-Club-Kit-Management/PromotionalVideo-story/source` (or `BOOK_CLUB_SOURCE`), needs ffmpeg, and writes to `public/book-clubs/`. The same full-size check applies.

### Pre-rendering and search engines

`npm run build` runs `vite build` and then `scripts/prerender.mjs`. The script loads the real page components in jsdom and writes a complete HTML file for every public route: `index.html`, `docs/index.html`, `docs/<section>/index.html`, `docs/<section>/<article>/index.html`, `demo/index.html`, `homenew/index.html`, `book-clubs/index.html` and `404.html`. It also writes `robots.txt` and `sitemap.xml`. Each page carries its own title, description (the article `summary`), canonical URL, Open Graph/Twitter tags and JSON-LD structured data, defined in `src/seo.ts`. The browser app keeps the pre-rendered content on screen until the documentation JSON loads, then takes over navigation as before.

Because each route is a real file, the host needs **no rewrites**. On the Render Static Site, remove the old `/*`, `/docs/*`, `/demo`, `/homenew` (and similar) rewrites to `/index.html`, so unknown addresses fall through to `404.html` with a 404 status, and add a **redirect** (301) from `/wiki/*` to `/docs/*` (Render copies the `*` match into the destination). After deploying, check that `/docs/<section>/<article>` returns 200 without redirecting and that a made-up address returns 404. If Render adds trailing slashes, change the canonical form in `src/seo.ts` to match.

Adding or renaming articles in `public/documentation-content.json` updates the pre-rendered pages and sitemap on the next build. A new top-level route needs a `PageRoute` in `src/seo.ts` and an entry in `src/prerender.ts`.

For subdirectory hosting, build with an absolute Vite base: `npx tsc && npx vite build --base=/wiki/ && node scripts/prerender.mjs` (the pre-renderer reads the base from the built `index.html`; `npm run build -- --base=...` would pass the flag to the wrong step). Deploy under `/wiki/`. Content, media and internal documentation links respect this base. Do not use `--base=./` with clean history routes.

## Google Analytics

Production builds load GA4 stream `G-B3P5739VNV` asynchronously and send explicit page views for Home, Support and documentation articles. Tracking starts immediately, without a consent banner. Vite development (`npm run dev`) does not load Google Analytics. Production preview does, so manual preview visits can appear in reports; automated browser tests intercept Google requests and send no live analytics.

The measurement ID is public, not a secret. Optionally override it using a Render build-time variable or `.env.local`:

```dotenv
VITE_GA_MEASUREMENT_ID=G-B3P5739VNV
```

An explicitly empty `VITE_GA_MEASUREMENT_ID` disables analytics. Invalid IDs also disable it. Rebuild and redeploy after changing this setting.

Page views are sent after content and document titles are ready. Repeated rendering, documentation loading/retries and heading jumps do not count as new visits. Back/Forward and returning to a previously viewed article do count. Legacy hash-based article links use the resolved canonical article path, including a deployment subdirectory when configured.

Each page view includes the built-in GA4 `content_group` parameter: `main` (Home), `documentation`, or `support`. Documentation article views also include `documentation_section` (the section title) and `documentation_article` (the article title) from the published content. Documentation landing and section links use the resolved article's metadata. Missing articles and documentation load errors belong to `documentation` but have no section or article value. Documentation fields are cleared on Main and Support views so they cannot inherit the previous article's values. Heading jumps within an article remain excluded.

To report on these groups in GA4:

1. In **Reports > Engagement > Pages and screens**, select **Content group** as the primary dimension to compare `main`, `documentation`, and `support` (report placement can vary with your GA4 collection).
2. In **Admin > Data display > Custom definitions**, create two **event-scoped custom dimensions**: **Documentation section** with event parameter `documentation_section`, and **Documentation article** with event parameter `documentation_article`. No custom definition is needed for the built-in Content group dimension.
3. After deploying and allowing approximately 24-48 hours for processing, use **Explore > Free form**. Import **Content group**, **Documentation section**, **Documentation article**, **Event name**, and metrics such as **Views** and **Total users**. Use the documentation dimensions as rows and filter Content group to `documentation` and Event name to `page_view` to compare section/article traffic.

New grouping data is not backfilled into historical events. Existing page paths and titles still distinguish individual articles without custom definitions. This groups traffic within the existing GA4 stream; it does not create separate properties or streams. Section/article names come only from public documentation, not search queries or form values.

Explicit page metadata excludes query strings and URL fragments, including from referrers. Search terms, support inputs, contact email, user IDs and custom action events are not sent. Google Signals and advertising personalization signals are disabled. Google still receives normal analytics/device/network information and may set analytics cookies; GA also manages standard session/engagement events. Do not place personal information in URL paths or page titles.

Before deployment:

1. In Google Analytics, open **Admin > Data streams**, select this web stream and turn **Enhanced Measurement off**. This prevents automatic history-based page views, site search, form interactions and other automatic interaction tracking. Do not add another copy of the Google tag to the HTML or hosting configuration.
2. Review your public privacy disclosure and applicable consent requirements. Immediate tracking is a product choice, not proof of legal compliance. The Support form includes a brief analytics disclosure when tracking is enabled; it is not a complete privacy policy.
3. Run `npm test`, `npm run build` and `npm run test:browser -- --grep analytics`, then the full browser suite. Analytics browser checks require an enabled production build, not a development server. Tests mock Google endpoints and verify queued commands, not live ingestion.
4. Deploy `dist/` to the Render Static Site. Use Tag Assistant/GA DebugView in a controlled session and Realtime to verify the correct stream, final titles and one view per page transition. Heading jumps must not add views. Ad blockers can prevent collection and reports can take time to update.

Analytics failures do not block article navigation or Support. No Google Tag Manager container, additional dependency or backend change is required.

## Anonymous Support

The wiki remains a Render Static Site. Support sends requests directly to the separate web service, without cookies or sign-in. The default public endpoint is `https://collection-paradise-dev-server.onrender.com/api/support-tickets/anonymous`. The bare `/api/support-tickets` route requires authentication and is not suitable for this form. To override the complete submission URL, configure a Render build-time environment variable or a local `.env.local`:

```dotenv
VITE_SUPPORT_API_URL=https://collection-paradise-dev-server.onrender.com/api/support-tickets/anonymous
```

Overrides are used as complete URLs; `/anonymous` is not appended automatically. Update any existing Render override that points to the bare route, then rebuild and redeploy the Static Site. Restart Vite after local changes. An explicitly empty value disables submissions and leaves the email fallback available. Endpoints must use HTTPS and cannot contain credentials, query parameters or fragments. All `VITE_` values are public: never put the Teams webhook or any API secret here. For local integration tests, use an HTTPS staging service whose CORS policy permits the local wiki origin. Browser tests mock the endpoint, block unmatched support requests, and do not send live tickets.

The request is JSON with `subject`, `description` and `includeContactDetails`. Trimmed subject and message limits are 1-160 and 1-3000 JavaScript characters respectively. Contact email is optional: a blank or whitespace-only value is omitted and sends `includeContactDetails: false`. A nonempty email is trimmed, validated against the backend's email format and 254-character limit, then included as `email` with `includeContactDetails: true`.

Providing an email opts into sending that address to the support team in Microsoft Teams for possible follow-up; it does not sign the visitor in or guarantee a reply. The supplied backend also adds its server-configured Tenant fact when `includeContactDetails` is true. This is server context, not an account lookup or automatic visitor identity. Review the privacy wording before launch; excluding tenant facts would require a separate backend change. Leave email blank to submit without contact details, unless you include them in the message yourself. The frontend sends no automatic identity/context fields, attachments or account lookup requests, and has no persistent drafts/emails or ticket history. All three fields are locked while submitting, kept after failures and reset only after acceptance.

### External Service Prerequisites

The supplied `createAnonymousRouter` handles public submissions separately from the authenticated router. Confirm that the service mounts it at `/api/support-tickets/anonymous` outside session/authentication middleware. The application mount and deployed behavior are not shown in the supplied snippet and must be verified separately. This frontend does not bypass authentication.

- Enable anonymous support with `SUPPORT_ANONYMOUS_ENABLED=true` (or `enabled: true`), supply the router's server-configured `tenantId`, and configure a valid HTTPS `TEAMS_SUPPORT_WEBHOOK_URL`. Missing configuration returns HTTP 503. The anonymous handler does not require a visitor session or query user profiles; it validates with `validateTicketBody(body, true)` to accept the optional email. Preserve authenticated protections on the bare route.
- The supplied anonymous router uses endpoint-scoped wildcard CORS with credentials disabled. It supports POST and OPTIONS, allows Content-Type, and exposes Retry-After. Confirm that OPTIONS reaches this router before authentication middleware. If the deployed service uses a stricter CORS policy, permit `https://collectionparadisewiki.onrender.com` and any intended staging origins. CORS is not spam authentication.
- The supplied default anonymous rate limits are five requests per IP and 20 globally per ten minutes, before JSON parsing and webhook work. These are separate from the frontend's 60-second post-send cooldown. Verify Render's trusted proxy configuration before using client IPs; never trust arbitrary forwarded headers. Use shared rate-limit stores for multiple instances; default in-memory stores reset on restart. Shared library IPs may hit a common limit. Rate limits alone cannot prevent distributed spam.
- Retain JSON parsing/type validation, the 16kb body limit, escaped Adaptive Card text, 24kb outbound payload limit, and bounded webhook timeout. Keep `TEAMS_SUPPORT_WEBHOOK_URL` only on the backend. Return JSON errors rather than login redirects and avoid logging message contents or secrets.

Expected success: HTTP 202 with `{ "success": true, "deliveryStatus": "accepted" }`. This means the workflow accepted the request, not confirmed Teams delivery. HTTP 429 may supply positive retry seconds in `retryAfter` or an exposed `Retry-After` header. Other errors may supply `error` and `deliveryStatus: "not-attempted"` or `"unknown"`.

The form prevents concurrent sends and waits 60 seconds after acceptance or uncertain delivery. Server rate limits remain authoritative; client cooldowns are held in memory only. Failed submissions retain the input. Network failures, a 45-second client timeout, unrecognized responses and `deliveryStatus: "unknown"` warn about possible duplicate delivery; nothing retries automatically. A backend timeout should be no more than 30 seconds. Free Render service cold starts can exceed the client timeout. Leaving Support cancels browser work but cannot retract a message already sent.

Before launch, update the Static Site's endpoint override and rebuild, verify the backend mount/configuration and Render rewrites, and review the support privacy wording. With permission, send two clearly labeled staging tests: one without email and one with a test contact email. Verify the intended Teams channel, no visitor account lookup, the correct email only on the contact submission, and the supplied backend's Tenant fact only when contact details are included. No live delivery has been validated by automated tests.

## Implementation

- `src/main.ts`: client routing, rendering, events and preferences.
- `src/components/shell.ts`: header, sidebar and footer markup, plus the Support/Book clubs feature flags.
- `src/wiki.ts`: content validation, safe inline markup, routing, search and media helpers.
- `src/seo.ts`: per-page titles, descriptions, canonical URLs, social tags, JSON-LD, sitemap and robots.txt.
- `src/prerender.ts` and `scripts/prerender.mjs`: build-time static HTML for every public route.
- `src/style.css`: responsive reader and light/dark themes.
- `src/components/support.ts`: anonymous form, request states, cooldown and lifecycle cleanup.
- `src/components/demo.ts`: request-a-demo form reusing the support submission flow.
- `src/wiki.test.ts`: focused content/helper regression tests.
- `tests/wiki.spec.ts`: browser navigation, media, responsive and failure-state checks.

Theme and desktop-sidebar preferences use the original Collection Paradise storage keys. Storage is optional. There are no sign-in calls, iframe messages, or live LMS features.
