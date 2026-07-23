import { useEffect, useState, useRef, useCallback } from 'react';
import { History, RotateCcw, GitCompare, X, Clock } from 'lucide-react';
import { useBoardStore } from '../store/useBoardStore';
import { drawElement } from '../utils/canvas';
import type { CanvasElement, VersionSnapshot } from '@/types';

interface VersionHistoryPanelProps {
  isOpen: boolean;
  onClose: () => void;
  boardId: string;
}

interface DiffItem {
  id: string;
  type: 'added' | 'deleted' | 'modified';
  element: CanvasElement;
  oldElement?: CanvasElement;
}

function formatTimestamp(timestamp: number): string {
  const date = new Date(timestamp);
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const yesterday = new Date(today.getTime() - 86400000);
  const snapshotDate = new Date(date.getFullYear(), date.getMonth(), date.getDate());

  const hours = date.getHours().toString().padStart(2, '0');
  const minutes = date.getMinutes().toString().padStart(2, '0');

  if (snapshotDate.getTime() === today.getTime()) {
    return `今天 ${hours}:${minutes}`;
  }
  if (snapshotDate.getTime() === yesterday.getTime()) {
    return `昨天 ${hours}:${minutes}`;
  }
  const month = (date.getMonth() + 1).toString().padStart(2, '0');
  const day = date.getDate().toString().padStart(2, '0');
  return `${month}/${day} ${hours}:${minutes}`;
}

function computeDiff(snapshotA: VersionSnapshot, snapshotB: VersionSnapshot): DiffItem[] {
  const mapA = new Map<string, CanvasElement>();
  snapshotA.elements.forEach((el) => mapA.set(el.id, el));

  const mapB = new Map<string, CanvasElement>();
  snapshotB.elements.forEach((el) => mapB.set(el.id, el));

  const diffs: DiffItem[] = [];

  mapB.forEach((elB, id) => {
    if (!mapA.has(id)) {
      diffs.push({ id, type: 'added', element: elB });
    }
  });

  mapA.forEach((elA, id) => {
    if (!mapB.has(id)) {
      diffs.push({ id, type: 'deleted', element: elA });
    }
  });

  mapA.forEach((elA, id) => {
    const elB = mapB.get(id);
    if (elB && JSON.stringify(elA) !== JSON.stringify(elB)) {
      diffs.push({ id, type: 'modified', element: elB, oldElement: elA });
    }
  });

  return diffs;
}

