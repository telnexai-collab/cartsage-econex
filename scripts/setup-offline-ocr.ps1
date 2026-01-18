param(
  [string]$FrontendRoot = "frontend",
  [string]$VendorDirRel = "public/vendor"
)

$ErrorActionPreference = "Stop"

function New-Dir {
  param([string]$Path)
  if (!(Test-Path -Path $Path)) { New-Item -ItemType Directory -Path $Path | Out-Null }
}

function Get-File($Url, $Dst) {
  Write-Host "Downloading $Url -> $Dst"
  try {
    Invoke-WebRequest -UseBasicParsing -Uri $Url -OutFile $Dst
  } catch {
    Write-Host "Invoke-WebRequest failed, trying curl..."
    curl -L $Url -o $Dst
  }
}

$VendorRoot = Join-Path $FrontendRoot $VendorDirRel
$TessRoot   = Join-Path $VendorRoot "tesseract"
$LangDir    = Join-Path $TessRoot  "lang"
$PdfRoot    = Join-Path $VendorRoot "pdfjs"

New-Dir $VendorRoot
New-Dir $TessRoot
New-Dir $LangDir
New-Dir $PdfRoot

# Tesseract.js v5 assets
$TessJsUrl       = "https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js"
$TessWorkerUrl   = "https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/worker.min.js"
# Core (wasm)
$CoreUrls = @(
  "https://cdn.jsdelivr.net/npm/tesseract.js-core@5.0.0/tesseract-core.wasm.js",
  "https://unpkg.com/tesseract.js-core@5.0.0/tesseract-core.wasm.js"
)

Get-File $TessJsUrl     (Join-Path $TessRoot "tesseract.min.js")
Get-File $TessWorkerUrl (Join-Path $TessRoot "worker.min.js")

$CoreDst = Join-Path $TessRoot "tesseract-core.wasm.js"
$CoreDone = $false
foreach ($u in $CoreUrls) {
  try { Get-File $u $CoreDst; $CoreDone = $true; break } catch { }
}
if (-not $CoreDone) { throw "Failed to download tesseract-core.wasm.js" }

# Languages (fast)
$Langs = @("eng","hin")
foreach($l in $Langs){
  $url = "https://github.com/naptha/tessdata/raw/gh-pages/4.0.0_fast/$($l).traineddata.gz"
  Get-File $url (Join-Path $LangDir "$($l).traineddata.gz")
}

# PDF.js
$PdfJs    = "https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/pdf.min.js"
$PdfWorker= "https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/pdf.worker.min.js"
Get-File $PdfJs     (Join-Path $PdfRoot "pdf.min.js")
Get-File $PdfWorker (Join-Path $PdfRoot "pdf.worker.min.js")

Write-Host "\n[OK] Offline OCR vendor assets ready under $VendorRoot"
Get-ChildItem -Recurse $VendorRoot | Select-Object FullName,Length | Format-Table -AutoSize
