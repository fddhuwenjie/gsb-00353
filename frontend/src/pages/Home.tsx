import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, MoreHorizontal, Trash2, Copy, Pencil, Calendar, FileEdit, LayoutTemplate } from 'lucide-react';
import { getPresetTemplates, createBoardFromTemplate } from '../utils/templates';
import type { BoardMetadata, Template } from '@/types';

export function Home() {
  const navigate = useNavigate();
  const [boards, setBoards] = useState<BoardMetadata[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newBoardName, setNewBoardName] = useState('');
  const [activeMenu, setActiveMenu] = useState<string | null>(null);
  const [showTemplateModal, setShowTemplateModal] = useState(false);
  const [customTemplates, setCustomTemplates] = useState<Template[]>([]);
  const presetTemplates = getPresetTemplates();

  const fetchBoards = async () => {
    try {
      const response = await fetch('/api/boards');
      const data = await response.json();
      setBoards(data);
    } catch (error) {
      console.error('Failed to fetch boards:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchTemplates = async () => {
    try {
      const response = await fetch('/api/templates');
      const data = await response.json();
      setCustomTemplates(data.filter((t: Template) => t.category === 'custom'));
    } catch (error) {
      console.error('Failed to fetch templates:', error);
    }
  };

  useEffect(() => {
    fetchBoards();
    fetchTemplates();
  }, []);

  const createBoard = async () => {
    try {
      const response = await fetch('/api/boards', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: newBoardName || '未命名白板' }),
      });
      const board = await response.json();
      navigate(`/board/${board.id}`);
    } catch (error) {
      console.error('Failed to create board:', error);
    }
    setShowCreateModal(false);
    setNewBoardName('');
  };

  const createFromTemplate = async (template: Template) => {
    const { name, elements: templateElements } = createBoardFromTemplate(template);
    try {
      const response = await fetch('/api/boards', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name }),
      });
      const board = await response.json();

      if (templateElements.length > 0) {
        for (const element of templateElements) {
          await fetch(`/api/boards/${board.id}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ elements: [...(board.elements || []), element] }),
          });
        }
      }

      navigate(`/board/${board.id}`);
    } catch (error) {
      console.error('Failed to create board from template:', error);
    }
    setShowTemplateModal(false);
  };

  const deleteBoard = async (id: string) => {
    try {
      await fetch(`/api/boards/${id}`, { method: 'DELETE' });
      fetchBoards();
    } catch (error) {
      console.error('Failed to delete board:', error);
    }
    setActiveMenu(null);
  };

  const copyBoard = async (id: string) => {
    try {
      const response = await fetch(`/api/boards/${id}/copy`, { method: 'POST' });
      const board = await response.json();
      navigate(`/board/${board.id}`);
    } catch (error) {
      console.error('Failed to copy board:', error);
    }
    setActiveMenu(null);
  };

  const formatDate = (timestamp: number) => {
    return new Date(timestamp).toLocaleDateString('zh-CN', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  };

  const templateColors: Record<string, string> = {
    'preset-mindmap': 'from-blue-400 to-blue-600',
    'preset-flowchart': 'from-green-400 to-green-600',
    'preset-meeting': 'from-yellow-400 to-yellow-600',
    'preset-swot': 'from-purple-400 to-purple-600',
    'preset-weekly': 'from-pink-400 to-pink-600',
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100">
      <header className="bg-white border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-6 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-gradient-to-br from-primary-500 to-primary-700 rounded-xl flex items-center justify-center">
                <FileEdit size={22} className="text-white" />
              </div>
              <div>
                <h1 className="text-xl font-bold text-gray-800">协作白板</h1>
                <p className="text-xs text-gray-500">实时多人协作</p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <button
                onClick={() => setShowTemplateModal(true)}
                className="flex items-center gap-2 px-4 py-2 border border-primary-600 text-primary-600 rounded-lg hover:bg-primary-50 transition-colors"
              >
                <LayoutTemplate size={18} />
                <span className="font-medium">从模板创建</span>
              </button>
              <button
                onClick={() => setShowCreateModal(true)}
                className="flex items-center gap-2 px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 transition-colors shadow-md hover:shadow-lg"
              >
                <Plus size={18} />
                <span className="font-medium">新建白板</span>
              </button>
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-6 py-8">
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-lg font-semibold text-gray-700">我的白板</h2>
          <span className="text-sm text-gray-500">{boards.length} 个白板</span>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="bg-white rounded-xl shadow-sm animate-pulse">
                <div className="aspect-video bg-gray-200 rounded-t-xl" />
                <div className="p-4">
                  <div className="h-4 bg-gray-200 rounded w-3/4 mb-2" />
                  <div className="h-3 bg-gray-200 rounded w-1/2" />
                </div>
              </div>
            ))}
          </div>
        ) : boards.length === 0 ? (
          <div className="text-center py-20">
            <div className="w-20 h-20 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-4">
              <FileEdit size={40} className="text-gray-400" />
            </div>
            <h3 className="text-lg font-medium text-gray-600 mb-2">还没有白板</h3>
            <p className="text-gray-400 mb-6">点击上方按钮创建你的第一个白板</p>
            <div className="flex items-center justify-center gap-3">
              <button
                onClick={() => setShowTemplateModal(true)}
                className="inline-flex items-center gap-2 px-4 py-2 border border-primary-600 text-primary-600 rounded-lg hover:bg-primary-50 transition-colors"
              >
                <LayoutTemplate size={18} />
                从模板创建
              </button>
              <button
                onClick={() => setShowCreateModal(true)}
                className="inline-flex items-center gap-2 px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 transition-colors"
              >
                <Plus size={18} />
                创建白板
              </button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {boards.map((board) => (
              <div
                key={board.id}
                className="group bg-white rounded-xl shadow-sm hover:shadow-lg transition-all duration-300 overflow-hidden"
              >
                <div
                  className="aspect-video bg-gradient-to-br from-gray-100 to-gray-200 cursor-pointer relative"
                  onClick={() => navigate(`/board/${board.id}`)}
                >
                  {board.thumbnail ? (
                    <img
                      src={board.thumbnail}
                      alt={board.name}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center">
                      <div className="grid grid-cols-8 gap-px opacity-20">
                        {Array(64).fill(0).map((_, i) => (
                          <div key={i} className="w-2 h-2 bg-gray-400 rounded-sm" />
                        ))}
                      </div>
                    </div>
                  )}
                  <div className="absolute inset-0 bg-black/0 group-hover:bg-black/10 transition-colors" />
                </div>
                <div className="p-4">
                  <div className="flex items-start justify-between">
                    <div className="flex-1 min-w-0">
                      <h3 className="font-medium text-gray-800 truncate">{board.name}</h3>
                      <div className="flex items-center gap-1 mt-1 text-xs text-gray-400">
                        <Calendar size={12} />
                        <span>{formatDate(board.updatedAt)}</span>
                      </div>
                    </div>
                    <div className="relative">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          setActiveMenu(activeMenu === board.id ? null : board.id);
                        }}
                        className="p-1 hover:bg-gray-100 rounded transition-colors"
                      >
                        <MoreHorizontal size={18} className="text-gray-500" />
                      </button>
                      {activeMenu === board.id && (
                        <div className="absolute right-0 top-full mt-1 bg-white rounded-lg shadow-lg border border-gray-200 py-1 min-w-[120px] z-10">
                          <button
                            onClick={() => copyBoard(board.id)}
                            className="w-full flex items-center gap-2 px-3 py-2 hover:bg-gray-50 text-left text-sm"
                          >
                            <Copy size={14} className="text-gray-500" />
                            复制
                          </button>
                          <button
                            onClick={() => {
                              const newName = prompt('新名称:', board.name);
                              if (newName) {
                                fetch(`/api/boards/${board.id}`, {
                                  method: 'PUT',
                                  headers: { 'Content-Type': 'application/json' },
                                  body: JSON.stringify({ name: newName }),
                                }).then(() => {
                                  fetchBoards();
                                  setActiveMenu(null);
                                });
                              }
                            }}
                            className="w-full flex items-center gap-2 px-3 py-2 hover:bg-gray-50 text-left text-sm"
                          >
                            <Pencil size={14} className="text-gray-500" />
                            重命名
                          </button>
                          <div className="border-t border-gray-100 my-1" />
                          <button
                            onClick={() => deleteBoard(board.id)}
                            className="w-full flex items-center gap-2 px-3 py-2 hover:bg-red-50 text-left text-sm text-red-600"
                          >
                            <Trash2 size={14} />
                            删除
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>

      {showCreateModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl shadow-2xl p-6 w-full max-w-md mx-4">
            <h3 className="text-lg font-semibold text-gray-800 mb-4">创建新白板</h3>
            <input
              type="text"
              value={newBoardName}
              onChange={(e) => setNewBoardName(e.target.value)}
              placeholder="输入白板名称..."
              className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent mb-6"
              autoFocus
              onKeyDown={(e) => {
                if (e.key === 'Enter') createBoard();
                if (e.key === 'Escape') setShowCreateModal(false);
              }}
            />
            <div className="flex justify-end gap-3">
              <button
                onClick={() => setShowCreateModal(false)}
                className="px-4 py-2 text-gray-600 hover:bg-gray-100 rounded-lg transition-colors"
              >
                取消
              </button>
              <button
                onClick={createBoard}
                className="px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 transition-colors"
              >
                创建
              </button>
            </div>
          </div>
        </div>
      )}

      {showTemplateModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl shadow-2xl p-6 w-full max-w-3xl mx-4 max-h-[80vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-lg font-semibold text-gray-800">从模板创建</h3>
              <button
                onClick={() => setShowTemplateModal(false)}
                className="p-1 hover:bg-gray-100 rounded"
              >
                ✕
              </button>
            </div>

            <div className="mb-6">
              <h4 className="text-sm font-medium text-gray-600 mb-3">预置模板</h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {presetTemplates.map((template) => (
                  <div
                    key={template.id}
                    className="border border-gray-200 rounded-lg overflow-hidden hover:shadow-md transition-shadow cursor-pointer"
                    onClick={() => createFromTemplate(template)}
                  >
                    <div className={`aspect-video bg-gradient-to-br ${templateColors[template.id] || 'from-gray-400 to-gray-600'} flex items-center justify-center`}>
                      <span className="text-white text-sm font-medium">{template.name}</span>
                    </div>
                    <div className="p-3">
                      <h5 className="font-medium text-gray-800 text-sm">{template.name}</h5>
                      <p className="text-xs text-gray-500 mt-1">{template.description}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {customTemplates.length > 0 && (
              <div>
                <h4 className="text-sm font-medium text-gray-600 mb-3">自定义模板</h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {customTemplates.map((template) => (
                    <div
                      key={template.id}
                      className="border border-gray-200 rounded-lg overflow-hidden hover:shadow-md transition-shadow cursor-pointer"
                      onClick={() => createFromTemplate(template)}
                    >
                      <div className="aspect-video bg-gradient-to-br from-gray-300 to-gray-500 flex items-center justify-center">
                        <span className="text-white text-sm font-medium">{template.name}</span>
                      </div>
                      <div className="p-3">
                        <h5 className="font-medium text-gray-800 text-sm">{template.name}</h5>
                        <p className="text-xs text-gray-500 mt-1">{template.description}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
