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

// parts: [from, to] in seconds of the recording, played one after another.
// crop: [x, y, width] in app points (recordings have 2 pixels per point); the height follows from the shape.
//       A part can have its own crop as a third value, and its own take (another recording of the same size) as a fourth.
// crf: compression; higher is smaller. Raise it for clips full of moving covers.
// still: seconds into the finished loop for the picture shown before it plays, and for reduced motion.
const loops = {
  // The Grubby slider is dragged, then an Age filter is added and dragged: 3,732 items become 2,238, then 427.
  cultivate: { take: 'cult2-filter', size: tablet, speed: 1.4, crop: [0, 70, 1032], parts: [[1.9, 4.9], [5.4, 12.3]], still: 6.4 },
  // The gallery with its badges turned on, then one item's details.
  harvest: { take: 'harvest-sort', size: tablet, speed: 1.3, crop: [0, 0, 1032], parts: [[23.6, 28.8], [2.2, 6.4, null, 'harvest-details']], still: 3.4 },
  shelf: { take: 'shelf-scan', size: tablet, speed: 1.25, crop: [157, 64, 880], parts: [[10.6, 12.3], [33.9, 37.6], [39.6, 44.8]], still: 8.3, crf: 28 },
  // The new editor: Shuffle twice, then the Neon, Rounded and Polaroid frames.
  social: { take: 'social2-covers', size: tablet, speed: 1.1, crop: [100, 7, 1094], parts: [[9.5, 11.8], [13.2, 17.9]], still: 5.6, crf: 27 },
  // One list as a web list, a carousel and a gallery.
  export: { take: 'export-web', size: tablet, speed: 1, crop: [0, 0, 1110], parts: [[1.9, 3.9], [5.4, 7.4], [8.9, 11.4]], still: 5.6, crf: 28 },
  // Two libraries are clicked, then Target unhealthy items: the cards recount and turn red where over target.
  targets: { take: 'targets-two', size: desk, speed: 1, crop: [176, 120, 1400], parts: [[1.9, 8.6]], still: 6.2 },
  analysis: { take: 'desk-charts', size: desk, speed: 1, crop: [160, 238, 1219], parts: [[28, 34.5]], still: 1.8 },
  acquisitions: {
    take: 'desk-buy', size: desk, speed: 1,
    parts: [[24.2, 26.2, [190, 290, 740]], [30.2, 31.9, [190, 290, 740]], [32, 36.4, [940, 275, 650]]], still: 6.8,
  },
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
