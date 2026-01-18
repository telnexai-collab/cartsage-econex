'use strict';
(function(){
  const q = (sel) => document.querySelector(sel);
  const fileInput = q('#file-input');
  const btnRun = q('#btn-run');
  const btnCopy = q('#btn-copy');
  const btnDownload = q('#btn-download');
  const btnBackend = q('#btn-backend');
  const statusEl = q('#status');
  const jsonEl = q('#json');
  const canvas = q('#canvas');
  const ctx = canvas.getContext('2d');
  const langSelect = q('#lang-select');
  const chkDeskew = q('#deskew');
  const chkThresh = q('#athresh');

  let currentFile = null;
  let currentResult = null;

  function setStatus(msg){ statusEl.textContent = msg; }
  function enableActions(){ btnRun.disabled = !currentFile; btnCopy.disabled = !currentResult; btnDownload.disabled = !currentResult; }

  fileInput.addEventListener('change', (e)=>{
    currentFile = e.target.files && e.target.files[0] ? e.target.files[0] : null;
    currentResult = null;
    jsonEl.textContent = '';
    if(currentFile){
      setStatus(`Selected: ${currentFile.name} (${Math.round(currentFile.size/1024)} KB)`);
      previewFile(currentFile).catch(err=>{ setStatus('Preview error: '+err.message); });
    } else {
      setStatus('Idle');
    }
    enableActions();
  });

  btnRun.addEventListener('click', async ()=>{
    if(!currentFile) return;
    try {
      setStatus('Loading offline OCR engine…');
      await ensureVendors();
      setStatus('Running OCR…');
      const opts = { langs: getSelectedLangs(), deskew: chkDeskew.checked, adaptiveThreshold: chkThresh.checked };
      const result = await runOfflineOCR(currentFile, opts);
      currentResult = result;
      jsonEl.textContent = JSON.stringify(result, null, 2);
      setStatus(`Done. Lines: ${result.lines.length}`);
    } catch(err){
      console.error(err);
      setStatus('OCR failed: '+err.message);
    }
    enableActions();
  });

  btnCopy.addEventListener('click', async ()=>{
    if(!currentResult) return;
    await navigator.clipboard.writeText(JSON.stringify(currentResult, null, 2));
    setStatus('Copied JSON to clipboard');
  });

  btnDownload.addEventListener('click', ()=>{
    if(!currentResult) return;
    const blob = new Blob([JSON.stringify(currentResult, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = (currentFile?.name || 'receipt') + '.ocr.json';
    a.click();
  });

  btnBackend.addEventListener('click', async ()=>{
    if(!currentFile) return;
    try{
      const fd = new FormData();
      fd.append('file', currentFile, currentFile.name);
      const backendUrl = (window.NEXT_PUBLIC_API_URL || 'http://127.0.0.1:8000/api/v1') + '/ocr';
      const resp = await fetch(backendUrl, { method: 'POST', body: fd });
      const data = await resp.json();
      if(!resp.ok) throw new Error(data.detail || data.message || 'Backend error');
      jsonEl.textContent = JSON.stringify({ lines: data }, null, 2);
      setStatus('Backend OCR success');
    }catch(err){
      setStatus('Backend call failed: '+err.message);
    }
  });

  function getSelectedLangs(){
    return Array.from(langSelect.selectedOptions).map(o=>o.value);
  }

  async function previewFile(file){
    const url = URL.createObjectURL(file);
    if(file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf')){
      await ensurePdfJs();
      const pdf = await window.pdfjsLib.getDocument({ url, useWorkerFetch: false, isEvalSupported: false }).promise;
      const page = await pdf.getPage(1);
      const viewport = page.getViewport({ scale: 1.5 });
      canvas.width = viewport.width|0; canvas.height = viewport.height|0;
      const renderCtx = { canvasContext: ctx, viewport };
      await page.render(renderCtx).promise;
    } else {
      const img = await loadImage(url);
      drawImageFit(img);
    }
  }

  function loadImage(url){
    return new Promise((resolve, reject)=>{
      const img = new Image();
      img.onload = ()=>resolve(img);
      img.onerror = reject;
      img.src = url;
    });
  }

  function drawImageFit(img){
    const maxW = 1400;
    const scale = Math.min(1, maxW / img.width);
    const w = Math.round(img.width * scale);
    const h = Math.round(img.height * scale);
    canvas.width = w; canvas.height = h;
    ctx.fillStyle = '#fff';
    ctx.fillRect(0,0,w,h);
    ctx.drawImage(img, 0, 0, w, h);
  }

  async function ensureVendors(){
    await loadScriptOnce('/vendor/tesseract/tesseract.min.js', 'tesseract');
    if(!window.Tesseract){ throw new Error('Tesseract not loaded'); }
    await ensurePdfJs();
  }

  async function ensurePdfJs(){
    if(!window.pdfjsLib){
      await loadScriptOnce('/vendor/pdfjs/pdf.min.js', 'pdfjs');
      if(window.pdfjsLib){ window.pdfjsLib.GlobalWorkerOptions.workerSrc = '/vendor/pdfjs/pdf.worker.min.js'; }
    }
  }

  const loadedScripts = new Set();
  function loadScriptOnce(src, key){
    return new Promise((resolve, reject)=>{
      if(loadedScripts.has(key)) return resolve(true);
      const s = document.createElement('script');
      s.src = src; s.async = true; s.onload = ()=>{ loadedScripts.add(key); resolve(true); };
      s.onerror = ()=>reject(new Error('Failed to load '+src));
      document.head.appendChild(s);
    });
  }

  function toGrayscale(srcCanvas){
    const w = srcCanvas.width, h = srcCanvas.height;
    const dst = document.createElement('canvas'); dst.width = w; dst.height = h;
    const sctx = srcCanvas.getContext('2d'); const dctx = dst.getContext('2d');
    const img = sctx.getImageData(0,0,w,h); const d = img.data;
    for(let i=0;i<d.length;i+=4){
      const r=d[i], g=d[i+1], b=d[i+2];
      const y = (r*0.299 + g*0.587 + b*0.114)|0;
      d[i]=d[i+1]=d[i+2]=y; // keep alpha
    }
    dctx.putImageData(img,0,0);
    return dst;
  }

  function boxBlurGray(srcCanvas, radius){
    // very small blur via canvas filter fallback
    const w=srcCanvas.width,h=srcCanvas.height;
    const out=document.createElement('canvas'); out.width=w; out.height=h;
    const ictx=srcCanvas.getContext('2d'); const octx=out.getContext('2d');
    octx.filter = `blur(${radius}px)`;
    octx.drawImage(srcCanvas,0,0);
    octx.filter = 'none';
    return out;
  }

  function adaptiveThreshold(srcCanvas){
    const blur = boxBlurGray(srcCanvas, 1);
    const w=srcCanvas.width,h=srcCanvas.height;
    const bctx=blur.getContext('2d'); const sctx=srcCanvas.getContext('2d');
    const bdat=bctx.getImageData(0,0,w,h); const sdat=sctx.getImageData(0,0,w,h);
    const bd=bdat.data, sd=sdat.data;
    for(let i=0;i<sd.length;i+=4){
      const v = sd[i] - bd[i];
      const o = v>0?255:0;
      sd[i]=sd[i+1]=sd[i+2]=o;
    }
    sctx.putImageData(sdat,0,0);
    return srcCanvas;
  }

  function rotateCanvas(src, angleDeg){
    const rad = angleDeg*Math.PI/180;
    const w=src.width,h=src.height;
    const out=document.createElement('canvas');
    out.width=w; out.height=h;
    const c=out.getContext('2d');
    c.fillStyle='#fff'; c.fillRect(0,0,w,h);
    c.translate(w/2,h/2); c.rotate(rad); c.drawImage(src,-w/2,-h/2);
    c.setTransform(1,0,0,1,0,0);
    return out;
  }

  function estimateSkewAngle(src){
    // projection profile variance across small angles
    const sctx=src.getContext('2d');
    const w=src.width,h=src.height; const img=sctx.getImageData(0,0,w,h); const d=img.data;
    function varianceFor(angle){
      const tmp=rotateCanvas(src, angle);
      const tctx=tmp.getContext('2d'); const tdat=tctx.getImageData(0,0,w,h).data;
      const rows=new Array(h).fill(0);
      for(let y=0;y<h;y++){
        let sum=0; const off=y*w*4;
        for(let x=0;x<w;x++){ sum += tdat[off + x*4]; }
        rows[y]=sum;
      }
      const mean = rows.reduce((a,b)=>a+b,0)/rows.length;
      let varc=0; for(const v of rows){ const dv=v-mean; varc+=dv*dv; }
      return varc/rows.length;
    }
    let bestAngle=0, bestScore=-Infinity;
    for(let a=-5;a<=5;a+=1){
      const v=varianceFor(a);
      if(v>bestScore){ bestScore=v; bestAngle=a; }
    }
    return bestAngle;
  }

  function parseLines(text){
    const out=[];
    const lines = text.split(/\r?\n/);
    for(const raw0 of lines){
      const raw = raw0.trim();
      if(!raw) continue;
      const u = raw.toUpperCase();
      if(/^(TOTAL|SUBTOTAL|GST|TAX|BALANCE|CHANGE)\b/.test(u)) continue;

      // Normalize
      let s = raw.replace(/[\u20B9₹]/g,'').replace(/\b(?:RS\.?|INR)\b/ig,'').replace(/\t/g,' ');
      s = s.replace(/[|]/g,' ').replace(/\s{2,}/g,' ').trim();

      // Quantity detection
      let quantity = null;
      const mQtyX = s.match(/\b[x×]\s*(\d+(?:\.\d+)?)\b/i);
      if(mQtyX){ quantity = parseFloat(mQtyX[1]); s = s.replace(mQtyX[0], '').trim(); }
      const mQtyUnit = s.match(/\b(\d+(?:\.\d+)?)\s*(kg|g|l|ml|pcs?|pack|dozen)\b/i);
      if(mQtyUnit){ quantity = quantity ?? parseFloat(mQtyUnit[1]); s = s.replace(mQtyUnit[0], mQtyUnit[2]).trim(); }

      // Price: last numeric-like token
      let price = null;
      const tokens = s.split(' ');
      for(let i=tokens.length-1;i>=0;i--){
        const t = tokens[i].replace(/[,]/g,'');
        const m = t.match(/^(-?\d+(?:\.\d{1,2})?)\/?-?$/);
        if(m){ price = parseFloat(m[1]); tokens.splice(i,1); break; }
      }
      const name = tokens.join(' ').replace(/\s{2,}/g,' ').trim() || raw;
      out.push({ raw, name, quantity, price });
    }
    return out;
  }

  async function runOfflineOCR(file, options){
    const langs = (options?.langs && options.langs.length ? options.langs : ['eng','hin']).join('+');
    const isPdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');

    const images = [];
    if(isPdf){
      await ensurePdfJs();
      const url = URL.createObjectURL(file);
      const pdf = await window.pdfjsLib.getDocument({ url, useWorkerFetch: false, isEvalSupported: false }).promise;
      const n = Math.min(pdf.numPages, 6); // limit
      for(let i=1;i<=n;i++){
        const page = await pdf.getPage(i);
        const viewport = page.getViewport({ scale: 2.0 });
        const c = document.createElement('canvas'); c.width=viewport.width|0; c.height=viewport.height|0;
        await page.render({ canvasContext: c.getContext('2d'), viewport }).promise;
        images.push(c);
      }
    } else {
      const url = URL.createObjectURL(file);
      const img = await loadImage(url);
      const c = document.createElement('canvas');
      // scale
      const maxW=1600; const scale=Math.min(1, maxW/img.width);
      c.width = Math.round(img.width*scale); c.height=Math.round(img.height*scale);
      const cctx=c.getContext('2d'); cctx.fillStyle='#fff'; cctx.fillRect(0,0,c.width,c.height);
      cctx.drawImage(img,0,0,c.width,c.height);
      images.push(c);
    }

    const processed = images.map((c)=>{ let x = toGrayscale(c); if(options?.deskew){ const a=estimateSkewAngle(x); if(Math.abs(a)>0.1) x=rotateCanvas(x,a); } if(options?.adaptiveThreshold){ x=adaptiveThreshold(x); } return x; });

    // preview first
    if(processed[0]){ canvas.width=processed[0].width; canvas.height=processed[0].height; ctx.drawImage(processed[0],0,0); }

    const worker = await window.Tesseract.createWorker({
      workerPath: '/vendor/tesseract/worker.min.js',
      corePath: '/vendor/tesseract/tesseract-core.wasm.js',
      langPath: '/vendor/tesseract/lang',
      cacheMethod: 'none',
      logger: (m)=>{ /* console.log(m); */ }
    });
    try{
      await worker.loadLanguage(langs);
      await worker.initialize(langs);
      await worker.setParameters({ tessedit_pageseg_mode: '6', preserve_interword_spaces: '1' });
      let fullText='';
      for(const c of processed){
        const { data } = await worker.recognize(c);
        fullText += (data?.text || '') + '\n';
      }
      const lines = parseLines(fullText);
      return { text: fullText, lines };
    } finally {
      await worker.terminate();
    }
  }

  // expose to window for reuse
  window.runOfflineOCR = runOfflineOCR;
  window.ensureVendors = ensureVendors;

})();
