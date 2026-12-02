// Shared client-side PDF export used across resume, admin summary reports, and advisor reports.
// Renders an element with html2canvas-pro, converts Tailwind v4 modern CSS colors (oklch/lab)
// into rgb() so html2canvas never crashes, and slices long content across A4 pages.

const MAX_PDF_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB
const HAS_MODERN_COLOR = /(?:oklch|oklab|lab|lch|color)\(/i;
const MODERN_COLOR_FN = /\b(?:oklch|oklab|lab|lch|color)\([^)]*\)/gi;

const COLOR_PROPS = [
  'color',
  'background-color',
  'background-image',
  'border-top-color',
  'border-right-color',
  'border-bottom-color',
  'border-left-color',
  'outline-color',
  'fill',
  'stroke',
  'box-shadow',
] as const;

let colorProbeCanvas: HTMLCanvasElement | null = null;
let colorProbeCtx: CanvasRenderingContext2D | null = null;

function modernColorToRgb(value: string): string {
  if (typeof document === 'undefined') return value;
  if (!colorProbeCanvas) {
    colorProbeCanvas = document.createElement('canvas');
    colorProbeCanvas.width = 1;
    colorProbeCanvas.height = 1;
    colorProbeCtx = colorProbeCanvas.getContext('2d', { willReadFrequently: true });
  }
  const ctx = colorProbeCtx;
  if (!ctx) return value;
  ctx.fillStyle = '#010203';
  ctx.fillStyle = value;
  if (ctx.fillStyle === '#010203') return value;
  ctx.clearRect(0, 0, 1, 1);
  ctx.fillRect(0, 0, 1, 1);
  const px = ctx.getImageData(0, 0, 1, 1).data;
  return `rgb(${px[0]}, ${px[1]}, ${px[2]})`;
}

function sanitizeClonedColors(element: HTMLElement, clone: Document): void {
  const originals = Array.from(element.querySelectorAll<HTMLElement>('*'));
  const clones = Array.from(clone.querySelectorAll<HTMLElement>('*'));
  const limit = Math.min(originals.length, clones.length);
  for (let i = 0; i < limit; i++) {
    const computed = getComputedStyle(originals[i]);
    for (const prop of COLOR_PROPS) {
      const value = computed.getPropertyValue(prop);
      if (value && HAS_MODERN_COLOR.test(value)) {
        clones[i].style.setProperty(
          prop,
          value.replace(MODERN_COLOR_FN, (match) => modernColorToRgb(match)),
        );
      }
    }
  }
}

/** Render an element into an A4 PDF blob (used by download + mobile share). */
export async function renderElementAsPdfBlob(element: HTMLElement): Promise<Blob> {
  const prevMaxHeight = element.style.maxHeight;
  const prevOverflow = element.style.overflow;
  const hidden: { el: HTMLElement; prev: string }[] = [];

  try {
    const [{ default: html2canvas }, { jsPDF }] = await Promise.all([
      import('html2canvas-pro'),
      import('jspdf'),
    ]);

    element.style.maxHeight = 'none';
    element.style.overflow = 'visible';
    element.querySelectorAll<HTMLElement>('[data-pdf-hide]').forEach((el) => {
      hidden.push({ el, prev: el.style.display });
      el.style.display = 'none';
    });

    await document.fonts?.ready;
    const canvas = await html2canvas(element, {
      scale: 2,
      backgroundColor: '#ffffff',
      useCORS: true,
      onclone: (doc) => sanitizeClonedColors(element, doc),
    });
    const imgData = canvas.toDataURL('image/png');
    const pdf = new jsPDF({ unit: 'mm', format: 'a4' });
    const pageW = pdf.internal.pageSize.getWidth();
    const pageH = pdf.internal.pageSize.getHeight();
    const margin = 10;
    const imgW = pageW - margin * 2;
    const imgH = (canvas.height * imgW) / canvas.width;

    if (imgH <= pageH - margin * 2) {
      pdf.addImage(imgData, 'PNG', margin, margin, imgW, imgH);
    } else {
      const pxPerMm = canvas.width / imgW;
      const pagePx = Math.floor((pageH - margin * 2) * pxPerMm);
      let done = 0;
      let first = true;
      while (done < canvas.height) {
        const sliceH = Math.min(pagePx, canvas.height - done);
        const slice = document.createElement('canvas');
        slice.width = canvas.width;
        slice.height = sliceH;
        slice
          .getContext('2d')
          ?.drawImage(canvas, 0, done, canvas.width, sliceH, 0, 0, canvas.width, sliceH);
        if (!first) pdf.addPage();
        pdf.addImage(
          slice.toDataURL('image/png'),
          'PNG',
          margin,
          margin,
          imgW,
          (sliceH * imgW) / canvas.width,
        );
        done += sliceH;
        first = false;
      }
    }

    const pdfBytes = pdf.output('arraybuffer');
    if (pdfBytes.byteLength > MAX_PDF_SIZE_BYTES) {
      throw new Error(
        `ไฟล์ PDF ใหญ่เกิน 5 MB (${Math.round(pdfBytes.byteLength / 1024 / 1024)} MB) กรุณาลดจำนวนรายการแล้วลองใหม่`,
      );
    }

    return new Blob([pdfBytes], { type: 'application/pdf' });
  } finally {
    hidden.forEach(({ el, prev }) => {
      el.style.display = prev;
    });
    element.style.maxHeight = prevMaxHeight;
    element.style.overflow = prevOverflow;
  }
}

export async function downloadElementAsPdf(element: HTMLElement, filename: string): Promise<void> {
  const blob = await renderElementAsPdfBlob(element);
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
