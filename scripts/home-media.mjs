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
//       A part can have its own crop as a third value.
// crf: compression; higher is smaller. Raise it for clips full of moving covers.
// still: seconds into the finished loop for the picture shown before it plays, and for reduced motion.
const loops = {
  cultivate: { take: 'cult-transfer', size: tablet, speed: 1.6, crop: [0, 298, 1032], parts: [[6.6, 21.2]], still: 8 },
  harvest: { take: 'harvest-details', size: tablet, speed: 1.35, crop: [0, 0, 1032], parts: [[1.5, 6.2], [9.6, 14]], still: 0.3 },
  shelf: { take: 'shelf-scan', size: tablet, speed: 1.25, crop: [157, 64, 880], parts: [[10.6, 12.3], [33.9, 37.6], [39.6, 44.8]], still: 8.3, crf: 28 },
  social: { take: 'social-covers', size: tablet, speed: 1.5, crop: [62, 84, 944], parts: [[9.6, 11.5], [13, 16.1], [16.9, 24]], still: 7.8 },
  export: { take: 'export-online', size: tablet, speed: 1.25, crop: [0, 0, 1000], parts: [[2.3, 6.8], [7.6, 13.4], [14.8, 17.1]], still: 0.8, crf: 28 },
  targets: { take: 'targets-focus', size: desk, speed: 1.3, crop: [180, 262, 1050], parts: [[1.5, 4.2], [12.6, 20.2]], still: 1.8 },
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
  const filters = parts.map(([from, to, own], index) => {
    const [x, y, width] = own ?? crop
    const area = `${even(width)}:${even(width * size.height / size.width)}:${even(x)}:${even(y)}`
    return `[0:v]trim=${from}:${to},setpts=(PTS-STARTPTS)/${speed},crop=${area},fps=30,scale=${size.width}:${size.height}:flags=lanczos,setsar=1[p${index}]`
  })
  const graph = `${filters.join(';')};${parts.map((_, index) => `[p${index}]`).join('')}concat=n=${parts.length}:v=1[v]`
  const mp4 = resolve(out, `${name}.mp4`)
  ffmpeg(['-i', resolve(source, `${take}.mp4`), '-filter_complex', graph, '-map', '[v]', '-an',
    '-c:v', 'libx264', '-preset', 'slow', '-crf', String(crf), '-pix_fmt', 'yuv420p', '-movflags', '+faststart', mp4])
  ffmpeg(['-ss', String(still), '-i', mp4, '-frames:v', '1', '-c:v', 'libwebp', '-quality', '82', resolve(out, `${name}.webp`)])
  const seconds = parts.reduce((total, [from, to]) => total + (to - from) / speed, 0)
  console.log(`${name}: ${seconds.toFixed(1)} s, ${Math.round(statSync(mp4).size / 1024)} KB`)
}
