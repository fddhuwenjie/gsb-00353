import type { CanvasElement } from '@/types';
import { drawElement } from './canvas';

export function exportToPNG(
  elements: CanvasElement[],
  scale: number = 2
): string {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d')!;

  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  elements.forEach((el) => {
    const bounds = getElementBounds(el);
    minX = Math.min(minX, bounds.minX);
    minY = Math.min(minY, bounds.minY);
    maxX = Math.max(maxX, bounds.maxX);
    maxY = Math.max(maxY, bounds.maxY);
  });

  if (minX === Infinity) {
    minX = 0; minY = 0; maxX = 800; maxY = 600;
  }

  const padding = 50;
  const width = (maxX - minX + padding * 2) * scale;
  const height = (maxY - minY + padding * 2) * scale;

  canvas.width = width;
  canvas.height = height;

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, width, height);

  ctx.scale(scale, scale);
  ctx.translate(-minX + padding, -minY + padding);

  const sorted = [...elements].sort((a, b) => a.zIndex - b.zIndex);
  sorted.forEach((el) => drawElement(ctx, el));

  return canvas.toDataURL('image/png');
}

export function exportToSVG(elements: CanvasElement[]): string {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  elements.forEach((el) => {
    const bounds = getElementBounds(el);
    minX = Math.min(minX, bounds.minX);
    minY = Math.min(minY, bounds.minY);
    maxX = Math.max(maxX, bounds.maxX);
    maxY = Math.max(maxY, bounds.maxY);
  });

  if (minX === Infinity) {
    minX = 0; minY = 0; maxX = 800; maxY = 600;
  }

  const padding = 50;
  const width = maxX - minX + padding * 2;
  const height = maxY - minY + padding * 2;

  let svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
  <rect width="100%" height="100%" fill="white"/>
  <g transform="translate(${padding - minX}, ${padding - minY})">
`;

  const sorted = [...elements].sort((a, b) => a.zIndex - b.zIndex);
  sorted.forEach((el) => {
    svg += elementToSVG(el);
  });

  svg += `  </g>
</svg>`;

  return svg;
}

function elementToSVG(element: CanvasElement): string {
  const opacity = element.opacity ?? 1;
  const stroke = element.strokeColor || '#1F2937';
  const strokeWidth = element.strokeWidth || 3;
  const fill = element.fillColor || 'none';

  let transform = '';
  if (element.rotation) {
    const cx = element.x + element.width / 2;
    const cy = element.y + element.height / 2;
    transform = ` transform="rotate(${element.rotation} ${cx} ${cy})"`;
  }

  switch (element.type) {
    case 'pen':
      if (!element.points || element.points.length < 2) return '';
      const path = element.points.map((p, i) => 
        `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`
      ).join(' ');
      return `    <path d="${path}" stroke="${stroke}" stroke-width="${strokeWidth}" fill="none" opacity="${opacity}" stroke-linecap="round" stroke-linejoin="round"${transform}/>\n`;

    case 'line':
      return `    <line x1="${element.x}" y1="${element.y}" x2="${element.x + element.width}" y2="${element.y + element.height}" stroke="${stroke}" stroke-width="${strokeWidth}" opacity="${opacity}" stroke-linecap="round"${transform}/>\n`;

    case 'rectangle':
      return `    <rect x="${element.x}" y="${element.y}" width="${element.width}" height="${element.height}" stroke="${stroke}" stroke-width="${strokeWidth}" fill="${fill}" opacity="${opacity}"${transform}/>\n`;

    case 'ellipse':
      const cx = element.x + element.width / 2;
      const cy = element.y + element.height / 2;
      const rx = Math.abs(element.width) / 2;
      const ry = Math.abs(element.height) / 2;
      return `    <ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" stroke="${stroke}" stroke-width="${strokeWidth}" fill="${fill}" opacity="${opacity}"${transform}/>\n`;

    case 'arrow':
      const endX = element.x + element.width;
      const endY = element.y + element.height;
      const angle = Math.atan2(element.height, element.width);
      const headLength = 15;
      const arrowPath = `
        M ${element.x} ${element.y}
        L ${endX} ${endY}
        M ${endX} ${endY}
        L ${endX - headLength * Math.cos(angle - Math.PI / 6)} ${endY - headLength * Math.sin(angle - Math.PI / 6)}
        M ${endX} ${endY}
        L ${endX - headLength * Math.cos(angle + Math.PI / 6)} ${endY - headLength * Math.sin(angle + Math.PI / 6)}
      `;
      return `    <path d="${arrowPath.trim()}" stroke="${stroke}" stroke-width="${strokeWidth}" fill="none" opacity="${opacity}" stroke-linecap="round" stroke-linejoin="round"${transform}/>\n`;

    case 'text':
      if (!element.text) return '';
      const lines = element.text.split('\n');
      const lineHeight = (element.fontSize || 16) * 1.2;
      return lines.map((line, i) => 
        `    <text x="${element.x}" y="${element.y + i * lineHeight}" font-family="sans-serif" font-size="${element.fontSize || 16}" fill="${stroke}" opacity="${opacity}" dominant-baseline="text-top"${transform}>${escapeXml(line)}</text>\n`
      ).join('');

    case 'sticky':
      const stickyFill = element.stickyColor || '#FEF3C7';
      let stickyContent = `    <rect x="${element.x}" y="${element.y}" width="${element.width}" height="${element.height}" fill="${stickyFill}" stroke="rgba(0,0,0,0.1)" stroke-width="1"${transform}/>\n`;
      if (element.text) {
        const stickyLines = element.text.split('\n');
        const stickyLineHeight = (element.fontSize || 14) * 1.2;
        const pad = 10;
        stickyContent += stickyLines.map((line, i) => 
          `    <text x="${element.x + pad}" y="${element.y + pad + i * stickyLineHeight}" font-family="sans-serif" font-size="${element.fontSize || 14}" fill="#1F2937" dominant-baseline="text-top"${transform}>${escapeXml(line)}</text>\n`
        ).join('');
      }
      return stickyContent;

    default:
      return '';
  }
}

export function exportToJSON(elements: CanvasElement[]): string {
  return JSON.stringify(elements, null, 2);
}

export function downloadFile(data: string, filename: string, mimeType: string): void {
  const blob = new Blob([data], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function getElementBounds(element: CanvasElement): {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
} {
  if (element.type === 'pen' && element.points && element.points.length > 0) {
    const xs = element.points.map((p) => p.x);
    const ys = element.points.map((p) => p.y);
    return {
      minX: Math.min(...xs),
      minY: Math.min(...ys),
      maxX: Math.max(...xs),
      maxY: Math.max(...ys),
    };
  }
  return {
    minX: element.x,
    minY: element.y,
    maxX: element.x + element.width,
    maxY: element.y + element.height,
  };
}

function escapeXml(str: string): string {
  return str.replace(/[<>&'"]/g, (c) => {
    switch (c) {
      case '<': return '&lt;';
      case '>': return '&gt;';
      case '&': return '&amp;';
      case '\'': return '&apos;';
      case '"': return '&quot;';
      default: return c;
    }
  });
}
