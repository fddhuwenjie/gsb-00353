import { useRef, useEffect, useState, useCallback } from 'react';
import { v4 as uuidv4 } from 'uuid';
import { useBoardStore } from '../store/useBoardStore';
import { useWebSocket } from '../hooks/useWebSocket';
import {
  drawElement,
  drawGrid,
  drawSelectionBox,
  screenToWorld,
  isPointInElement,
  getElementBounds,
} from '../utils/canvas';
import { calculateAlignmentGuides, snapToAlignment } from '../utils/alignment';
import type { CanvasElement, Point } from '@/types';

interface CanvasProps {
  boardId: string;
  isReadOnly?: boolean;
}

type DrawingState = {
  isDrawing: boolean;
  startPoint: Point | null;
  currentElement: CanvasElement | null;
  tempPoints: Point[];
};

type DragState = {
  isDragging: boolean;
  elementId: string | null;
  startX: number;
  startY: number;
  origX: number;
  origY: number;
};

export function Canvas({ boardId, isReadOnly }: CanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [drawingState, setDrawingState] = useState<DrawingState>({
    isDrawing: false,
    startPoint: null,
    currentElement: null,
    tempPoints: [],
  });
  const [dragState, setDragState] = useState<DragState>({
    isDragging: false,
    elementId: null,
    startX: 0,
    startY: 0,
    origX: 0,
    origY: 0,
  });
  const [isPanning, setIsPanning] = useState(false);
  const [lastPanPoint, setLastPanPoint] = useState<Point | null>(null);
  const [textInputPos, setTextInputPos] = useState<Point | null>(null);
  const textInputRef = useRef<HTMLInputElement>(null);
  const [selectionBox, setSelectionBox] = useState<{ startX: number; startY: number; endX: number; endY: number } | null>(null);

  const {
    elements,
    toolState,
    viewport,
    selection,
    setViewport,
    setSelection,
    addElement,
    updateElement,
    deleteElement,
    addComment,
    users,
    currentUser,
    clearSelection,
    alignmentGuides,
    setAlignmentGuides,
    setSelectedElementIds,
    comments,
    toggleElementLock,
  } = useBoardStore();

  const {
    sendCursorUpdate,
    sendElementAdd,
    sendElementUpdate,
    sendElementDelete,
    sendElementLock,
    sendElementUnlock,
    sendCommentAdd,
  } = useWebSocket(boardId);

  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    const resizeCanvas = () => {
      canvas.width = container.clientWidth;
      canvas.height = container.clientHeight;
    };

    resizeCanvas();
    window.addEventListener('resize', resizeCanvas);
    return () => window.removeEventListener('resize', resizeCanvas);
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.fillStyle = '#FAFAFA';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    drawGrid(ctx, canvas.width, canvas.height, viewport.zoom, viewport.offsetX, viewport.offsetY);

    ctx.save();
    ctx.translate(viewport.offsetX, viewport.offsetY);
    ctx.scale(viewport.zoom, viewport.zoom);

    const sortedElements = [...elements].sort((a, b) => a.zIndex - b.zIndex);
    sortedElements.forEach((element) => {
      drawElement(ctx, element);

      if (element.lockedBy) {
        const locker = users.find(u => u.id === element.lockedBy);
        if (locker) {
          const bounds = getElementBounds(element);
          const iconX = bounds.maxX - 14;
          const iconY = bounds.minY - 14;
          ctx.fillStyle = locker.color;
          ctx.beginPath();
          ctx.arc(iconX + 7, iconY + 7, 9, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#FFFFFF';
          ctx.font = 'bold 10px sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(locker.name.charAt(0), iconX + 7, iconY + 7);
          ctx.textAlign = 'start';
          ctx.textBaseline = 'alphabetic';
        }
      }
    });

    if (selection.selectedElementId) {
      const selectedElement = elements.find((el) => el.id === selection.selectedElementId);
      if (selectedElement) {
        drawSelectionBox(ctx, selectedElement, viewport.zoom);
      }
    }

    if (selection.selectedElementIds.length > 1) {
      selection.selectedElementIds.forEach(id => {
        const el = elements.find(e => e.id === id);
        if (el) {
          drawSelectionBox(ctx, el, viewport.zoom);
        }
      });
    }

    if (drawingState.currentElement) {
      drawElement(ctx, drawingState.currentElement);
    }

    ctx.restore();

    if (alignmentGuides.length > 0) {
      ctx.save();
      ctx.strokeStyle = '#EF4444';
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 4]);
      alignmentGuides.forEach(guide => {
        ctx.beginPath();
        if (guide.type === 'horizontal') {
          const y = guide.position * viewport.zoom + viewport.offsetY;
          const startX = guide.start * viewport.zoom + viewport.offsetX;
          const endX = guide.end * viewport.zoom + viewport.offsetX;
          ctx.moveTo(startX, y);
          ctx.lineTo(endX, y);
        } else {
          const x = guide.position * viewport.zoom + viewport.offsetX;
          const startY = guide.start * viewport.zoom + viewport.offsetY;
          const endY = guide.end * viewport.zoom + viewport.offsetY;
          ctx.moveTo(x, startY);
          ctx.lineTo(x, endY);
        }
        ctx.stroke();
      });
      ctx.restore();
    }

    ctx.save();
    ctx.translate(viewport.offsetX, viewport.offsetY);
    ctx.scale(viewport.zoom, viewport.zoom);
    comments.forEach(comment => {
      if (!comment.resolved) {
        ctx.fillStyle = '#EF4444';
        ctx.beginPath();
        ctx.arc(comment.x, comment.y, 8, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#FFFFFF';
        ctx.font = 'bold 9px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const replyCount = comment.replies?.length || 0;
        ctx.fillText(replyCount > 0 ? `${replyCount + 1}` : '1', comment.x, comment.y);
        ctx.textAlign = 'start';
        ctx.textBaseline = 'alphabetic';
      }
    });
    ctx.restore();

    users.forEach((user) => {
      if (user.id !== currentUser?.id) {
        const screenX = user.cursor.x * viewport.zoom + viewport.offsetX;
        const screenY = user.cursor.y * viewport.zoom + viewport.offsetY;

        ctx.save();
        ctx.fillStyle = user.color;
        ctx.beginPath();
        ctx.moveTo(screenX, screenY);
        ctx.lineTo(screenX + 12, screenY + 4);
        ctx.lineTo(screenX + 8, screenY + 12);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = user.color;
        ctx.fillRect(screenX + 10, screenY + 10, user.name.length * 10 + 16, 20);
        ctx.fillStyle = '#FFFFFF';
        ctx.font = '12px sans-serif';
        ctx.fillText(user.name, screenX + 18, screenY + 25);
        ctx.restore();
      }
    });
  }, [elements, viewport, selection, drawingState.currentElement, users, currentUser, alignmentGuides, comments]);

  const getCanvasCoords = useCallback(
    (e: React.MouseEvent): Point => {
      const canvas = canvasRef.current;
      if (!canvas) return { x: 0, y: 0 };

      const rect = canvas.getBoundingClientRect();
      const screenX = e.clientX - rect.left;
      const screenY = e.clientY - rect.top;

      return screenToWorld(screenX, screenY, viewport.zoom, viewport.offsetX, viewport.offsetY);
    },
    [viewport]
  );

  const handleMouseDown = useCallback(
    (e: React.MouseEvent) => {
      if (isReadOnly) return;
      const worldPos = getCanvasCoords(e);

      if (e.button === 1 || (e.button === 0 && e.altKey)) {
        setIsPanning(true);
        setLastPanPoint({ x: e.clientX, y: e.clientY });
        return;
      }

      if (toolState.currentTool === 'select') {
        const clickedElement = [...elements]
          .sort((a, b) => b.zIndex - a.zIndex)
          .find((el) => isPointInElement(worldPos.x, worldPos.y, el));

        if (clickedElement) {
          if (clickedElement.lockedBy && clickedElement.lockedBy !== currentUser?.id) {
            return;
          }
          if (e.shiftKey) {
            const currentIds = selection.selectedElementIds || [];
            const newIds = currentIds.includes(clickedElement.id)
              ? currentIds.filter(id => id !== clickedElement.id)
              : [...currentIds, clickedElement.id];
            setSelectedElementIds(newIds);
            setSelection({ selectedElementId: clickedElement.id, selectedElementIds: newIds });
          } else {
            setSelection({ selectedElementId: clickedElement.id, selectedElementIds: [clickedElement.id] });
            setDragState({
              isDragging: true,
              elementId: clickedElement.id,
              startX: worldPos.x,
              startY: worldPos.y,
              origX: clickedElement.x,
              origY: clickedElement.y,
            });
          }
        } else {
          clearSelection();
          setSelection({ selectedElementIds: [] });
          setSelectionBox({ startX: worldPos.x, startY: worldPos.y, endX: worldPos.x, endY: worldPos.y });
        }
        return;
      }

      if (toolState.currentTool === 'text') {
        setTextInputPos(worldPos);
        return;
      }

      const maxZ = Math.max(...elements.map((el) => el.zIndex), 0);
      const baseElement = {
        id: uuidv4(),
        x: worldPos.x,
        y: worldPos.y,
        width: 0,
        height: 0,
        rotation: 0,
        zIndex: maxZ + 1,
        strokeColor: toolState.strokeColor,
        strokeWidth: toolState.strokeWidth,
        fillColor: toolState.fillColor,
        opacity: toolState.opacity,
      };

      let newElement: CanvasElement | null = null;

      switch (toolState.currentTool) {
        case 'pen':
          newElement = {
            ...baseElement,
            type: 'pen',
            points: [{ x: worldPos.x, y: worldPos.y }],
          };
          break;
        case 'line':
          newElement = { ...baseElement, type: 'line' };
          break;
        case 'rectangle':
          newElement = { ...baseElement, type: 'rectangle' };
          break;
        case 'ellipse':
          newElement = { ...baseElement, type: 'ellipse' };
          break;
        case 'arrow':
          newElement = { ...baseElement, type: 'arrow' };
          break;
        case 'sticky':
          newElement = {
            ...baseElement,
            type: 'sticky',
            width: 200,
            height: 150,
            stickyColor: toolState.stickyColor,
            fontSize: 14,
            text: '',
          };
          break;
        case 'eraser':
          const elementsToDelete = elements.filter((el) =>
            isPointInElement(worldPos.x, worldPos.y, el, toolState.strokeWidth)
          );
          elementsToDelete.forEach((el) => {
            deleteElement(el.id);
            sendElementDelete(el.id);
          });
          return;
      }

      if (newElement) {
        setDrawingState({
          isDrawing: true,
          startPoint: worldPos,
          currentElement: newElement,
          tempPoints: newElement.points ? [...newElement.points] : [],
        });
      }
    },
    [toolState, elements, getCanvasCoords, setSelection, clearSelection, deleteElement, sendElementDelete, currentUser, selection.selectedElementIds, setSelectedElementIds, isReadOnly]
  );

  const handleMouseMove = useCallback(
    (e: React.MouseEvent) => {
      if (isReadOnly) return;
      const worldPos = getCanvasCoords(e);

      if (currentUser) {
        sendCursorUpdate(worldPos.x, worldPos.y);
      }

      if (isPanning && lastPanPoint) {
        const dx = e.clientX - lastPanPoint.x;
        const dy = e.clientY - lastPanPoint.y;
        setViewport({
          offsetX: viewport.offsetX + dx,
          offsetY: viewport.offsetY + dy,
        });
        setLastPanPoint({ x: e.clientX, y: e.clientY });
        return;
      }

      if (dragState.isDragging && dragState.elementId) {
        const dx = worldPos.x - dragState.startX;
        const dy = worldPos.y - dragState.startY;
        const newX = dragState.origX + dx;
        const newY = dragState.origY + dy;
        const el = elements.find(e => e.id === dragState.elementId);
        if (el) {
          const movedEl = { ...el, x: newX, y: newY };
          const guides = calculateAlignmentGuides(movedEl, elements);
          setAlignmentGuides(guides);
          const snapped = snapToAlignment(movedEl, elements);
          updateElement(el.id, { x: snapped.x ?? newX, y: snapped.y ?? newY });
        }
        return;
      }

      if (selectionBox) {
        setSelectionBox(prev => prev ? { ...prev, endX: worldPos.x, endY: worldPos.y } : null);
        return;
      }

      if (!drawingState.isDrawing || !drawingState.currentElement || !drawingState.startPoint) return;

      const { startPoint, currentElement, tempPoints } = drawingState;

      let updatedElement: CanvasElement | null = null;

      switch (currentElement.type) {
        case 'pen':
          const newPoints = [...tempPoints, { x: worldPos.x, y: worldPos.y }];
          updatedElement = {
            ...currentElement,
            points: newPoints,
          };
          setDrawingState((prev) => ({ ...prev, tempPoints: newPoints, currentElement: updatedElement }));
          break;

        case 'line':
        case 'arrow':
          updatedElement = {
            ...currentElement,
            width: worldPos.x - startPoint.x,
            height: worldPos.y - startPoint.y,
          };
          break;

        case 'rectangle':
        case 'ellipse':
          updatedElement = {
            ...currentElement,
            width: worldPos.x - startPoint.x,
            height: worldPos.y - startPoint.y,
          };
          break;

        case 'eraser':
          const elementsToDelete = elements.filter((el) =>
            isPointInElement(worldPos.x, worldPos.y, el, toolState.strokeWidth) &&
            (!el.lockedBy || el.lockedBy === currentUser?.id)
          );
          elementsToDelete.forEach((el) => {
            deleteElement(el.id);
            sendElementDelete(el.id);
          });
          break;
      }

      if (updatedElement && currentElement.type !== 'pen') {
        setDrawingState((prev) => ({ ...prev, currentElement: updatedElement! }));
      }
    },
    [
      getCanvasCoords,
      currentUser,
      isPanning,
      lastPanPoint,
      drawingState,
      viewport,
      setViewport,
      elements,
      toolState.strokeWidth,
      deleteElement,
      sendCursorUpdate,
      sendElementDelete,
      dragState,
      updateElement,
      setAlignmentGuides,
      selectionBox,
      isReadOnly,
    ]
  );

  const handleMouseUp = useCallback(() => {
    if (isPanning) {
      setIsPanning(false);
      setLastPanPoint(null);
      return;
    }

    if (dragState.isDragging && dragState.elementId) {
      const el = elements.find(e => e.id === dragState.elementId);
      if (el) {
        sendElementUpdate(el.id, { x: el.x, y: el.y });
      }
      setDragState({ isDragging: false, elementId: null, startX: 0, startY: 0, origX: 0, origY: 0 });
      setAlignmentGuides([]);
      return;
    }

    if (selectionBox) {
      const minX = Math.min(selectionBox.startX, selectionBox.endX);
      const maxX = Math.max(selectionBox.startX, selectionBox.endX);
      const minY = Math.min(selectionBox.startY, selectionBox.endY);
      const maxY = Math.max(selectionBox.startY, selectionBox.endY);
      if (maxX - minX > 5 || maxY - minY > 5) {
        const selectedIds = elements
          .filter(el => {
            const bounds = getElementBounds(el);
            return bounds.minX >= minX && bounds.maxX <= maxX && bounds.minY >= minY && bounds.maxY <= maxY;
          })
          .map(el => el.id);
        setSelectedElementIds(selectedIds);
        if (selectedIds.length > 0) {
          setSelection({ selectedElementId: selectedIds[0], selectedElementIds: selectedIds });
        }
      }
      setSelectionBox(null);
      return;
    }

    if (drawingState.isDrawing && drawingState.currentElement) {
      const el = drawingState.currentElement;

      if (el.type === 'pen' && (!el.points || el.points.length < 2)) {
        setDrawingState({ isDrawing: false, startPoint: null, currentElement: null, tempPoints: [] });
        return;
      }

      if (el.type === 'sticky') {
        addElement(el);
        sendElementAdd(el);
      } else if (el.points || Math.abs(el.width) > 2 || Math.abs(el.height) > 2) {
        addElement(el);
        sendElementAdd(el);
      }
    }

    setDrawingState({ isDrawing: false, startPoint: null, currentElement: null, tempPoints: [] });
  }, [drawingState, isPanning, addElement, sendElementAdd, dragState, elements, sendElementUpdate, selectionBox, setSelectedElementIds, setSelection, setAlignmentGuides]);

  const handleWheel = useCallback(
    (e: React.WheelEvent) => {
      e.preventDefault();

      const canvas = canvasRef.current;
      if (!canvas) return;

      const rect = canvas.getBoundingClientRect();
      const mouseX = e.clientX - rect.left;
      const mouseY = e.clientY - rect.top;

      const zoomFactor = e.deltaY > 0 ? 0.9 : 1.1;
      const newZoom = Math.max(0.25, Math.min(4, viewport.zoom * zoomFactor));

      const newOffsetX = mouseX - (mouseX - viewport.offsetX) * (newZoom / viewport.zoom);
      const newOffsetY = mouseY - (mouseY - viewport.offsetY) * (newZoom / viewport.zoom);

      setViewport({
        zoom: newZoom,
        offsetX: newOffsetX,
        offsetY: newOffsetY,
      });
    },
    [viewport, setViewport]
  );

  const handleTextSubmit = useCallback(
    (text: string) => {
      if (!textInputPos || !text.trim()) {
        setTextInputPos(null);
        return;
      }

      const maxZ = Math.max(...elements.map((el) => el.zIndex), 0);
      const newElement: CanvasElement = {
        id: uuidv4(),
        type: 'text',
        x: textInputPos.x,
        y: textInputPos.y,
        width: 200,
        height: 50,
        rotation: 0,
        zIndex: maxZ + 1,
        strokeColor: toolState.strokeColor,
        fontSize: toolState.fontSize,
        text,
        opacity: 1,
      };

      addElement(newElement);
      sendElementAdd(newElement);
      setTextInputPos(null);
    },
    [textInputPos, elements, toolState, addElement, sendElementAdd]
  );

  const handleDoubleClick = useCallback(
    (e: React.MouseEvent) => {
      if (isReadOnly) return;
      const worldPos = getCanvasCoords(e);

      const clickedElement = [...elements]
        .sort((a, b) => b.zIndex - a.zIndex)
        .find((el) => isPointInElement(worldPos.x, worldPos.y, el));

      if (clickedElement?.type === 'sticky') {
        if (clickedElement.lockedBy && clickedElement.lockedBy !== currentUser?.id) return;
        const newText = prompt('编辑便利贴内容:', clickedElement.text || '');
        if (newText !== null) {
          updateElement(clickedElement.id, { text: newText });
          sendElementUpdate(clickedElement.id, { text: newText });
        }
      } else if (clickedElement?.type === 'text') {
        if (clickedElement.lockedBy && clickedElement.lockedBy !== currentUser?.id) return;
        const newText = prompt('编辑文字:', clickedElement.text || '');
        if (newText !== null) {
          updateElement(clickedElement.id, { text: newText });
          sendElementUpdate(clickedElement.id, { text: newText });
        }
      } else if (!clickedElement) {
        const commentText = prompt('添加评论:');
        if (commentText && commentText.trim()) {
          const mentions: string[] = [];
          const mentionRegex = /@(\S+)/g;
          let match;
          while ((match = mentionRegex.exec(commentText)) !== null) {
            const mentionedUser = users.find(u => u.name === match[1]);
            if (mentionedUser) mentions.push(mentionedUser.id);
          }
          const commentId = uuidv4();
          const now = Date.now();
          addComment({
            id: commentId,
            boardId,
            userId: currentUser?.id || '',
            userName: currentUser?.name || '',
            userColor: currentUser?.color || '#000',
            x: worldPos.x,
            y: worldPos.y,
            text: commentText,
            mentions,
            parentId: null,
            replies: [],
            createdAt: now,
            resolved: false,
          });
          sendCommentAdd({ id: commentId, x: worldPos.x, y: worldPos.y, text: commentText, mentions });
        }
      }
    },
    [getCanvasCoords, elements, addElement, updateElement, addComment, sendElementAdd, sendElementUpdate, sendCommentAdd, currentUser, users, boardId, isReadOnly]
  );

  const handleKeyDown = useCallback(
    (e: KeyboardEvent) => {
      if (isReadOnly) return;

      const target = e.target as HTMLElement;
      if (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA') return;

      if (e.key === 'Delete' || e.key === 'Backspace') {
        if (selection.selectedElementIds.length > 0) {
          selection.selectedElementIds.forEach(id => {
            const el = elements.find(e => e.id === id);
            if (el && (!el.lockedBy || el.lockedBy === currentUser?.id)) {
              deleteElement(id);
              sendElementDelete(id);
            }
          });
        } else if (selection.selectedElementId) {
          const el = elements.find(e => e.id === selection.selectedElementId);
          if (el && (!el.lockedBy || el.lockedBy === currentUser?.id)) {
            deleteElement(selection.selectedElementId);
            sendElementDelete(selection.selectedElementId);
          }
        }
      }

      if (e.key === 'l' && e.ctrlKey && selection.selectedElementId) {
        e.preventDefault();
        const el = elements.find(e => e.id === selection.selectedElementId);
        if (el) {
          toggleElementLock(el.id, currentUser?.id || '');
          if (el.lockedBy) {
            sendElementUnlock(el.id);
          } else {
            sendElementLock(el.id);
          }
        }
      }

      if (e.key === 'a' && e.ctrlKey) {
        e.preventDefault();
        const allIds = elements.map(el => el.id);
        setSelectedElementIds(allIds);
        setSelection({ selectedElementIds: allIds, selectedElementId: allIds[0] || null });
      }
    },
    [selection.selectedElementId, selection.selectedElementIds, deleteElement, sendElementDelete, elements, currentUser, toggleElementLock, sendElementLock, sendElementUnlock, setSelectedElementIds, setSelection, isReadOnly]
  );

  useEffect(() => {
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleKeyDown]);

  useEffect(() => {
    if (textInputPos && textInputRef.current) {
      textInputRef.current.focus();
    }
  }, [textInputPos]);

  return (
    <div ref={containerRef} className="flex-1 relative overflow-hidden">
      <canvas
        ref={canvasRef}
        className="absolute inset-0 cursor-crosshair"
        style={{
          cursor: isPanning ? 'grabbing' : dragState.isDragging ? 'move' : toolState.currentTool === 'select' ? 'default' : 'crosshair',
        }}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
        onWheel={handleWheel}
        onDoubleClick={handleDoubleClick}
      />

      {textInputPos && (
        <div
          className="absolute z-30"
          style={{
            left: textInputPos.x * viewport.zoom + viewport.offsetX,
            top: textInputPos.y * viewport.zoom + viewport.offsetY,
          }}
        >
          <input
            ref={textInputRef}
            type="text"
            className="bg-white border-2 border-primary-500 rounded px-2 py-1 outline-none shadow-lg"
            style={{
              fontSize: toolState.fontSize * viewport.zoom,
              color: toolState.strokeColor,
              minWidth: 100 * viewport.zoom,
            }}
            placeholder="输入文字..."
            onBlur={(e) => handleTextSubmit(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                handleTextSubmit((e.target as HTMLInputElement).value);
              } else if (e.key === 'Escape') {
                setTextInputPos(null);
              }
            }}
          />
        </div>
      )}
    </div>
  );
}
