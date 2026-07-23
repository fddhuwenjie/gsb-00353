import type { CanvasElement, Point } from '@/types';

export function screenToWorld(
  screenX: number,
  screenY: number,
  zoom: number,
  offsetX: number,
  offsetY: number
): Point {
  return {
    x: (screenX - offsetX) / zoom,
    y: (screenY - offsetY) / zoom,
  };
}

export function worldToScreen(
  worldX: number,
  worldY: number,
  zoom: number,
  offsetX: number,
  offsetY: number
): Point {
  return {
    x: worldX * zoom + offsetX,
    y: worldY * zoom + offsetY,
  };
}

export function getElementBounds(element: CanvasElement): {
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

export function isPointInElement(
  x: number,
  y: number,
  element: CanvasElement,
  tolerance: number = 5
): boolean {
  if (element.type === 'pen' && element.points) {
    for (let i = 0; i < element.points.length - 1; i++) {
      const p1 = element.points[i];
      const p2 = element.points[i + 1];
      const dist = pointToLineDistance(x, y, p1.x, p1.y, p2.x, p2.y);
      if (dist < tolerance + (element.strokeWidth || 3) / 2) {
        return true;
      }
    }
    return false;
  }

  const bounds = getElementBounds(element);
  return (
    x >= bounds.minX - tolerance &&
    x <= bounds.maxX + tolerance &&
    y >= bounds.minY - tolerance &&
    y <= bounds.maxY + tolerance
  );
}

function pointToLineDistance(
  px: number,
  py: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number
): number {
  const A = px - x1;
  const B = py - y1;
  const C = x2 - x1;
  const D = y2 - y1;

  const dot = A * C + B * D;
  const lenSq = C * C + D * D;
  let param = -1;

  if (lenSq !== 0) param = dot / lenSq;

  let xx, yy;

  if (param < 0) {
    xx = x1;
    yy = y1;
  } else if (param > 1) {
    xx = x2;
    yy = y2;
  } else {
    xx = x1 + param * C;
    yy = y1 + param * D;
  }

  const dx = px - xx;
  const dy = py - yy;
  return Math.sqrt(dx * dx + dy * dy);
}

export function drawElement(
  ctx: CanvasRenderingContext2D,
  element: CanvasElement
): void {
  ctx.save();
  ctx.globalAlpha = element.opacity ?? 1;

  const centerX = element.x + element.width / 2;
  const centerY = element.y + element.height / 2;

  if (element.rotation) {
    ctx.translate(centerX, centerY);
    ctx.rotate((element.rotation * Math.PI) / 180);
    ctx.translate(-centerX, -centerY);
  }

  ctx.strokeStyle = element.strokeColor || '#1F2937';
  ctx.fillStyle = element.fillColor || 'transparent';
  ctx.lineWidth = element.strokeWidth || 3;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  switch (element.type) {
    case 'pen':
      drawPen(ctx, element);
      break;
    case 'line':
      drawLine(ctx, element);
      break;
    case 'rectangle':
      drawRectangle(ctx, element);
      break;
    case 'ellipse':
      drawEllipse(ctx, element);
      break;
    case 'arrow':
      drawArrow(ctx, element);
      break;
    case 'text':
      drawText(ctx, element);
      break;
    case 'sticky':
      drawSticky(ctx, element);
      break;
  }

  ctx.restore();
}

function drawPen(ctx: CanvasRenderingContext2D, element: CanvasElement): void {
  if (!element.points || element.points.length < 2) return;

  ctx.beginPath();
  ctx.moveTo(element.points[0].x, element.points[0].y);

  for (let i = 1; i < element.points.length; i++) {
    ctx.lineTo(element.points[i].x, element.points[i].y);
  }
  ctx.stroke();
}

function drawLine(ctx: CanvasRenderingContext2D, element: CanvasElement): void {
  ctx.beginPath();
  ctx.moveTo(element.x, element.y);
  ctx.lineTo(element.x + element.width, element.y + element.height);
  ctx.stroke();
}

function drawRectangle(ctx: CanvasRenderingContext2D, element: CanvasElement): void {
  if (element.fillColor && element.fillColor !== 'transparent') {
    ctx.fillRect(element.x, element.y, element.width, element.height);
  }
  ctx.strokeRect(element.x, element.y, element.width, element.height);
}

function drawEllipse(ctx: CanvasRenderingContext2D, element: CanvasElement): void {
  const centerX = element.x + element.width / 2;
  const centerY = element.y + element.height / 2;
  const radiusX = Math.abs(element.width) / 2;
  const radiusY = Math.abs(element.height) / 2;

  ctx.beginPath();
  ctx.ellipse(centerX, centerY, radiusX, radiusY, 0, 0, Math.PI * 2);
  
  if (element.fillColor && element.fillColor !== 'transparent') {
    ctx.fill();
  }
  ctx.stroke();
}

function drawArrow(ctx: CanvasRenderingContext2D, element: CanvasElement): void {
  const endX = element.x + element.width;
  const endY = element.y + element.height;
  
  ctx.beginPath();
  ctx.moveTo(element.x, element.y);
  ctx.lineTo(endX, endY);
  ctx.stroke();

  const angle = Math.atan2(element.height, element.width);
  const headLength = 15;
  
  ctx.beginPath();
  ctx.moveTo(endX, endY);
  ctx.lineTo(
    endX - headLength * Math.cos(angle - Math.PI / 6),
    endY - headLength * Math.sin(angle - Math.PI / 6)
  );
  ctx.moveTo(endX, endY);
  ctx.lineTo(
    endX - headLength * Math.cos(angle + Math.PI / 6),
    endY - headLength * Math.sin(angle + Math.PI / 6)
  );
  ctx.stroke();
}

function drawText(ctx: CanvasRenderingContext2D, element: CanvasElement): void {
  if (!element.text) return;
  
  ctx.font = `${element.fontSize || 16}px sans-serif`;
  ctx.fillStyle = element.strokeColor || '#1F2937';
  ctx.textBaseline = 'top';
  
  const lines = element.text.split('\n');
  const lineHeight = (element.fontSize || 16) * 1.2;
  
  lines.forEach((line, index) => {
    ctx.fillText(line, element.x, element.y + index * lineHeight);
  });
}

function drawSticky(ctx: CanvasRenderingContext2D, element: CanvasElement): void {
  ctx.fillStyle = element.stickyColor || '#FEF3C7';
  ctx.fillRect(element.x, element.y, element.width, element.height);
  
  ctx.strokeStyle = 'rgba(0,0,0,0.1)';
  ctx.lineWidth = 1;
  ctx.strokeRect(element.x, element.y, element.width, element.height);

  if (element.text) {
    ctx.font = `${element.fontSize || 14}px sans-serif`;
    ctx.fillStyle = '#1F2937';
    ctx.textBaseline = 'top';
    
    const lines = element.text.split('\n');
    const lineHeight = (element.fontSize || 14) * 1.2;
    const padding = 10;
    
    lines.forEach((line, index) => {
      ctx.fillText(
        line,
        element.x + padding,
        element.y + padding + index * lineHeight
      );
    });
  }
}

export function drawSelectionBox(
  ctx: CanvasRenderingContext2D,
  element: CanvasElement,
  zoom: number
): void {
  const bounds = getElementBounds(element);
  const padding = 5 / zoom;
  
  ctx.save();
  ctx.strokeStyle = '#3B82F6';
  ctx.lineWidth = 1 / zoom;
  ctx.setLineDash([5 / zoom, 5 / zoom]);
  
  ctx.strokeRect(
    bounds.minX - padding,
    bounds.minY - padding,
    bounds.maxX - bounds.minX + padding * 2,
    bounds.maxY - bounds.minY + padding * 2
  );
  
  ctx.setLineDash([]);
  ctx.fillStyle = '#3B82F6';
  
  const handleSize = 6 / zoom;
  const handles = [
    { x: bounds.minX, y: bounds.minY },
    { x: bounds.maxX, y: bounds.minY },
    { x: bounds.minX, y: bounds.maxY },
    { x: bounds.maxX, y: bounds.maxY },
    { x: (bounds.minX + bounds.maxX) / 2, y: bounds.minY },
    { x: (bounds.minX + bounds.maxX) / 2, y: bounds.maxY },
    { x: bounds.minX, y: (bounds.minY + bounds.maxY) / 2 },
    { x: bounds.maxX, y: (bounds.minY + bounds.maxY) / 2 },
  ];
  
  handles.forEach((handle) => {
    ctx.fillRect(
      handle.x - handleSize / 2 - padding,
      handle.y - handleSize / 2 - padding,
      handleSize,
      handleSize
    );
  });
  
  ctx.restore();
}

export function drawGrid(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  zoom: number,
  offsetX: number,
  offsetY: number
): void {
  ctx.save();
  ctx.strokeStyle = '#E5E7EB';
  ctx.lineWidth = 0.5;

  const gridSize = 50 * zoom;
  const startX = -(offsetX % gridSize);
  const startY = -(offsetY % gridSize);

  ctx.beginPath();
  for (let x = startX; x < width; x += gridSize) {
    ctx.moveTo(x, 0);
    ctx.lineTo(x, height);
  }
  for (let y = startY; y < height; y += gridSize) {
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
  }
  ctx.stroke();

  ctx.restore();
}
