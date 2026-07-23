import React, { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate, useSearchParams } from 'react-router-dom';
import { Canvas } from '../components/Canvas';
import { Toolbar } from '../components/Toolbar';
import { TopBar } from '../components/TopBar';
import { LayerPanel } from '../components/LayerPanel';
import { TemplatePanel } from '../components/TemplatePanel';
import { VersionHistoryPanel } from '../components/VersionHistoryPanel';
import { CommentPanel } from '../components/CommentPanel';
import { ShareDialog } from '../components/ShareDialog';
import { AlignmentToolbar } from '../components/AlignmentToolbar';
import { useBoardStore } from '../store/useBoardStore';
import { createBoardFromTemplate } from '../utils/templates';
import type { Template } from '@/types';

export function Board() {
  const { boardId } = useParams<{ boardId: string }>();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [boardName, setBoardName] = useState('');
  const [showLayers, setShowLayers] = useState(true);
  const [isReadOnly, setIsReadOnly] = useState(false);
  const lastSnapshotTime = useRef(0);
  const { setBoardId, setElements, setViewport, clearSelection, elements, showTemplatePanel, showVersionPanel, showCommentPanel, showSharePanel, setShowTemplatePanel, selection } = useBoardStore();

  useEffect(() => {
    if (boardId) {
      setBoardId(boardId);
      fetchBoard(boardId);

      const shareToken = searchParams.get('share');
      if (shareToken) {
        fetch(`/api/share/link/${shareToken}`)
          .then(res => res.json())
          .then(data => {
            if (data.permission === 'read') {
              setIsReadOnly(true);
            }
          })
          .catch(() => {});
      }
    }

    return () => {
      setBoardId(null);
      setElements([]);
      setViewport({ zoom: 1, offsetX: 0, offsetY: 0 });
      clearSelection();
    };
  }, [boardId, setBoardId, setElements, setViewport, clearSelection, searchParams]);

  const fetchBoard = async (id: string) => {
    try {
      const response = await fetch(`/api/boards/${id}`);
      const board = await response.json();
      setBoardName(board.name);
    } catch (error) {
      console.error('Failed to fetch board:', error);
    }
  };

  const saveVersionSnapshot = async (description?: string) => {
    const now = Date.now();
    if (now - lastSnapshotTime.current < 10000) return;
    lastSnapshotTime.current = now;

    if (!boardId) return;
    try {
      await fetch(`/api/boards/${boardId}/versions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ description: description || '自动保存' }),
      });
    } catch (error) {
      console.error('Failed to save version snapshot:', error);
    }
  };

  useEffect(() => {
    if (elements.length > 0 && !isReadOnly) {
      saveVersionSnapshot();
    }
  }, [elements.length]);

  const handleRename = async (name: string) => {
    if (!boardId) return;
    try {
      await fetch(`/api/boards/${boardId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name }),
      });
      setBoardName(name);
    } catch (error) {
      console.error('Failed to rename board:', error);
    }
  };

  const handleDelete = async () => {
    if (!boardId || !confirm('确定要删除这个白板吗？')) return;
    try {
      await fetch(`/api/boards/${boardId}`, { method: 'DELETE' });
      navigate('/');
    } catch (error) {
      console.error('Failed to delete board:', error);
    }
  };

  const handleCopy = async () => {
    if (!boardId) return;
    try {
      const response = await fetch(`/api/boards/${boardId}/copy`, { method: 'POST' });
      const board = await response.json();
      navigate(`/board/${board.id}`);
    } catch (error) {
      console.error('Failed to copy board:', error);
    }
  };

  const handleCreateFromTemplate = async (template: Template) => {
    const { name, elements: templateElements } = createBoardFromTemplate(template);
    try {
      const response = await fetch('/api/boards', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name }),
      });
      const board = await response.json();

      for (const element of templateElements) {
        await fetch(`/api/boards/${board.id}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ elements: [...(board.elements || []), element] }),
        });
      }

      navigate(`/board/${board.id}`);
    } catch (error) {
      console.error('Failed to create board from template:', error);
    }
  };

  const handleSaveAsTemplate = async () => {
    const name = prompt('模板名称:');
    if (!name || !boardId) return;
    const description = prompt('模板描述:') || '';
    try {
      await fetch('/api/templates', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name,
          description,
          category: 'custom',
          elements,
        }),
      });
      setShowTemplatePanel(true);
    } catch (error) {
      console.error('Failed to save template:', error);
    }
  };

  if (!boardId) {
    return <div>无效的白板ID</div>;
  }

  return (
    <div className="h-screen flex flex-col bg-gray-100 overflow-hidden">
      <TopBar
        boardName={boardName}
        onToggleLayers={() => setShowLayers(!showLayers)}
        onRename={handleRename}
        onDelete={handleDelete}
        onCopy={handleCopy}
        isReadOnly={isReadOnly}
      />
      
      <div className="flex-1 flex relative">
        {!isReadOnly && <Toolbar />}
        <Canvas boardId={boardId} isReadOnly={isReadOnly} />
        <LayerPanel isOpen={showLayers} onClose={() => setShowLayers(false)} />

        <TemplatePanel
          isOpen={showTemplatePanel}
          onClose={() => setShowTemplatePanel(false)}
          onCreateFromTemplate={handleCreateFromTemplate}
          onSaveAsTemplate={handleSaveAsTemplate}
        />

        <VersionHistoryPanel
          isOpen={showVersionPanel}
          onClose={() => useBoardStore.getState().setShowVersionPanel(false)}
          boardId={boardId}
        />

        <CommentPanel
          isOpen={showCommentPanel}
          onClose={() => useBoardStore.getState().setShowCommentPanel(false)}
          boardId={boardId}
        />

        <ShareDialog
          isOpen={showSharePanel}
          onClose={() => useBoardStore.getState().setShowSharePanel(false)}
          boardId={boardId}
        />

        {selection.selectedElementIds.length >= 2 && !isReadOnly && (
          <AlignmentToolbar selectedElementIds={selection.selectedElementIds} />
        )}
      </div>

      <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-20">
        <div className="bg-white rounded-lg shadow-lg px-4 py-2 flex items-center gap-4">
          <ZoomControls />
        </div>
      </div>
    </div>
  );
}

function ZoomControls() {
  const { viewport, setViewport } = useBoardStore();

  const zoomIn = () => {
    setViewport({ zoom: Math.min(4, viewport.zoom * 1.2) });
  };

  const zoomOut = () => {
    setViewport({ zoom: Math.max(0.25, viewport.zoom / 1.2) });
  };

  const resetZoom = () => {
    setViewport({ zoom: 1, offsetX: 0, offsetY: 0 });
  };

  return (
    <>
      <button
        onClick={zoomOut}
        className="p-1 hover:bg-gray-100 rounded transition-colors"
        title="缩小"
      >
        <svg className="w-4 h-4 text-gray-600" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <line x1="5" y1="12" x2="19" y2="12" />
        </svg>
      </button>
      <span className="text-sm text-gray-600 w-14 text-center font-medium">
        {Math.round(viewport.zoom * 100)}%
      </span>
      <button
        onClick={zoomIn}
        className="p-1 hover:bg-gray-100 rounded transition-colors"
        title="放大"
      >
        <svg className="w-4 h-4 text-gray-600" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <line x1="12" y1="5" x2="12" y2="19" />
          <line x1="5" y1="12" x2="19" y2="12" />
        </svg>
      </button>
      <div className="w-px h-4 bg-gray-200" />
      <button
        onClick={resetZoom}
        className="text-xs text-gray-500 hover:text-gray-700 transition-colors"
        title="重置视图"
      >
        重置
      </button>
    </>
  );
}
