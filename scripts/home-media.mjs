// Cuts the home page's silent loops and their stills from the promo video's recordings.
//
//   node scripts/home-media.mjs            every loop
//   node scripts/home-media.mjs harvest    just the named ones
//
// Reads ../PromotionalVideo/source and writes only to public/home-media. Never writes to the video project, but it
// does use a lot of CPU, so avoid running it during a video build. Needs ffmpeg on the PATH.
//
// The recordings show the whole screen, including parts the video crops out. After changing a clip, watch it at
// full size for names, initials and email addresses before publishing it.
import { execFileSync } from 'node:child_process'
import { mkdirSync, statSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const source = resolve(root, '../PromotionalVideo/source')
const out = resolve(root, 'public/home-media')

const tablet = { width: 1200, height: 900 } // 4:3
const desk = { width: 1280, height: 800 } // 16:10
const slate = { width: 1200, height: 838 } // a landscape tablet's whole screen; home-main.ts gives these loops the same size

// parts: [from, to] in seconds of the recording, played one after another.
// crop: [x, y, width] in app points (recordings have 2 pixels per point); the height follows from the shape.
//       A part can have its own crop as a third value, and its own take (another recording of the same size) as a fourth.
// crf: compression; higher is smaller. Raise it for clips full of moving covers.
// still: seconds into the finished loop for the picture shown before it plays, and for reduced motion.
const guidance = '../../GuidanceVideo/source/analysis-main'

const loops = {
  // The Grubby slider is dragged, then an Age filter is added and dragged: 3,732 items become 2,238, then 427.
  cultivate: { take: 'cult2-filter', size: tablet, speed: 1.4, crop: [0, 70, 1032], parts: [[1.9, 4.9], [5.4, 12.3]], still: 6.4 },
  // At the shelves: availability badges come on, one item's availability and checkout history are checked and it is
  // marked Found, then more items are ticked off.
  harvest: { take: 'tablet-shelf', size: slate, speed: 1.35, crop: [0, 0, 1194], parts: [[1.3, 3], [23.3, 26.6], [29.5, 31], [33.9, 38.2]], still: 7.2, crf: 27 },
  shelf: { take: 'shelf-scan', size: tablet, speed: 1.25, crop: [157, 64, 880], parts: [[10.6, 12.3], [33.9, 37.6], [39.6, 44.8]], still: 8.3, crf: 28 },
  // The new editor: Shuffle twice, then the Neon, Rounded and Polaroid frames.
  social: { take: 'social2-covers', size: slate, speed: 1.1, crop: [0, 0, 1194], parts: [[9.5, 11.8], [13.2, 17.9]], still: 5.6, crf: 27 },
  // Spreadsheet columns being chosen, the PDF switching to its cover gallery layout, then a web gallery given a black
  // background (that last part is an older take of another list; its covers reload off camera, hence the gap).
  export: {
    take: 'export-data', size: slate, speed: 1.2, crop: [0, 0, 1194], still: 4.9, crf: 28,
    parts: [[9, 12.6], [13.9, 16.6, null, 'export-print'], [26.5, 27.65, null, 'tablet-export'], [31.45, 32.3, null, 'tablet-export']],
  },
  // Two libraries are clicked, then Target unhealthy items: the cards recount and turn red where over target.
  targets: { take: 'targets-two', size: desk, speed: 1, crop: [176, 120, 1400], parts: [[1.9, 8.6]], still: 6.2 },
  // Top Titles first, as bars and then as a table (from the guidance video's recording, which covers every library:
  // the path below is relative to the promo's source folder). Then the promo's recording of one library: the table
  // with traffic-light colours, stacked bars by status with one bar's breakdown, and borrowing over time.
  analysis: {
    take: 'desk-charts', size: desk, speed: 1.4, crop: [145, 60, 1450], still: 3.2,
    parts: [[125.2, 126.4, null, guidance], [129.9, 131.2, null, guidance], [131.6, 134.2, null, guidance], [3.6, 5], [10.8, 13.8], [15.6, 18.8]],
  },
  // Both panels in view: a held copy is released (Collecting back to Collect), then a copy is added, and the total
  // to buy rises each time.
  acquisitions: { take: 'desk-buy', size: desk, speed: 1, crop: [185, 70, 1400], parts: [[29.8, 36.4]], still: 5.4 },
}

const ffmpeg = args => execFileSync('ffmpeg', ['-y', '-loglevel', 'error', ...args], { stdio: 'inherit' })
const names = process.argv.slice(2)
for (const name of names) if (!loops[name]) throw new Error(`Unknown loop "${name}". Choose from: ${Object.keys(loops).join(', ')}`)

mkdirSync(out, { recursive: true })
for (const [name, { take, size, speed, crop, parts, still, crf = 25 }] of Object.entries(loops)) {
  if (names.length && !names.includes(name)) continue
  const even = value => 2 * Math.round(value)
  const takes = [...new Set(parts.map(part => part[3] ?? take))]
  const filters = parts.map(([from, to, own, other], index) => {
    const [x, y, width] = own ?? crop
    const area = `${even(width)}:${even(width * size.height / size.width)}:${even(x)}:${even(y)}`
    return `[${takes.indexOf(other ?? take)}:v]trim=${from}:${to},setpts=(PTS-STARTPTS)/${speed},crop=${area},fps=30,scale=${size.width}:${size.height}:flags=lanczos,setsar=1[p${index}]`
  })
  const graph = `${filters.join(';')};${parts.map((_, index) => `[p${index}]`).join('')}concat=n=${parts.length}:v=1[v]`
  const mp4 = resolve(out, `${name}.mp4`)
  ffmpeg([...takes.flatMap(name => ['-i', resolve(source, `${name}.mp4`)]), '-filter_complex', graph, '-map', '[v]', '-an',
    '-c:v', 'libx264', '-preset', 'slow', '-crf', String(crf), '-pix_fmt', 'yuv420p', '-movflags', '+faststart', mp4])
  ffmpeg(['-ss', String(still), '-i', mp4, '-frames:v', '1', '-c:v', 'libwebp', '-quality', '82', resolve(out, `${name}.webp`)])
  const seconds = parts.reduce((total, [from, to]) => total + (to - from) / speed, 0)
  console.log(`${name}: ${seconds.toFixed(1)} s, ${Math.round(statSync(mp4).size / 1024)} KB`)
}
