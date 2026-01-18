/*
  CartSage Offline OCR client-side module (no NPM deps)
  - Uses public/vendor copies of Tesseract.js and PDF.js loaded at runtime
  - Exposes ensureVendors() and runOfflineOCR(file, options) for use anywhere in the app
  - Output lines conform to api client OCRLine interface
*/

export type OCRLine = {
  raw: string
  name: string
  quantity: number | null
  price: number | null
}

export type OfflineOCROptions = {
  langs?: string[] // e.g., ['eng', 'hin']
  deskew?: boolean
  adaptiveThreshold?: boolean
}

const loaded = {
  tesseract: false,
  pdfjs: false,
}

function loadScriptOnce(src: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const found = Array.from(document.scripts).some((s) => s.src.endsWith(src))
    if (found) return resolve()
    const s = document.createElement('script')
    s.src = src
    s.async = true
    s.onload = () => resolve()
    s.onerror = () => reject(new Error(`Failed to load ${src}`))
    document.head.appendChild(s)
  })
}

export async function ensureVendors(): Promise<void> {
  if (typeof window === 'undefined') return
  if (!loaded.tesseract) {
    await loadScriptOnce('/vendor/tesseract/tesseract.min.js')
    if (!(window as any).Tesseract) throw new Error('Tesseract not loaded')
    loaded.tesseract = true
  }
  if (!loaded.pdfjs) {
    if (!(window as any).pdfjsLib) {
      await loadScriptOnce('/vendor/pdfjs/pdf.min.js')
    }
    const w = window as any
    if (w.pdfjsLib && w.pdfjsLib.GlobalWorkerOptions) {
      w.pdfjsLib.GlobalWorkerOptions.workerSrc = '/vendor/pdfjs/pdf.worker.min.js'
    }
    loaded.pdfjs = true
  }
}

function toGrayscale(canvas: HTMLCanvasElement): HTMLCanvasElement {
  const w = canvas.width, h = canvas.height
  const out = document.createElement('canvas'); out.width = w; out.height = h
  const ictx = canvas.getContext('2d')!, octx = out.getContext('2d')!
  const img = ictx.getImageData(0, 0, w, h); const d = img.data
  for (let i = 0; i < d.length; i += 4) {
    const y = (d[i] * 0.299 + d[i + 1] * 0.587 + d[i + 2] * 0.114) | 0
    d[i] = d[i + 1] = d[i + 2] = y
  }
  octx.putImageData(img, 0, 0)
  return out
}

function blurCanvas(src: HTMLCanvasElement, radius = 1): HTMLCanvasElement {
  const w = src.width, h = src.height
  const out = document.createElement('canvas'); out.width = w; out.height = h
  const octx = out.getContext('2d')!
  octx.filter = `blur(${radius}px)`
  octx.drawImage(src, 0, 0)
  octx.filter = 'none'
  return out
}

function adaptiveThreshold(src: HTMLCanvasElement): HTMLCanvasElement {
  const blur = blurCanvas(src, 1)
  const w = src.width, h = src.height
  const sctx = src.getContext('2d')!, bctx = blur.getContext('2d')!
  const sdat = sctx.getImageData(0, 0, w, h)
  const bdat = bctx.getImageData(0, 0, w, h)
  const sd = sdat.data, bd = bdat.data
  for (let i = 0; i < sd.length; i += 4) {
    const o = sd[i] - bd[i] > 0 ? 255 : 0
    sd[i] = sd[i + 1] = sd[i + 2] = o
  }
  sctx.putImageData(sdat, 0, 0)
  return src
}

function rotateCanvas(src: HTMLCanvasElement, angleDeg: number): HTMLCanvasElement {
  const rad = (angleDeg * Math.PI) / 180
  const w = src.width, h = src.height
  const out = document.createElement('canvas'); out.width = w; out.height = h
  const c = out.getContext('2d')!
  c.fillStyle = '#fff'; c.fillRect(0, 0, w, h)
  c.translate(w / 2, h / 2); c.rotate(rad); c.drawImage(src, -w / 2, -h / 2)
  c.setTransform(1, 0, 0, 1, 0, 0)
  return out
}

function estimateSkewAngle(src: HTMLCanvasElement): number {
  const w = src.width, h = src.height
  function varianceFor(a: number): number {
    const tmp = rotateCanvas(src, a)
    const tctx = tmp.getContext('2d')!
    const tdat = tctx.getImageData(0, 0, w, h).data
    const rows = new Array(h).fill(0)
    for (let y = 0; y < h; y++) {
      let sum = 0, off = y * w * 4
      for (let x = 0; x < w; x++) sum += tdat[off + x * 4]
      rows[y] = sum
    }
    const mean = rows.reduce((a: number, b: number) => a + b, 0) / rows.length
    return rows.reduce((acc: number, v: number) => acc + (v - mean) * (v - mean), 0) / rows.length
  }
  let best = 0, score = -Infinity
  for (let a = -5; a <= 5; a++) {
    const v = varianceFor(a)
    if (v > score) { score = v; best = a }
  }
  return best
}

