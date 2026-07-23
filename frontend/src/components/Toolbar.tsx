import React from 'react';
import {
  MousePointer2,
  Pencil,
  Minus,
  Square,
  Circle,
  ArrowRight,
  Type,
  Eraser,
  StickyNote,
} from 'lucide-react';
import { useBoardStore } from '../store/useBoardStore';
import type { ToolType } from '@/types';

const tools: { type: ToolType; icon: React.ReactNode; label: string }[] = [
  { type: 'select', icon: <MousePointer2 size={20} />, label: '选择' },
  { type: 'pen', icon: <Pencil size={20} />, label: '画笔' },
  { type: 'line', icon: <Minus size={20} />, label: '直线' },
  { type: 'rectangle', icon: <Square size={20} />, label: '矩形' },
  { type: 'ellipse', icon: <Circle size={20} />, label: '椭圆' },
  { type: 'arrow', icon: <ArrowRight size={20} />, label: '箭头' },
  { type: 'text', icon: <Type size={20} />, label: '文字' },
  { type: 'eraser', icon: <Eraser size={20} />, label: '橡皮擦' },
  { type: 'sticky', icon: <StickyNote size={20} />, label: '便利贴' },
];

export function Toolbar() {
  const { toolState, setToolState } = useBoardStore();

  const colors = [
    '#1F2937', '#EF4444', '#F97316', '#EAB308',
    '#22C55E', '#14B8A6', '#3B82F6', '#8B5CF6',
    '#EC4899', '#6B7280',
  ];

  const stickyColors = [
    '#FEF3C7', '#FEE2E2', '#DBEAFE', '#D1FAE5',
    '#EDE9FE', '#FFEDD5', '#FCE7F3', '#F3F4F6',
  ];

  return (
    <div className="absolute left-4 top-1/2 -translate-y-1/2 z-20">
      <div className="bg-white rounded-xl shadow-lg p-2 flex flex-col gap-1">
        {tools.map((tool) => (
          <button
            key={tool.type}
            onClick={() => setToolState({ currentTool: tool.type })}
            className={`w-10 h-10 rounded-lg flex items-center justify-center transition-all ${
              toolState.currentTool === tool.type
                ? 'bg-primary-600 text-white'
                : 'text-gray-600 hover:bg-gray-100'
            }`}
            title={tool.label}
          >
            {tool.icon}
          </button>
        ))}

        <div className="border-t border-gray-200 my-1" />

        <div className="p-2">
          <div className="text-xs text-gray-500 mb-1">颜色</div>
          <div className="grid grid-cols-5 gap-1">
            {colors.map((color) => (
              <button
                key={color}
                onClick={() => setToolState({ strokeColor: color })}
                className={`w-5 h-5 rounded-full border-2 ${
                  toolState.strokeColor === color
                    ? 'border-primary-600 scale-110'
                    : 'border-transparent'
                } transition-transform`}
                style={{ backgroundColor: color }}
              />
            ))}
          </div>
        </div>

        {(toolState.currentTool === 'pen' || toolState.currentTool === 'eraser' || toolState.currentTool === 'line') && (
          <div className="p-2">
            <div className="text-xs text-gray-500 mb-1">
              {toolState.currentTool === 'eraser' ? '擦除大小' : '粗细'}: {toolState.strokeWidth}px
            </div>
            <input
              type="range"
              min="1"
              max={toolState.currentTool === 'eraser' ? '50' : '20'}
              value={toolState.strokeWidth}
              onChange={(e) => setToolState({ strokeWidth: Number(e.target.value) })}
              className="w-full h-1 bg-gray-200 rounded-lg appearance-none cursor-pointer"
            />
          </div>
        )}

        {toolState.currentTool === 'pen' && (
          <div className="p-2">
            <div className="text-xs text-gray-500 mb-1">透明度: {Math.round(toolState.opacity * 100)}%</div>
            <input
              type="range"
              min="10"
              max="100"
              value={toolState.opacity * 100}
              onChange={(e) => setToolState({ opacity: Number(e.target.value) / 100 })}
              className="w-full h-1 bg-gray-200 rounded-lg appearance-none cursor-pointer"
            />
          </div>
        )}

        {toolState.currentTool === 'sticky' && (
          <div className="p-2">
            <div className="text-xs text-gray-500 mb-1">便签颜色</div>
            <div className="grid grid-cols-4 gap-1">
              {stickyColors.map((color) => (
                <button
                  key={color}
                  onClick={() => setToolState({ stickyColor: color })}
                  className={`w-5 h-5 rounded border-2 ${
                    toolState.stickyColor === color
                      ? 'border-primary-600 scale-110'
                      : 'border-gray-300'
                  } transition-transform`}
                  style={{ backgroundColor: color }}
                />
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
