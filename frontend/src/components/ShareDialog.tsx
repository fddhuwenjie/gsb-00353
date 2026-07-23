import { useState, useEffect, useCallback } from 'react';
import { Share2, Copy, Trash2, X, Link, Clock } from 'lucide-react';
import { useBoardStore } from '../store/useBoardStore';
import type { ShareLink } from '@/types';

interface ShareDialogProps {
  isOpen: boolean;
  onClose: () => void;
  boardId: string;
}

export function ShareDialog({ isOpen, onClose, boardId }: ShareDialogProps) {
  const { shareLinks, setShareLinks } = useBoardStore();
  const [permission, setPermission] = useState<'read' | 'edit'>('read');
  const [expiresIn, setExpiresIn] = useState<number | null>(null);
  const [creating, setCreating] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const fetchShareLinks = useCallback(async () => {
    try {
      const res = await fetch(`/api/share/${boardId}`);
      if (res.ok) {
        const data = await res.json();
        setShareLinks(data);
      }
    } catch {}
  }, [boardId, setShareLinks]);

  useEffect(() => {
    if (isOpen) {
      fetchShareLinks();
    }
  }, [isOpen, fetchShareLinks]);

  const handleCreate = async () => {
    setCreating(true);
    try {
      const body: { permission: string; expiresIn?: number } = { permission };
      if (expiresIn !== null) {
        body.expiresIn = expiresIn;
      }
      const res = await fetch(`/api/share/${boardId}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      if (res.ok) {
        await fetchShareLinks();
      }
    } catch {} finally {
      setCreating(false);
    }
  };

  const handleDelete = async (linkId: string) => {
    try {
      const res = await fetch(`/api/share/${boardId}/${linkId}`, { method: 'DELETE' });
      if (res.ok) {
        setShareLinks(shareLinks.filter((l) => l.id !== linkId));
      }
    } catch {}
  };

  const handleCopy = async (token: string, linkId: string) => {
    const url = `${window.location.origin}/board/${boardId}?share=${token}`;
    await navigator.clipboard.writeText(url);
    setCopiedId(linkId);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const formatTime = (timestamp: number) => {
    return new Date(timestamp).toLocaleString('zh-CN');
  };

  const formatExpiry = (expiresAt: number | null) => {
    if (!expiresAt) return null;
    const diff = expiresAt - Date.now();
    if (diff <= 0) return '已过期';
    const hours = Math.floor(diff / 3600000);
    const days = Math.floor(hours / 24);
    return days > 0 ? `${days}天后过期` : `${hours}小时后过期`;
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      <div className="absolute inset-0 bg-black/40" onClick={onClose} />
      <div className="relative bg-white rounded-xl shadow-2xl max-w-md w-full mx-4 p-6">
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-2">
            <Share2 size={20} className="text-primary-600" />
            <h2 className="text-lg font-semibold text-gray-900">分享链接</h2>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-lg flex items-center justify-center text-gray-400 hover:bg-gray-100 hover:text-gray-600 transition-colors"
          >
            <X size={18} />
          </button>
        </div>

        <div className="mb-6">
          <h3 className="text-sm font-medium text-gray-700 mb-3">创建分享链接</h3>
          <div className="space-y-3">
            <div className="flex items-center gap-3">
              <label className="text-sm text-gray-600 w-16 shrink-0">权限</label>
              <select
                value={permission}
                onChange={(e) => setPermission(e.target.value as 'read' | 'edit')}
                className="flex-1 border border-gray-300 rounded-lg px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
              >
                <option value="read">只读</option>
                <option value="edit">可编辑</option>
              </select>
            </div>
            <div className="flex items-center gap-3">
              <label className="text-sm text-gray-600 w-16 shrink-0">有效期</label>
              <select
                value={expiresIn === null ? '0' : String(expiresIn)}
                onChange={(e) => setExpiresIn(e.target.value === '0' ? null : Number(e.target.value))}
                className="flex-1 border border-gray-300 rounded-lg px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
              >
                <option value="0">永久有效</option>
                <option value="3600000">1小时</option>
                <option value="86400000">1天</option>
                <option value="604800000">7天</option>
                <option value="2592000000">30天</option>
              </select>
            </div>
            <button
              onClick={handleCreate}
              disabled={creating}
              className="w-full bg-primary-600 text-white rounded-lg px-4 py-2 text-sm font-medium hover:bg-primary-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              {creating ? '创建中...' : '创建'}
            </button>
          </div>
        </div>

        {shareLinks.length > 0 && (
          <div>
            <h3 className="text-sm font-medium text-gray-700 mb-3">已有链接</h3>
            <div className="space-y-2 max-h-60 overflow-y-auto">
              {shareLinks.map((link: ShareLink) => {
                const expiry = formatExpiry(link.expiresAt);
                return (
                  <div
                    key={link.id}
                    className="border border-gray-200 rounded-lg p-3"
                  >
                    <div className="flex items-center justify-between mb-1.5">
                      <div className="flex items-center gap-2">
                        <Link size={14} className="text-gray-400" />
                        <span
                          className="text-xs text-gray-500 truncate max-w-[200px]"
                          title={`${window.location.origin}/board/${boardId}?share=${link.token}`}
                        >
                          {`${window.location.origin}/board/${boardId}?share=${link.token}`}
                        </span>
                      </div>
                      <span
                        className={`text-xs px-2 py-0.5 rounded-full font-medium ${
                          link.permission === 'edit'
                            ? 'bg-blue-100 text-blue-700'
                            : 'bg-gray-100 text-gray-600'
                        }`}
                      >
                        {link.permission === 'edit' ? '可编辑' : '只读'}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2 text-xs text-gray-400">
                        <Clock size={12} />
                        <span>{formatTime(link.createdAt)}</span>
                        {expiry && (
                          <span className={expiry === '已过期' ? 'text-red-500' : 'text-amber-500'}>
                            {expiry}
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          onClick={() => handleCopy(link.token, link.id)}
                          className="w-7 h-7 rounded flex items-center justify-center text-gray-400 hover:bg-gray-100 hover:text-gray-600 transition-colors"
                          title="复制链接"
                        >
                          <Copy size={14} />
                        </button>
                        <button
                          onClick={() => handleDelete(link.id)}
                          className="w-7 h-7 rounded flex items-center justify-center text-gray-400 hover:bg-red-50 hover:text-red-500 transition-colors"
                          title="删除链接"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>
                    {copiedId === link.id && (
                      <div className="text-xs text-green-600 mt-1">已复制到剪贴板</div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