export function parseLines(text: string): OCRLine[] {
  const out: OCRLine[] = []
  const lines = text.split(/\r?\n/)
  for (const raw0 of lines) {
    const raw = raw0.trim()
    if (!raw) continue
    const u = raw.toUpperCase()
    if (/^(TOTAL|SUBTOTAL|GST|TAX|BALANCE|CHANGE)\b/.test(u)) continue

    let s = raw
      .replace(/[\u20B9₹]/g, '')
      .replace(/\b(?:RS\.?|INR)\b/gi, '')
      .replace(/\t/g, ' ')
      .replace(/[|]/g, ' ')
      .replace(/\s{2,}/g, ' ')
      .trim()

    let quantity: number | null = null
    const mQtyX = s.match(/\b[x×]\s*(\d+(?:\.\d+)?)\b/i)
    if (mQtyX) { quantity = parseFloat(mQtyX[1]); s = s.replace(mQtyX[0], '').trim() }
    const mQtyUnit = s.match(/\b(\d+(?:\.\d+)?)\s*(kg|g|l|ml|pcs?|pack|dozen)\b/i)
    if (mQtyUnit) { quantity = quantity ?? parseFloat(mQtyUnit[1]); s = s.replace(mQtyUnit[0], mQtyUnit[2]).trim() }

    let price: number | null = null
    const tokens = s.split(' ')
    for (let i = tokens.length - 1; i >= 0; i--) {
      const t = tokens[i].replace(/[,]/g, '')
      const m = t.match(/^(-?\d+(?:\.\d{1,2})?)\/?-?$/)
      if (m) { price = parseFloat(m[1]); tokens.splice(i, 1); break }
    }
    const name = tokens.join(' ').replace(/\s{2,}/g, ' ').trim() || raw
    out.push({ raw, name, quantity, price })
  }
  return out
}

export async function runOfflineOCR(file: File, options?: OfflineOCROptions): Promise<{ text: string, lines: OCRLine[] }> {
  if (typeof window === 'undefined') throw new Error('Browser only')
  await ensureVendors()
  const langs = (options?.langs && options.langs.length ? options.langs : ['eng', 'hin']).join('+')
  const isPdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf')
  const pdfjsLib: any = (window as any).pdfjsLib
  const Tesseract: any = (window as any).Tesseract

  const canvases: HTMLCanvasElement[] = []

  if (isPdf) {
    const url = URL.createObjectURL(file)
    const pdf = await pdfjsLib.getDocument({ url, useWorkerFetch: false, isEvalSupported: false }).promise
    const n = Math.min(pdf.numPages, 6)
    for (let i = 1; i <= n; i++) {
      const page = await pdf.getPage(i)
      const viewport = page.getViewport({ scale: 2.0 })
      const c = document.createElement('canvas')
      c.width = (viewport.width | 0); c.height = (viewport.height | 0)
      await page.render({ canvasContext: c.getContext('2d'), viewport }).promise
      canvases.push(c)
    }
  } else {
    const url = URL.createObjectURL(file)
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image(); el.onload = () => resolve(el); el.onerror = reject; el.src = url
    })
    const maxW = 1600, scale = Math.min(1, maxW / img.width)
    const c = document.createElement('canvas')
    c.width = Math.round(img.width * scale); c.height = Math.round(img.height * scale)
    const cctx = c.getContext('2d')!
    cctx.fillStyle = '#fff'; cctx.fillRect(0, 0, c.width, c.height)
    cctx.drawImage(img, 0, 0, c.width, c.height)
    canvases.push(c)
  }

  const processed = canvases.map((c) => {
    let x = toGrayscale(c)
    if (options?.deskew !== false) {
      const a = estimateSkewAngle(x)
      if (Math.abs(a) > 0.1) x = rotateCanvas(x, a)
    }
    if (options?.adaptiveThreshold !== false) x = adaptiveThreshold(x)
    return x
  })

  const worker = await Tesseract.createWorker({
    workerPath: '/vendor/tesseract/worker.min.js',
    corePath: '/vendor/tesseract/tesseract-core.wasm.js',
    langPath: '/vendor/tesseract/lang',
    cacheMethod: 'none',
  })

  try {
    await worker.loadLanguage(langs)
    await worker.initialize(langs)
    await worker.setParameters({ tessedit_pageseg_mode: '6', preserve_interword_spaces: '1' })
    let full = ''
    for (const c of processed) {
      const { data } = await worker.recognize(c)
      full += (data?.text || '') + '\n'
    }
    const lines = parseLines(full)
    return { text: full, lines }
  } finally {
    await worker.terminate()
  }
}
