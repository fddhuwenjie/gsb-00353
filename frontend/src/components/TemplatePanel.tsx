import { useEffect, useState } from 'react';
import { LayoutTemplate, Plus, Trash2, X } from 'lucide-react';
import { useBoardStore } from '../store/useBoardStore';
import { getPresetTemplates } from '../utils/templates';
import type { Template } from '@/types';

interface TemplatePanelProps {
  isOpen: boolean;
  onClose: () => void;
  onCreateFromTemplate: (template: Template) => void;
  onSaveAsTemplate: () => void;
}

export function TemplatePanel({ isOpen, onClose, onCreateFromTemplate, onSaveAsTemplate }: TemplatePanelProps) {
  const { templates, setTemplates, addTemplate } = useBoardStore();
  const [showSaveModal, setShowSaveModal] = useState(false);
  const [saveName, setSaveName] = useState('');
  const [saveDescription, setSaveDescription] = useState('');
  const [saveLoading, setSaveLoading] = useState(false);

  const presetTemplates = getPresetTemplates();
  const customTemplates = templates.filter((t) => t.category === 'custom');

  useEffect(() => {
    if (!isOpen) return;
    fetch('/api/templates')
      .then((res) => res.json())
      .then((data) => {
        const custom: Template[] = Array.isArray(data) ? data : [];
        setTemplates([...presetTemplates, ...custom]);
      })
      .catch(() => {
        setTemplates(presetTemplates);
      });
  }, [isOpen]);

  const handleSaveAsTemplate = async () => {
    if (!saveName.trim()) return;
    setSaveLoading(true);
    try {
      const res = await fetch('/api/templates', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: saveName, description: saveDescription }),
      });
      if (res.ok) {
        const saved = await res.json();
        addTemplate(saved);
      }
    } catch {
    } finally {
      setSaveLoading(false);
      setShowSaveModal(false);
      setSaveName('');
      setSaveDescription('');
    }
  };

  const handleDeleteTemplate = async (id: string) => {
    try {
      await fetch(`/api/templates/${id}`, { method: 'DELETE' });
      setTemplates(templates.filter((t) => t.id !== id));
    } catch {
    }
  };

  const getPreviewColor = (name: string) => {
    const colors = [
      'from-blue-100 to-blue-200',
      'from-green-100 to-green-200',
      'from-yellow-100 to-yellow-200',
      'from-purple-100 to-purple-200',
      'from-pink-100 to-pink-200',
      'from-cyan-100 to-cyan-200',
    ];
    let hash = 0;
    for (let i = 0; i < name.length; i++) {
      hash = name.charCodeAt(i) + ((hash << 5) - hash);
    }
    return colors[Math.abs(hash) % colors.length];
  };

  if (!isOpen) return null;

  return (
    <div className="absolute right-4 top-20 bottom-4 w-80 z-20">
      <div className="bg-white rounded-xl shadow-lg h-full flex flex-col">
        <div className="flex items-center justify-between p-3 border-b border-gray-200">
          <div className="flex items-center gap-2">
            <LayoutTemplate size={18} className="text-primary-600" />
            <span className="font-medium text-gray-800">模板</span>
          </div>
          <div className="flex items-center gap-1">
            <button
              onClick={onSaveAsTemplate}
              className="flex items-center gap-1 px-2 py-1 text-xs bg-primary-50 text-primary-600 hover:bg-primary-100 rounded-md transition-colors"
            >
              <Plus size={14} />
              另存为模板
            </button>
            <button
              onClick={onClose}
              className="p-1 hover:bg-gray-100 rounded transition-colors"
            >
              <X size={16} className="text-gray-500" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-3 space-y-4">
          <div>
            <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">预置模板</h3>
            <div className="space-y-2">
              {presetTemplates.map((template) => (
                <div
                  key={template.id}
                  className="flex items-start gap-3 p-2 rounded-lg border border-gray-100 hover:border-primary-200 hover:bg-primary-50/30 transition-all"
                >
                  <div
                    className={`w-12 h-9 rounded bg-gradient-to-br ${getPreviewColor(template.name)} flex items-center justify-center flex-shrink-0`}
                  >
                    <LayoutTemplate size={16} className="text-gray-500 opacity-60" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-gray-700 truncate">{template.name}</p>
                    <p className="text-xs text-gray-400 truncate">{template.description}</p>
                  </div>
                  <button
                    onClick={() => onCreateFromTemplate(template)}
                    className="px-2 py-1 text-xs text-primary-600 bg-primary-50 hover:bg-primary-100 rounded transition-colors flex-shrink-0"
                  >
                    使用
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div>
            <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">自定义模板</h3>
            {customTemplates.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-6 text-gray-400">
                <LayoutTemplate size={32} className="mb-2 opacity-40" />
                <p className="text-xs">暂无自定义模板</p>
              </div>
            ) : (
              <div className="space-y-2">
                {customTemplates.map((template) => (
                  <div
                    key={template.id}
                    className="flex items-start gap-3 p-2 rounded-lg border border-gray-100 hover:border-primary-200 hover:bg-primary-50/30 transition-all"
                  >
                    <div
                      className={`w-12 h-9 rounded bg-gradient-to-br ${getPreviewColor(template.name)} flex items-center justify-center flex-shrink-0`}
                    >
                      <LayoutTemplate size={16} className="text-gray-500 opacity-60" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-gray-700 truncate">{template.name}</p>
                      <p className="text-xs text-gray-400 truncate">{template.description}</p>
                    </div>
                    <div className="flex items-center gap-1 flex-shrink-0">
                      <button
                        onClick={() => onCreateFromTemplate(template)}
                        className="px-2 py-1 text-xs text-primary-600 bg-primary-50 hover:bg-primary-100 rounded transition-colors"
                      >
                        使用
                      </button>
                      <button
                        onClick={() => handleDeleteTemplate(template.id)}
                        className="p-1 hover:bg-red-50 rounded transition-colors"
                      >
                        <Trash2 size={14} className="text-red-400" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {showSaveModal && (
        <div className="fixed inset-0 bg-black/30 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl shadow-xl w-80 p-5">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-semibold text-gray-800">另存为模板</h3>
              <button
                onClick={() => {
                  setShowSaveModal(false);
                  setSaveName('');
                  setSaveDescription('');
                }}
                className="p-1 hover:bg-gray-100 rounded transition-colors"
              >
                <X size={16} className="text-gray-500" />
              </button>
            </div>
            <div className="space-y-3">
              <div>
                <label className="block text-sm text-gray-600 mb-1">模板名称</label>
                <input
                  type="text"
                  value={saveName}
                  onChange={(e) => setSaveName(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:border-primary-400"
                  placeholder="输入模板名称"
                />
              </div>
              <div>
                <label className="block text-sm text-gray-600 mb-1">模板描述</label>
                <input
                  type="text"
                  value={saveDescription}
                  onChange={(e) => setSaveDescription(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:border-primary-400"
                  placeholder="输入模板描述"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  onClick={() => {
                    setShowSaveModal(false);
                    setSaveName('');
                    setSaveDescription('');
                  }}
                  className="px-3 py-1.5 text-sm text-gray-600 hover:bg-gray-100 rounded-lg transition-colors"
                >
                  取消
                </button>
                <button
                  onClick={handleSaveAsTemplate}
                  disabled={!saveName.trim() || saveLoading}
                  className="px-3 py-1.5 text-sm text-white bg-primary-600 hover:bg-primary-700 disabled:opacity-50 disabled:cursor-not-allowed rounded-lg transition-colors"
                >
                  {saveLoading ? '保存中...' : '保存'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
