import {
  AlignStartVertical,
  AlignCenterVertical,
  AlignEndVertical,
  AlignStartHorizontal,
  AlignCenterHorizontal,
  AlignEndHorizontal,
  MoveHorizontal,
  MoveVertical,
} from 'lucide-react';
import { useBoardStore } from '../store/useBoardStore';
import { useWebSocket } from '../hooks/useWebSocket';

interface AlignmentToolbarProps {
  selectedElementIds: string[];
}

export function AlignmentToolbar({ selectedElementIds }: AlignmentToolbarProps) {
  const { alignElements, distributeElements, boardId } = useBoardStore();
  const { sendElementsBatchUpdate } = useWebSocket({ boardId: boardId || '' });

  if (selectedElementIds.length < 2) return null;

  const handleAlign = (direction: 'left' | 'centerH' | 'right' | 'top' | 'centerV' | 'bottom') => {
    alignElements(selectedElementIds, direction);
    const updatedElements = useBoardStore.getState().elements.filter((el) =>
      selectedElementIds.includes(el.id)
    );
    sendElementsBatchUpdate(updatedElements);
  };

  const handleDistribute = (direction: 'horizontal' | 'vertical') => {
    distributeElements(selectedElementIds, direction);
    const updatedElements = useBoardStore.getState().elements.filter((el) =>
      selectedElementIds.includes(el.id)
    );
    sendElementsBatchUpdate(updatedElements);
  };

  const alignButtons = [
    { direction: 'left' as const, icon: <AlignStartVertical size={16} />, label: '左对齐' },
    { direction: 'centerH' as const, icon: <AlignCenterVertical size={16} />, label: '水平居中' },
    { direction: 'right' as const, icon: <AlignEndVertical size={16} />, label: '右对齐' },
    { direction: 'top' as const, icon: <AlignStartHorizontal size={16} />, label: '顶部对齐' },
    { direction: 'centerV' as const, icon: <AlignCenterHorizontal size={16} />, label: '垂直居中' },
    { direction: 'bottom' as const, icon: <AlignEndHorizontal size={16} />, label: '底部对齐' },
  ];

  const distributeButtons = [
    { direction: 'horizontal' as const, icon: <MoveHorizontal size={16} />, label: '水平等距分布' },
    { direction: 'vertical' as const, icon: <MoveVertical size={16} />, label: '垂直等距分布' },
  ];

  return (
    <div className="absolute bottom-16 left-1/2 -translate-x-1/2 z-20">
      <div className="bg-white rounded-lg shadow-lg p-1 flex items-center gap-0.5">
        {alignButtons.map((btn) => (
          <button
            key={btn.direction}
            onClick={() => handleAlign(btn.direction)}
            className="w-8 h-8 rounded flex items-center justify-center text-gray-600 hover:bg-gray-100 hover:text-gray-900 transition-colors"
            title={btn.label}
          >
            {btn.icon}
          </button>
        ))}
        {selectedElementIds.length >= 3 && (
          <>
            <div className="w-px h-5 bg-gray-200 mx-1" />
            {distributeButtons.map((btn) => (
              <button
                key={btn.direction}
                onClick={() => handleDistribute(btn.direction)}
                className="w-8 h-8 rounded flex items-center justify-center text-gray-600 hover:bg-gray-100 hover:text-gray-900 transition-colors"
                title={btn.label}
              >
                {btn.icon}
              </button>
            ))}
          </>
        )}
      </div>
    </div>
  );
}
