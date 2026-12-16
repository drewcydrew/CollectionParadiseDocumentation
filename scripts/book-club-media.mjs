// Cuts the Book Clubs page's silent loops and pictures from the Book Club Paradise promo's recordings.
//
//   node scripts/book-club-media.mjs            everything
//   node scripts/book-club-media.mjs compare    just the named ones
//
// Reads the recordings from ../../Book-Club-Kit-Management/PromotionalVideo-story/source (or BOOK_CLUB_SOURCE) and
// writes only to public/book-clubs. Never writes to the video project, but it uses a lot of CPU, so avoid running it
// during a video build. Needs ffmpeg on the PATH.
//
// The recordings show the whole screen, including parts the video crops out. After changing a clip, watch it at
// full size for names, initials, email addresses and local addresses before publishing it. The "link" recording
// shows a local test address for a moment before the share panel opens (before 3.73 s), so keep parts of it after that.
import { execFileSync } from 'node:child_process'
import { mkdirSync, statSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const source = resolve(process.env.BOOK_CLUB_SOURCE ?? resolve(root, '../../Book-Club-Kit-Management/PromotionalVideo-story/source'))
const out = resolve(root, 'public/book-clubs')

// Recordings have 2 pixels per point: desk 1600 × 1000 points, phone 414 × 896, tablet ("slate") 1194 × 834.
const desk = { width: 1280, height: 800 } // 16:10
const phone = { width: 780, height: 1688 }
const tablet = { width: 1280, height: 894 }
// The app without its side menu, plus the side panel where one opens: the same framing for every desk loop.
const app = [180, 60, 1420]
// The schedule grid alone. After generating, the side panel reports "Could not be assigned (1)" even when every meeting
// is filled (a wording problem in the app), so the fill is shown without it.
const grid = [180, 60, 1050]

// Loops. parts: [from, to] in seconds of the recording, played one after another. A part can have its own crop as a
// third value and its own recording as a fourth.
// crop: [x, y, width] in app points; the height follows from the shape. Leave it out for the whole screen.
// crf: compression; higher is smaller. Raise it for clips full of moving covers.
// still: seconds into the finished loop for the picture shown before it plays, and for reduced motion.
const loops = {
  compare: { take: 'compare', size: desk, speed: 1.2, crop: app, parts: [[0.6, 4.6], [5.4, 9.5], [10.3, 13.2], [15.0, 17.2]], still: 6.6 },
  generate: {
    take: 'generate', size: desk, speed: 1.15, crop: app, crf: 28,
    parts: [[7.9, 10.6], [10.6, 12.6, grid], [5.4, 7.3, app, 'clash'], [10.4, 13.6, app, 'clash']], still: 3.6,
  },
  share: {
    take: 'publish', size: desk, speed: 1.1, crop: app,
    parts: [[1.4, 5.7], [7.7, 10.3], [3.9, 6.6, app, 'link']], still: 1.6,
  },
}

// Pictures: one frame of a recording, at seconds `at`.
const stills = {
  'schedule-grid': { take: 'generate', at: 14.1, size: desk },
  'member-schedule': { take: 'member', at: 2.4, size: phone },
  'member-ranking': { take: 'rank', at: 26.3, size: phone },
  'kit-calendar': { take: 'loans', at: 9.0, size: tablet },
}

const ffmpeg = args => execFileSync('ffmpeg', ['-y', '-loglevel', 'error', ...args], { stdio: 'inherit' })
const names = process.argv.slice(2)
for (const name of names) if (!loops[name] && !stills[name]) throw new Error(`Unknown name "${name}". Choose from: ${[...Object.keys(loops), ...Object.keys(stills)].join(', ')}`)
const wanted = name => !names.length || names.includes(name)
const even = value => 2 * Math.round(value)
const cropTo = (size, crop) => {
  if (!crop) return `scale=${size.width}:${size.height}:flags=lanczos`
  const [x, y, width] = crop
  return `crop=${even(width)}:${even(width * size.height / size.width)}:${even(x)}:${even(y)},scale=${size.width}:${size.height}:flags=lanczos`
}

mkdirSync(out, { recursive: true })
for (const [name, { take, size, speed, crop, parts, still, crf = 25 }] of Object.entries(loops)) {
  if (!wanted(name)) continue
  const takes = [...new Set(parts.map(part => part[3] ?? take))]
  const filters = parts.map(([from, to, own, from_take], index) =>
    `[${takes.indexOf(from_take ?? take)}:v]trim=${from}:${to},setpts=(PTS-STARTPTS)/${speed},${cropTo(size, own ?? crop)},fps=30,setsar=1[p${index}]`)
  const graph = `${filters.join(';')};${parts.map((_, index) => `[p${index}]`).join('')}concat=n=${parts.length}:v=1[v]`
  const mp4 = resolve(out, `${name}.mp4`)
  ffmpeg([...takes.flatMap(t => ['-i', resolve(source, `${t}.mp4`)]), '-filter_complex', graph, '-map', '[v]', '-an',
    '-c:v', 'libx264', '-preset', 'slow', '-crf', String(crf), '-pix_fmt', 'yuv420p', '-movflags', '+faststart', mp4])
  ffmpeg(['-ss', String(still), '-i', mp4, '-frames:v', '1', '-c:v', 'libwebp', '-quality', '82', resolve(out, `${name}.webp`)])
  const seconds = parts.reduce((total, [from, to]) => total + (to - from) / speed, 0)
  console.log(`${name}: ${seconds.toFixed(1)} s, ${Math.round(statSync(mp4).size / 1024)} KB`)
}
for (const [name, { take, at, size, crop }] of Object.entries(stills)) {
  if (!wanted(name)) continue
  const file = resolve(out, `${name}.webp`)
  ffmpeg(['-ss', String(at), '-i', resolve(source, `${take}.mp4`), '-frames:v', '1', '-vf', cropTo(size, crop), '-c:v', 'libwebp', '-quality', '82', file])
  console.log(`${name}: ${Math.round(statSync(file).size / 1024)} KB`)
}
