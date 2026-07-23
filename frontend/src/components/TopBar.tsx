import React, { useState } from 'react';
import {
  ArrowLeft,
  Users,
  Download,
  Layers,
  Image,
  FileCode,
  FileJson,
  MoreHorizontal,
  Trash2,
  Copy,
  Pencil,
  LayoutTemplate,
  History,
  MessageCircle,
  Share2,
  Lock,
  Unlock,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useBoardStore } from '../store/useBoardStore';
import { exportToPNG, exportToSVG, exportToJSON, downloadFile } from '../utils/export';

interface TopBarProps {
  boardName: string;
  onToggleLayers: () => void;
  onRename: (name: string) => void;
  onDelete: () => void;
  onCopy: () => void;
  isReadOnly?: boolean;
}

export function TopBar({ boardName, onToggleLayers, onRename, onDelete, onCopy, isReadOnly }: TopBarProps) {
  const navigate = useNavigate();
  const { elements, users, currentUser, selection, showTemplatePanel, showVersionPanel, showCommentPanel, showSharePanel, setShowTemplatePanel, setShowVersionPanel, setShowCommentPanel, setShowSharePanel, toggleElementLock, elements: allElements } = useBoardStore();
  const [showExportMenu, setShowExportMenu] = useState(false);
  const [showMoreMenu, setShowMoreMenu] = useState(false);
  const [isEditingName, setIsEditingName] = useState(false);
  const [editName, setEditName] = useState(boardName);

  const handleExportPNG = () => {
    const dataUrl = exportToPNG(elements);
    const link = document.createElement('a');
    link.href = dataUrl;
    link.download = `${boardName || 'whiteboard'}.png`;
    link.click();
    setShowExportMenu(false);
  };

  const handleExportSVG = () => {
    const svg = exportToSVG(elements);
    downloadFile(svg, `${boardName || 'whiteboard'}.svg`, 'image/svg+xml');
    setShowExportMenu(false);
  };

  const handleExportJSON = () => {
    const json = exportToJSON(elements);
    downloadFile(json, `${boardName || 'whiteboard'}.json`, 'application/json');
    setShowExportMenu(false);
  };

  const handleRenameSubmit = () => {
    if (editName.trim()) {
      onRename(editName.trim());
    }
    setIsEditingName(false);
  };

  const selectedEl = selection.selectedElementId ? allElements.find(e => e.id === selection.selectedElementId) : null;

  return (
    <div className="h-14 bg-white border-b border-gray-200 flex items-center justify-between px-4 z-30">
      <div className="flex items-center gap-4">
        <button
          onClick={() => navigate('/')}
          className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
        >
          <ArrowLeft size={20} className="text-gray-600" />
        </button>

        <div className="flex items-center gap-2">
          {isEditingName && !isReadOnly ? (
            <input
              type="text"
              value={editName}
              onChange={(e) => setEditName(e.target.value)}
              onBlur={handleRenameSubmit}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleRenameSubmit();
                if (e.key === 'Escape') setIsEditingName(false);
              }}
              className="text-lg font-medium px-2 py-1 border border-primary-500 rounded outline-none"
              autoFocus
            />
          ) : (
            <h1
              className={`text-lg font-medium text-gray-800 ${isReadOnly ? '' : 'cursor-pointer hover:bg-gray-100'} px-2 py-1 rounded`}
              onClick={() => {
                if (!isReadOnly) {
                  setEditName(boardName);
                  setIsEditingName(true);
                }
              }}
            >
              {boardName}
              {isReadOnly && <span className="ml-2 text-xs text-gray-400">(只读)</span>}
            </h1>
          )}
        </div>

        {selectedEl && !isReadOnly && (
          <div className="flex items-center gap-1 ml-2">
            <button
              onClick={() => {
                const userId = currentUser?.id || '';
                toggleElementLock(selectedEl.id, userId);
                if (selectedEl.lockedBy) {
                  useBoardStore.getState().setElements(useBoardStore.getState().elements.map(el =>
                    el.id === selectedEl.id ? { ...el, lockedBy: null } : el
                  ));
                } else {
                  useBoardStore.getState().setElements(useBoardStore.getState().elements.map(el =>
                    el.id === selectedEl.id ? { ...el, lockedBy: userId } : el
                  ));
                }
              }}
              className={`p-1.5 rounded-lg transition-colors ${selectedEl.lockedBy === currentUser?.id ? 'bg-red-100 text-red-600' : 'hover:bg-gray-100 text-gray-600'}`}
              title={selectedEl.lockedBy === currentUser?.id ? '解锁元素' : '锁定元素'}
            >
              {selectedEl.lockedBy === currentUser?.id ? <Unlock size={16} /> : <Lock size={16} />}
            </button>
          </div>
        )}
      </div>

      <div className="flex items-center gap-2">
        <div className="flex items-center gap-2 px-3 py-1.5 bg-gray-50 rounded-lg">
          <Users size={16} className="text-gray-500" />
          <span className="text-sm text-gray-600">{users.length} 人在线</span>
          <div className="flex -space-x-2">
            {users.slice(0, 5).map((user) => (
              <div
                key={user.id}
                className="w-6 h-6 rounded-full border-2 border-white flex items-center justify-center text-xs text-white font-medium"
                style={{ backgroundColor: user.color }}
                title={user.name}
              >
                {user.name.charAt(0)}
              </div>
            ))}
          </div>
        </div>

        {!isReadOnly && (
          <>
            <button
              onClick={() => { setShowTemplatePanel(!showTemplatePanel); setShowVersionPanel(false); setShowCommentPanel(false); setShowSharePanel(false); }}
              className={`p-2 rounded-lg transition-colors ${showTemplatePanel ? 'bg-primary-100 text-primary-600' : 'hover:bg-gray-100 text-gray-600'}`}
              title="模板"
            >
              <LayoutTemplate size={20} />
            </button>

            <button
              onClick={() => { setShowVersionPanel(!showVersionPanel); setShowTemplatePanel(false); setShowCommentPanel(false); setShowSharePanel(false); }}
              className={`p-2 rounded-lg transition-colors ${showVersionPanel ? 'bg-primary-100 text-primary-600' : 'hover:bg-gray-100 text-gray-600'}`}
              title="版本历史"
            >
              <History size={20} />
            </button>

            <button
              onClick={() => { setShowCommentPanel(!showCommentPanel); setShowTemplatePanel(false); setShowVersionPanel(false); setShowSharePanel(false); }}
              className={`p-2 rounded-lg transition-colors ${showCommentPanel ? 'bg-primary-100 text-primary-600' : 'hover:bg-gray-100 text-gray-600'}`}
              title="评论"
            >
              <MessageCircle size={20} />
            </button>

            <button
              onClick={() => { setShowSharePanel(!showSharePanel); setShowTemplatePanel(false); setShowVersionPanel(false); setShowCommentPanel(false); }}
              className={`p-2 rounded-lg transition-colors ${showSharePanel ? 'bg-primary-100 text-primary-600' : 'hover:bg-gray-100 text-gray-600'}`}
              title="分享"
            >
              <Share2 size={20} />
            </button>

            <div className="relative">
              <button
                onClick={() => setShowExportMenu(!showExportMenu)}
                className="flex items-center gap-2 px-3 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 transition-colors"
              >
                <Download size={16} />
                <span className="text-sm">导出</span>
              </button>

              {showExportMenu && (
                <div className="absolute right-0 top-full mt-2 bg-white rounded-lg shadow-lg border border-gray-200 py-2 min-w-[160px] z-50">
                  <button
                    onClick={handleExportPNG}
                    className="w-full flex items-center gap-2 px-4 py-2 hover:bg-gray-50 text-left"
                  >
                    <Image size={16} className="text-gray-500" />
                    <span className="text-sm">导出为 PNG</span>
                  </button>
                  <button
                    onClick={handleExportSVG}
                    className="w-full flex items-center gap-2 px-4 py-2 hover:bg-gray-50 text-left"
                  >
                    <FileCode size={16} className="text-gray-500" />
                    <span className="text-sm">导出为 SVG</span>
                  </button>
                  <button
                    onClick={handleExportJSON}
                    className="w-full flex items-center gap-2 px-4 py-2 hover:bg-gray-50 text-left"
                  >
                    <FileJson size={16} className="text-gray-500" />
                    <span className="text-sm">导出为 JSON</span>
                  </button>
                </div>
              )}
            </div>
          </>
        )}

        <button
          onClick={onToggleLayers}
          className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
          title="图层面板"
        >
          <Layers size={20} className="text-gray-600" />
        </button>

        {!isReadOnly && (
          <div className="relative">
            <button
              onClick={() => setShowMoreMenu(!showMoreMenu)}
              className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
            >
              <MoreHorizontal size={20} className="text-gray-600" />
            </button>

            {showMoreMenu && (
              <div className="absolute right-0 top-full mt-2 bg-white rounded-lg shadow-lg border border-gray-200 py-2 min-w-[160px] z-50">
                <button
                  onClick={() => {
                    setEditName(boardName);
                    setIsEditingName(true);
                    setShowMoreMenu(false);
                  }}
                  className="w-full flex items-center gap-2 px-4 py-2 hover:bg-gray-50 text-left"
                >
                  <Pencil size={16} className="text-gray-500" />
                  <span className="text-sm">重命名</span>
                </button>
                <button
                  onClick={() => {
                    onCopy();
                    setShowMoreMenu(false);
                  }}
                  className="w-full flex items-center gap-2 px-4 py-2 hover:bg-gray-50 text-left"
                >
                  <Copy size={16} className="text-gray-500" />
                  <span className="text-sm">复制白板</span>
                </button>
                <div className="border-t border-gray-100 my-1" />
                <button
                  onClick={() => {
                    onDelete();
                    setShowMoreMenu(false);
                  }}
                  className="w-full flex items-center gap-2 px-4 py-2 hover:bg-red-50 text-left text-red-600"
                >
                  <Trash2 size={16} />
                  <span className="text-sm">删除白板</span>
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
