import React from 'react';
import {
  ChevronUp,
  ChevronDown,
  ChevronsUp,
  ChevronsDown,
  Trash2,
  X,
  Layers,
} from 'lucide-react';
import { useBoardStore } from '../store/useBoardStore';

interface LayerPanelProps {
  isOpen: boolean;
  onClose: () => void;
}

export function LayerPanel({ isOpen, onClose }: LayerPanelProps) {
  const {
    elements,
    selection,
    setSelection,
    deleteElement,
    bringToFront,
    sendToBack,
    moveUp,
    moveDown,
  } = useBoardStore();

  const sortedElements = [...elements].sort((a, b) => b.zIndex - a.zIndex);

  const getElementLabel = (element: typeof elements[0]) => {
    const typeLabels: Record<string, string> = {
      pen: '画笔',
      line: '直线',
      rectangle: '矩形',
      ellipse: '椭圆',
      arrow: '箭头',
      text: '文字',
      sticky: '便利贴',
    };
    return typeLabels[element.type] || element.type;
  };

  const getElementIcon = (element: typeof elements[0]) => {
    const colors: Record<string, string> = {
      pen: 'bg-blue-100 text-blue-600',
      line: 'bg-green-100 text-green-600',
      rectangle: 'bg-yellow-100 text-yellow-600',
      ellipse: 'bg-purple-100 text-purple-600',
      arrow: 'bg-red-100 text-red-600',
      text: 'bg-cyan-100 text-cyan-600',
      sticky: 'bg-orange-100 text-orange-600',
    };
    return colors[element.type] || 'bg-gray-100 text-gray-600';
  };

  if (!isOpen) return null;

  return (
    <div className="absolute right-4 top-20 bottom-4 w-64 z-20">
      <div className="bg-white rounded-xl shadow-lg h-full flex flex-col">
        <div className="flex items-center justify-between p-3 border-b border-gray-200">
          <div className="flex items-center gap-2">
            <Layers size={18} className="text-primary-600" />
            <span className="font-medium text-gray-800">图层</span>
            <span className="text-xs text-gray-400">({elements.length})</span>
          </div>
          <button
            onClick={onClose}
            className="p-1 hover:bg-gray-100 rounded transition-colors"
          >
            <X size={16} className="text-gray-500" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-2">
          {sortedElements.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-full text-gray-400">
              <Layers size={48} className="mb-2 opacity-50" />
              <p className="text-sm">暂无图层</p>
            </div>
          ) : (
            <div className="space-y-1">
              {sortedElements.map((element) => (
                <div
                  key={element.id}
                  onClick={() => setSelection({ selectedElementId: element.id })}
                  className={`flex items-center gap-2 p-2 rounded-lg cursor-pointer transition-all ${
                    selection.selectedElementId === element.id
                      ? 'bg-primary-50 border border-primary-200'
                      : 'hover:bg-gray-50 border border-transparent'
                  }`}
                >
                  <div
                    className={`w-8 h-8 rounded flex items-center justify-center ${getElementIcon(element)}`}
                  >
                    <span className="text-xs font-medium">{getElementLabel(element).charAt(0)}</span>
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-gray-700 truncate">
                      {getElementLabel(element)}
                    </p>
                    <p className="text-xs text-gray-400">z-index: {element.zIndex}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {selection.selectedElementId && (
          <div className="p-3 border-t border-gray-200">
            <div className="flex items-center justify-center gap-1">
              <button
                onClick={() => bringToFront(selection.selectedElementId!)}
                className="p-2 hover:bg-gray-100 rounded transition-colors"
                title="置顶"
              >
                <ChevronsUp size={18} className="text-gray-600" />
              </button>
              <button
                onClick={() => moveUp(selection.selectedElementId!)}
                className="p-2 hover:bg-gray-100 rounded transition-colors"
                title="上移"
              >
                <ChevronUp size={18} className="text-gray-600" />
              </button>
              <button
                onClick={() => moveDown(selection.selectedElementId!)}
                className="p-2 hover:bg-gray-100 rounded transition-colors"
                title="下移"
              >
                <ChevronDown size={18} className="text-gray-600" />
              </button>
              <button
                onClick={() => sendToBack(selection.selectedElementId!)}
                className="p-2 hover:bg-gray-100 rounded transition-colors"
                title="置底"
              >
                <ChevronsDown size={18} className="text-gray-600" />
              </button>
              <div className="w-px h-6 bg-gray-200 mx-1" />
              <button
                onClick={() => deleteElement(selection.selectedElementId!)}
                className="p-2 hover:bg-red-50 rounded transition-colors"
                title="删除"
              >
                <Trash2 size={18} className="text-red-500" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
