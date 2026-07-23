import type { CanvasElement, AlignmentGuide } from '@/types';

export function calculateAlignmentGuides(
  draggedElement: CanvasElement,
  allElements: CanvasElement[],
  threshold: number = 5
): AlignmentGuide[] {
  const guides: AlignmentGuide[] = [];
  const others = allElements.filter((el) => el.id !== draggedElement.id);

  const dragCX = draggedElement.x + draggedElement.width / 2;
  const dragCY = draggedElement.y + draggedElement.height / 2;
  const dragLeft = draggedElement.x;
  const dragRight = draggedElement.x + draggedElement.width;
  const dragTop = draggedElement.y;
  const dragBottom = draggedElement.y + draggedElement.height;

  for (const other of others) {
    const otherCX = other.x + other.width / 2;
    const otherCY = other.y + other.height / 2;
    const otherLeft = other.x;
    const otherRight = other.x + other.width;
    const otherTop = other.y;
    const otherBottom = other.y + other.height;

    const allYs = [dragTop, dragBottom, dragCY, otherTop, otherBottom, otherCY];
    const allXs = [dragLeft, dragRight, dragCX, otherLeft, otherRight, otherCX];

    if (Math.abs(dragCX - otherCX) < threshold) {
      guides.push({
        type: 'vertical',
        position: otherCX,
        start: Math.min(...allYs),
        end: Math.max(...allYs),
      });
    }

    if (Math.abs(dragCY - otherCY) < threshold) {
      guides.push({
        type: 'horizontal',
        position: otherCY,
        start: Math.min(...allXs),
        end: Math.max(...allXs),
      });
    }

    if (Math.abs(dragLeft - otherLeft) < threshold) {
      guides.push({
        type: 'vertical',
        position: otherLeft,
        start: Math.min(...allYs),
        end: Math.max(...allYs),
      });
    }

    if (Math.abs(dragRight - otherRight) < threshold) {
      guides.push({
        type: 'vertical',
        position: otherRight,
        start: Math.min(...allYs),
        end: Math.max(...allYs),
      });
    }

    if (Math.abs(dragTop - otherTop) < threshold) {
      guides.push({
        type: 'horizontal',
        position: otherTop,
        start: Math.min(...allXs),
        end: Math.max(...allXs),
      });
    }

    if (Math.abs(dragBottom - otherBottom) < threshold) {
      guides.push({
        type: 'horizontal',
        position: otherBottom,
        start: Math.min(...allXs),
        end: Math.max(...allXs),
      });
    }
  }

  return guides;
}

export function snapToAlignment(
  draggedElement: CanvasElement,
  allElements: CanvasElement[],
  threshold: number = 5
): Partial<CanvasElement> {
  const result: Partial<CanvasElement> = {};
  const others = allElements.filter((el) => el.id !== draggedElement.id);

  let bestDx = Infinity;
  let bestDy = Infinity;
  let snapX: number | null = null;
  let snapY: number | null = null;

  const dragCX = draggedElement.x + draggedElement.width / 2;
  const dragCY = draggedElement.y + draggedElement.height / 2;

  for (const other of others) {
    const otherCX = other.x + other.width / 2;
    const otherCY = other.y + other.height / 2;

    const dx1 = otherCX - dragCX;
    if (Math.abs(dx1) < threshold && Math.abs(dx1) < Math.abs(bestDx)) {
      bestDx = dx1;
      snapX = otherCX - draggedElement.width / 2;
    }

    const dx2 = other.x - draggedElement.x;
    if (Math.abs(dx2) < threshold && Math.abs(dx2) < Math.abs(bestDx)) {
      bestDx = dx2;
      snapX = other.x;
    }

    const dx3 = (other.x + other.width) - (draggedElement.x + draggedElement.width);
    if (Math.abs(dx3) < threshold && Math.abs(dx3) < Math.abs(bestDx)) {
      bestDx = dx3;
      snapX = (other.x + other.width) - draggedElement.width;
    }

    const dy1 = otherCY - dragCY;
    if (Math.abs(dy1) < threshold && Math.abs(dy1) < Math.abs(bestDy)) {
      bestDy = dy1;
      snapY = otherCY - draggedElement.height / 2;
    }

    const dy2 = other.y - draggedElement.y;
    if (Math.abs(dy2) < threshold && Math.abs(dy2) < Math.abs(bestDy)) {
      bestDy = dy2;
      snapY = other.y;
    }

    const dy3 = (other.y + other.height) - (draggedElement.y + draggedElement.height);
    if (Math.abs(dy3) < threshold && Math.abs(dy3) < Math.abs(bestDy)) {
      bestDy = dy3;
      snapY = (other.y + other.height) - draggedElement.height;
    }
  }

  if (snapX !== null) result.x = snapX;
  if (snapY !== null) result.y = snapY;

  return result;
}

export function alignElements(
  elements: CanvasElement[],
  direction: 'left' | 'centerH' | 'right' | 'top' | 'centerV' | 'bottom'
): CanvasElement[] {
  if (elements.length < 2) return elements;

  switch (direction) {
    case 'left': {
      const minX = Math.min(...elements.map((el) => el.x));
      return elements.map((el) => ({ ...el, x: minX }));
    }
    case 'centerH': {
      const avgCenterX = elements.reduce((sum, el) => sum + el.x + el.width / 2, 0) / elements.length;
      return elements.map((el) => ({ ...el, x: avgCenterX - el.width / 2 }));
    }
    case 'right': {
      const maxRight = Math.max(...elements.map((el) => el.x + el.width));
      return elements.map((el) => ({ ...el, x: maxRight - el.width }));
    }
    case 'top': {
      const minY = Math.min(...elements.map((el) => el.y));
      return elements.map((el) => ({ ...el, y: minY }));
    }
    case 'centerV': {
      const avgCenterY = elements.reduce((sum, el) => sum + el.y + el.height / 2, 0) / elements.length;
      return elements.map((el) => ({ ...el, y: avgCenterY - el.height / 2 }));
    }
    case 'bottom': {
      const maxBottom = Math.max(...elements.map((el) => el.y + el.height));
      return elements.map((el) => ({ ...el, y: maxBottom - el.height }));
    }
  }
}

export function distributeElements(
  elements: CanvasElement[],
  direction: 'horizontal' | 'vertical'
): CanvasElement[] {
  if (elements.length < 3) return elements;

  if (direction === 'horizontal') {
    const sorted = [...elements].sort((a, b) => a.x - b.x);
    const leftmost = sorted[0].x;
    const rightmost = sorted[sorted.length - 1].x + sorted[sorted.length - 1].width;
    const totalWidth = sorted.reduce((sum, el) => sum + el.width, 0);
    const gap = (rightmost - leftmost - totalWidth) / (sorted.length - 1);
    let currentX = leftmost;
    return sorted.map((el) => {
      const aligned = { ...el, x: currentX };
      currentX += el.width + gap;
      return aligned;
    });
  } else {
    const sorted = [...elements].sort((a, b) => a.y - b.y);
    const topmost = sorted[0].y;
    const bottommost = sorted[sorted.length - 1].y + sorted[sorted.length - 1].height;
    const totalHeight = sorted.reduce((sum, el) => sum + el.height, 0);
    const gap = (bottommost - topmost - totalHeight) / (sorted.length - 1);
    let currentY = topmost;
    return sorted.map((el) => {
      const aligned = { ...el, y: currentY };
      currentY += el.height + gap;
      return aligned;
    });
  }
}