export function VersionHistoryPanel({ isOpen, onClose, boardId }: VersionHistoryPanelProps) {
  const { versionSnapshots, setVersionSnapshots, setElements } = useBoardStore();
  const [selectedSnapshot, setSelectedSnapshot] = useState<VersionSnapshot | null>(null);
  const [selectedForCompare, setSelectedForCompare] = useState<string[]>([]);
  const [diffResult, setDiffResult] = useState<DiffItem[] | null>(null);
  const [rollingBack, setRollingBack] = useState<string | null>(null);
  const previewCanvasRef = useRef<HTMLCanvasElement>(null);

  const fetchVersions = useCallback(async () => {
    try {
      const res = await fetch(`/api/boards/${boardId}/versions`);
      if (res.ok) {
        const data = await res.json();
        setVersionSnapshots(data);
      }
    } catch {
      console.error('Failed to fetch versions');
    }
  }, [boardId, setVersionSnapshots]);

  useEffect(() => {
    if (isOpen && boardId) {
      fetchVersions();
    }
  }, [isOpen, boardId, fetchVersions]);

  useEffect(() => {
    if (!selectedSnapshot || !previewCanvasRef.current) return;
    const canvas = previewCanvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    const elements = selectedSnapshot.elements;
    if (elements.length === 0) return;

    const bounds = elements.reduce(
      (acc, el) => ({
        minX: Math.min(acc.minX, el.x),
        minY: Math.min(acc.minY, el.y),
        maxX: Math.max(acc.maxX, el.x + el.width),
        maxY: Math.max(acc.maxY, el.y + el.height),
      }),
      { minX: Infinity, minY: Infinity, maxX: -Infinity, maxY: -Infinity }
    );

    const contentWidth = bounds.maxX - bounds.minX;
    const contentHeight = bounds.maxY - bounds.minY;
    const padding = 20;
    const scaleX = (canvas.width - padding * 2) / Math.max(contentWidth, 1);
    const scaleY = (canvas.height - padding * 2) / Math.max(contentHeight, 1);
    const scale = Math.min(scaleX, scaleY, 1);

    ctx.save();
    ctx.translate(canvas.width / 2, canvas.height / 2);
    ctx.scale(scale, scale);
    ctx.translate(-(bounds.minX + contentWidth / 2), -(bounds.minY + contentHeight / 2));

    elements.forEach((el) => drawElement(ctx, el));
    ctx.restore();
  }, [selectedSnapshot]);

  const handleRollback = async (snapshotId: string) => {
    setRollingBack(snapshotId);
    try {
      const res = await fetch(`/api/boards/${boardId}/versions/rollback/${snapshotId}`, {
        method: 'POST',
      });
      if (res.ok) {
        const data = await res.json();
        setElements(data.elements || data);
        await fetchVersions();
      }
    } catch {
      console.error('Failed to rollback');
    } finally {
      setRollingBack(null);
    }
  };

  const toggleCompareSelection = (snapshotId: string) => {
    setSelectedForCompare((prev) => {
      if (prev.includes(snapshotId)) {
        return prev.filter((id) => id !== snapshotId);
      }
      if (prev.length >= 2) {
        return [prev[1], snapshotId];
      }
      return [...prev, snapshotId];
    });
    setDiffResult(null);
  };

  const handleCompare = () => {
    if (selectedForCompare.length !== 2) return;
    const sortedSnapshots = [...versionSnapshots]
      .filter((s) => selectedForCompare.includes(s.id))
      .sort((a, b) => a.createdAt - b.createdAt);
    if (sortedSnapshots.length === 2) {
      const diffs = computeDiff(sortedSnapshots[0], sortedSnapshots[1]);
      setDiffResult(diffs);
    }
  };

  const handleCloseDiff = () => {
    setDiffResult(null);
    setSelectedForCompare([]);
  };

  if (!isOpen) return null;

  return (
    <div className="absolute right-4 top-20 bottom-4 w-80 z-20">
      <div className="bg-white rounded-xl shadow-lg h-full flex flex-col">
        <div className="flex items-center justify-between p-3 border-b border-gray-200">
          <div className="flex items-center gap-2">
            <History size={18} className="text-primary-600" />
            <span className="font-medium text-gray-800">版本历史</span>
            <span className="text-xs text-gray-400">({versionSnapshots.length})</span>
          </div>
          <button
            onClick={onClose}
            className="p-1 hover:bg-gray-100 rounded transition-colors"
          >
            <X size={16} className="text-gray-500" />
          </button>
        </div>

        {diffResult ? (
          <div className="flex-1 overflow-y-auto p-3">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <GitCompare size={16} className="text-primary-600" />
                <span className="font-medium text-sm text-gray-700">版本对比</span>
              </div>
              <button
                onClick={handleCloseDiff}
                className="p-1 hover:bg-gray-100 rounded transition-colors"
              >
                <X size={14} className="text-gray-500" />
              </button>
            </div>
            {diffResult.length === 0 ? (
              <div className="text-center text-sm text-gray-400 py-8">两个版本无差异</div>
            ) : (
              <div className="space-y-1">
                {diffResult.map((diff) => (
                  <div
                    key={diff.id}
                    className={`flex items-center gap-2 p-2 rounded-lg text-sm ${
                      diff.type === 'added'
                        ? 'bg-green-50 border border-green-200'
                        : diff.type === 'deleted'
                        ? 'bg-red-50 border border-red-200'
                        : 'bg-yellow-50 border border-yellow-200'
                    }`}
                  >
                    <span
                      className={`w-2 h-2 rounded-full flex-shrink-0 ${
                        diff.type === 'added'
                          ? 'bg-green-500'
                          : diff.type === 'deleted'
                          ? 'bg-red-500'
                          : 'bg-yellow-500'
                      }`}
                    />
                    <span
                      className={`font-medium ${
                        diff.type === 'added'
                          ? 'text-green-700'
                          : diff.type === 'deleted'
                          ? 'text-red-700'
                          : 'text-yellow-700'
                      }`}
                    >
                      {diff.type === 'added' ? '新增' : diff.type === 'deleted' ? '删除' : '修改'}
                    </span>
                    <span className="text-gray-600 truncate">{diff.element.type}</span>
                    <span className="text-gray-400 text-xs truncate ml-auto">{diff.id.slice(0, 8)}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : (
          <>
            {selectedForCompare.length > 0 && (
              <div className="flex items-center gap-2 p-2 border-b border-gray-200 bg-gray-50">
                <span className="text-xs text-gray-500">
                  已选 {selectedForCompare.length}/2
                </span>
                {selectedForCompare.length === 2 && (
                  <button
                    onClick={handleCompare}
                    className="ml-auto flex items-center gap-1 px-3 py-1 bg-primary-600 text-white text-xs rounded-lg hover:bg-primary-700 transition-colors"
                  >
                    <GitCompare size={12} />
                    对比差异
                  </button>
                )}
              </div>
            )}

            <div className="flex-1 overflow-y-auto">
              {versionSnapshots.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-full text-gray-400">
                  <History size={48} className="mb-2 opacity-50" />
                  <p className="text-sm">暂无版本记录</p>
                </div>
              ) : (
                <div className="p-2 space-y-1">
                  {versionSnapshots.map((snapshot) => (
                    <div key={snapshot.id}>
                      <div className="flex items-center gap-2 mb-1">
                        <input
                          type="checkbox"
                          checked={selectedForCompare.includes(snapshot.id)}
                          onChange={() => toggleCompareSelection(snapshot.id)}
                          className="w-3.5 h-3.5 rounded border-gray-300 text-primary-600 focus:ring-primary-500 cursor-pointer"
                        />
                      </div>
                      <div
                        onClick={() => setSelectedSnapshot(snapshot === selectedSnapshot ? null : snapshot)}
                        className={`flex gap-2 p-2 rounded-lg cursor-pointer transition-all ${
                          selectedSnapshot?.id === snapshot.id
                            ? 'bg-primary-50 border border-primary-200'
                            : 'hover:bg-gray-50 border border-transparent'
                        }`}
                      >
                        <div className="flex-shrink-0">
                          {snapshot.thumbnail ? (
                            <img
                              src={snapshot.thumbnail}
                              alt=""
                              className="w-14 h-10 rounded object-cover bg-gray-100"
                            />
                          ) : (
                            <div className="w-14 h-10 rounded bg-gray-100 flex items-center justify-center">
                              <History size={16} className="text-gray-300" />
                            </div>
                          )}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-1">
                            <Clock size={12} className="text-gray-400" />
                            <span className="text-xs text-gray-500">
                              {formatTimestamp(snapshot.createdAt)}
                            </span>
                          </div>
                          <p className="text-sm text-gray-700 truncate mt-0.5">
                            {snapshot.description || '编辑操作'}
                          </p>
                        </div>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            handleRollback(snapshot.id);
                          }}
                          disabled={rollingBack === snapshot.id}
                          className="flex-shrink-0 p-1.5 hover:bg-primary-50 rounded transition-colors self-center"
                          title="回滚到此版本"
                        >
                          <RotateCcw
                            size={14}
                            className={rollingBack === snapshot.id ? 'text-gray-300 animate-spin' : 'text-primary-600'}
                          />
                        </button>
                      </div>

                      {selectedSnapshot?.id === snapshot.id && (
                        <div className="mt-2 mb-1">
                          <canvas
                            ref={previewCanvasRef}
                            width={280}
                            height={160}
                            className="w-full rounded-lg border border-gray-200 bg-white"
                          />
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
