import { getDocument, OPS } from 'pdfjs-dist/legacy/build/pdf.mjs'
import sharp from 'sharp'

export interface PdfPageImage {
  data: Buffer
  width: number
  height: number
  pageAspect: number
}

/** Crops a box given as [ymin, xmin, ymax, xmax] on a 0-1000 scale out of a full-page image. */
export async function cropPageImage(image: PdfPageImage, box: number[]): Promise<Buffer | null> {
  if (box.length !== 4 || box.some((value) => !Number.isFinite(value))) return null
  const [ymin, xmin, ymax, xmax] = box.map((value) => Math.min(1000, Math.max(0, value)))
  if (ymax <= ymin || xmax <= xmin) return null

  const pad = 8
  const left = Math.max(0, Math.round(((xmin - pad) / 1000) * image.width))
  const top = Math.max(0, Math.round(((ymin - pad) / 1000) * image.height))
  const right = Math.min(image.width, Math.round(((xmax + pad) / 1000) * image.width))
  const bottom = Math.min(image.height, Math.round(((ymax + pad) / 1000) * image.height))
  if (right - left < 40 || bottom - top < 40) return null

  return sharp(image.data).extract({ left, top, width: right - left, height: bottom - top }).png().toBuffer()
}

/** True when the image is a flattened page (one large picture covering the whole page). */
export function isFullPageImage(image: PdfPageImage): boolean {
  return image.width >= 600 && Math.abs(image.width / image.height - image.pageAspect) / image.pageAspect < 0.15
}

interface PdfRawImage {
  width: number
  height: number
  data?: Uint8Array | Uint8ClampedArray
}

const MIN_IMAGE_SIDE = 100
const MAX_ASPECT_RATIO = 4
const OBJECT_TIMEOUT_MS = 10_000

type PdfObjects = { get: (name: string, callback: (value: unknown) => void) => void }

function resolveObject(objects: PdfObjects, name: string): Promise<PdfRawImage | null> {
  return new Promise((resolve) => {
    const timer = setTimeout(() => resolve(null), OBJECT_TIMEOUT_MS)
    objects.get(name, (value) => {
      clearTimeout(timer)
      resolve((value as PdfRawImage | null) ?? null)
    })
  })
}

/**
 * Extracts embedded photos per PDF page (1-based), in drawing order. Tiny images
 * (logos, icons) and images that cannot be decoded are skipped individually.
 */
export async function extractPdfImagesByPage(pdf: Buffer): Promise<Map<number, PdfPageImage[]>> {
  const doc = await getDocument({
    data: new Uint8Array(pdf),
    useSystemFonts: false,
    verbosity: 0,
  }).promise
  const byPage = new Map<number, PdfPageImage[]>()

  try {
    for (let pageNumber = 1; pageNumber <= doc.numPages; pageNumber++) {
      const page = await doc.getPage(pageNumber)
      const operators = await page.getOperatorList()
      const [x0, y0, x1, y1] = page.view
      const pageAspect = (x1 - x0) / (y1 - y0)
      const seen = new Set<string>()

      for (let i = 0; i < operators.fnArray.length; i++) {
        const fn = operators.fnArray[i]
        if (fn !== OPS.paintImageXObject && fn !== OPS.paintInlineImageXObject) continue

        try {
          const arg = operators.argsArray[i]?.[0]
          let image: PdfRawImage | null
          if (typeof arg === 'string') {
            if (seen.has(arg)) continue
            seen.add(arg)
            image = await resolveObject(arg.startsWith('g_') ? page.commonObjs : page.objs, arg)
          } else {
            image = arg as PdfRawImage
          }
          if (!image?.data || Math.min(image.width, image.height) < MIN_IMAGE_SIDE) continue
          if (Math.max(image.width, image.height) / Math.min(image.width, image.height) > MAX_ASPECT_RATIO) continue

          const channels = Math.round(image.data.length / image.width / image.height)
          if (![1, 2, 3, 4].includes(channels)) continue
          const png = await sharp(Buffer.from(image.data.buffer, image.data.byteOffset, image.data.length), {
            raw: { width: image.width, height: image.height, channels: channels as 1 | 2 | 3 | 4 },
          }).png().toBuffer()

          const images = byPage.get(pageNumber) ?? []
          images.push({ data: png, width: image.width, height: image.height, pageAspect })
          byPage.set(pageNumber, images)
        } catch (error) {
          console.warn('Skipped a PDF image:', error instanceof Error ? error.message : error)
        }
      }
      page.cleanup()
    }
  } finally {
    await doc.destroy()
  }

  return byPage
}
