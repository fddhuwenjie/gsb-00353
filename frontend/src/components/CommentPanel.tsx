import { useState, useEffect, useRef, useCallback } from 'react';
import { v4 as uuidv4 } from 'uuid';
import { MessageCircle, Reply, Check, AtSign, X, Send } from 'lucide-react';
import { useBoardStore } from '../store/useBoardStore';
import { useWebSocket } from '../hooks/useWebSocket';
import type { Comment } from '@/types';

interface CommentPanelProps {
  isOpen: boolean;
  onClose: () => void;
  boardId: string;
}

function formatTime(timestamp: number): string {
  const date = new Date(timestamp);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffMin = Math.floor(diffMs / 60000);
  const diffHour = Math.floor(diffMs / 3600000);
  const diffDay = Math.floor(diffMs / 86400000);

  if (diffMin < 1) return '刚刚';
  if (diffMin < 60) return `${diffMin}分钟前`;
  if (diffHour < 24) return `${diffHour}小时前`;
  if (diffDay < 30) return `${diffDay}天前`;
  return date.toLocaleDateString('zh-CN');
}

function renderCommentText(text: string) {
  const parts = text.split(/(@\S+)/g);
  return parts.map((part, i) =>
    part.startsWith('@') ? (
      <span key={i} className="text-blue-500 font-medium">{part}</span>
    ) : (
      <span key={i}>{part}</span>
    )
  );
}

export function CommentPanel({ isOpen, onClose, boardId }: CommentPanelProps) {
  const { comments, users, currentUser, setComments, addComment, addReplyToComment, resolveComment } = useBoardStore();
  const { sendCommentAdd, sendCommentReply } = useWebSocket(boardId);

  const [newCommentText, setNewCommentText] = useState('');
  const [replyingTo, setReplyingTo] = useState<string | null>(null);
  const [replyTexts, setReplyTexts] = useState<Record<string, string>>({});
  const [showMentions, setShowMentions] = useState(false);
  const [mentionSearch, setMentionSearch] = useState('');
  const [mentionType, setMentionType] = useState<'new' | `reply-${string}`>('new');
  const mentionRef = useRef<HTMLDivElement>(null);
  const newInputRef = useRef<HTMLInputElement>(null);

  const rootComments = comments
    .filter((c) => !c.parentId)
    .sort((a, b) => b.createdAt - a.createdAt);

  const totalComments = comments.length;

  useEffect(() => {
    if (!isOpen || !boardId) return;
    fetch(`/api/boards/${boardId}/comments`)
      .then((res) => res.json())
      .then((data: Comment[]) => setComments(data))
      .catch(() => {});
  }, [isOpen, boardId, setComments]);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (mentionRef.current && !mentionRef.current.contains(e.target as Node)) {
        setShowMentions(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleInputChange = useCallback(
    (value: string, type: 'new' | `reply-${string}`) => {
      const lastAtIndex = value.lastIndexOf('@');
      if (lastAtIndex !== -1) {
        const afterAt = value.slice(lastAtIndex + 1);
        const hasSpaceAfterAt = afterAt.includes(' ');
        if (!hasSpaceAfterAt) {
          setShowMentions(true);
          setMentionSearch(afterAt);
          setMentionType(type);
        } else {
          setShowMentions(false);
        }
      } else {
        setShowMentions(false);
      }

      if (type === 'new') {
        setNewCommentText(value);
      } else {
        const commentId = type.replace('reply-', '');
        setReplyTexts((prev) => ({ ...prev, [commentId]: value }));
      }
    },
    []
  );

  const selectMention = useCallback(
    (userName: string) => {
      if (mentionType === 'new') {
        const lastAtIndex = newCommentText.lastIndexOf('@');
        if (lastAtIndex !== -1) {
          const before = newCommentText.slice(0, lastAtIndex);
          setNewCommentText(`${before}@${userName} `);
        }
      } else {
        const commentId = mentionType.replace('reply-', '');
        const currentText = replyTexts[commentId] || '';
        const lastAtIndex = currentText.lastIndexOf('@');
        if (lastAtIndex !== -1) {
          const before = currentText.slice(0, lastAtIndex);
          setReplyTexts((prev) => ({ ...prev, [commentId]: `${before}@${userName} ` }));
        }
      }
      setShowMentions(false);
      setMentionSearch('');
    },
    [mentionType, newCommentText, replyTexts]
  );

  const extractMentions = (text: string): string[] => {
    const matches = text.match(/@(\S+)/g);
    return matches ? matches.map((m) => m.slice(1)) : [];
  };

  const handleAddComment = () => {
    if (!newCommentText.trim() || !currentUser) return;
    const mentions = extractMentions(newCommentText);
    const commentId = uuidv4();
    const now = Date.now();
    const comment: Comment = {
      id: commentId,
      boardId,
      userId: currentUser.id,
      userName: currentUser.name,
      userColor: currentUser.color,
      x: 0,
      y: 0,
      text: newCommentText,
      mentions,
      parentId: null,
      replies: [],
      createdAt: now,
      resolved: false,
    };
    addComment(comment);
    sendCommentAdd({ id: commentId, x: 0, y: 0, text: newCommentText, mentions });
    setNewCommentText('');
  };

  const handleReply = (commentId: string) => {
    const text = replyTexts[commentId]?.trim();
    if (!text || !currentUser) return;
    const mentions = extractMentions(text);
    const replyId = uuidv4();
    const now = Date.now();
    const reply: Comment = {
      id: replyId,
      boardId,
      userId: currentUser.id,
      userName: currentUser.name,
      userColor: currentUser.color,
      x: 0,
      y: 0,
      text,
      mentions,
      parentId: commentId,
      replies: [],
      createdAt: now,
      resolved: false,
    };
    addReplyToComment(commentId, reply);
    sendCommentReply({ commentId, text, mentions, id: replyId });
    setReplyTexts((prev) => ({ ...prev, [commentId]: '' }));
    setReplyingTo(null);
  };

  const handleResolve = async (commentId: string) => {
    try {
      await fetch(`/api/comments/${commentId}/resolve`, { method: 'POST' });
      resolveComment(commentId);
    } catch {}
  };

  const filteredUsers = users.filter((u) =>
    u.name.toLowerCase().includes(mentionSearch.toLowerCase())
  );

  if (!isOpen) return null;

  return (
    <div className="fixed right-0 top-0 h-full w-80 bg-white shadow-xl border-l border-gray-200 flex flex-col z-50">
      <div className="flex items-center justify-between px-4 py-3 border-b border-gray-200">
        <div className="flex items-center gap-2">
          <MessageCircle size={18} className="text-gray-700" />
          <h2 className="font-semibold text-gray-800">评论</h2>
          <span className="text-xs text-gray-500 bg-gray-100 px-2 py-0.5 rounded-full">
            {totalComments}
          </span>
        </div>
        <button onClick={onClose} className="p-1 hover:bg-gray-100 rounded">
          <X size={18} className="text-gray-500" />
        </button>
      </div>

      <div className="p-3 border-b border-gray-100">
        <div className="flex gap-2 relative">
          <div className="flex-1 relative">
            <input
              ref={newInputRef}
              type="text"
              value={newCommentText}
              onChange={(e) => handleInputChange(e.target.value, 'new')}
              onKeyDown={(e) => {
                if (e.key === 'Escape') setShowMentions(false);
                if (e.key === 'Enter') handleAddComment();
              }}
              placeholder="添加评论... 使用 @ 提及用户"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-400"
            />
            <AtSign size={14} className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400" />
          </div>
          <button
            onClick={handleAddComment}
            disabled={!newCommentText.trim()}
            className="p-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <Send size={16} />
          </button>
        </div>
        {showMentions && mentionType === 'new' && filteredUsers.length > 0 && (
          <div ref={mentionRef} className="absolute left-3 right-3 mt-1 bg-white border border-gray-200 rounded-lg shadow-lg max-h-40 overflow-y-auto z-10">
            {filteredUsers.map((u) => (
              <button
                key={u.id}
                onClick={() => selectMention(u.name)}
                className="w-full flex items-center gap-2 px-3 py-2 hover:bg-gray-50 text-left text-sm"
              >
                <div
                  className="w-6 h-6 rounded-full flex items-center justify-center text-white text-xs font-medium shrink-0"
                  style={{ backgroundColor: u.color }}
                >
                  {u.name[0]}
                </div>
                <span>{u.name}</span>
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="flex-1 overflow-y-auto">
        {rootComments.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-gray-400">
            <MessageCircle size={32} className="mb-2" />
            <p className="text-sm">暂无评论</p>
          </div>
        ) : (
          <div className="p-3 space-y-3">
            {rootComments.map((comment) => (
              <div key={comment.id}>
                <div
                  className={`p-3 rounded-lg border ${
                    comment.resolved ? 'bg-green-50 border-green-200' : 'bg-gray-50 border-gray-200'
                  }`}
                >
                  <div className="flex items-start gap-2">
                    <div
                      className="w-7 h-7 rounded-full flex items-center justify-center text-white text-xs font-medium shrink-0"
                      style={{ backgroundColor: comment.userColor }}
                    >
                      {comment.userName[0]}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-medium text-gray-800">{comment.userName}</span>
                        <span className="text-xs text-gray-400">{formatTime(comment.createdAt)}</span>
                      </div>
                      <p className="text-sm text-gray-700 mt-1 break-words">
                        {renderCommentText(comment.text)}
                      </p>
                      <div className="flex items-center gap-3 mt-2">
                        {comment.replies.length > 0 && (
                          <span className="text-xs text-gray-400 flex items-center gap-1">
                            <Reply size={12} />
                            {comment.replies.length}条回复
                          </span>
                        )}
                        <button
                          onClick={() =>
                            setReplyingTo(replyingTo === comment.id ? null : comment.id)
                          }
                          className="text-xs text-blue-500 hover:text-blue-600 flex items-center gap-1"
                        >
                          <Reply size={12} />
                          回复
                        </button>
                        {!comment.resolved && (
                          <button
                            onClick={() => handleResolve(comment.id)}
                            className="text-xs text-green-600 hover:text-green-700 flex items-center gap-1"
                          >
                            <Check size={12} />
                            已解决
                          </button>
                        )}
                        {comment.resolved && (
                          <span className="text-xs text-green-600 bg-green-100 px-2 py-0.5 rounded-full flex items-center gap-1">
                            <Check size={12} />
                            已解决
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                </div>

                {comment.replies.length > 0 && (
                  <div className="ml-6 mt-1 space-y-1">
                    {comment.replies.map((reply) => (
                      <div
                        key={reply.id}
                        className="p-2 rounded-lg bg-gray-50 border border-gray-100"
                      >
                        <div className="flex items-start gap-2">
                          <div
                            className="w-5 h-5 rounded-full flex items-center justify-center text-white text-[10px] font-medium shrink-0"
                            style={{ backgroundColor: reply.userColor }}
                          >
                            {reply.userName[0]}
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="text-xs font-medium text-gray-800">{reply.userName}</span>
                              <span className="text-[10px] text-gray-400">{formatTime(reply.createdAt)}</span>
                            </div>
                            <p className="text-xs text-gray-700 mt-0.5 break-words">
                              {renderCommentText(reply.text)}
                            </p>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {replyingTo === comment.id && (
                  <div className="ml-6 mt-1 flex gap-2 relative">
                    <div className="flex-1">
                      <input
                        type="text"
                        value={replyTexts[comment.id] || ''}
                        onChange={(e) => handleInputChange(e.target.value, `reply-${comment.id}`)}
                        onKeyDown={(e) => {
                          if (e.key === 'Escape') setShowMentions(false);
                          if (e.key === 'Enter') handleReply(comment.id);
                        }}
                        placeholder="回复... 使用 @ 提及用户"
                        className="w-full px-2 py-1.5 border border-gray-300 rounded text-xs focus:outline-none focus:ring-1 focus:ring-blue-400"
                        autoFocus
                      />
                      {showMentions && mentionType === `reply-${comment.id}` && filteredUsers.length > 0 && (
                        <div className="absolute left-0 right-0 mt-1 bg-white border border-gray-200 rounded-lg shadow-lg max-h-32 overflow-y-auto z-10">
                          {filteredUsers.map((u) => (
                            <button
                              key={u.id}
                              onClick={() => selectMention(u.name)}
                              className="w-full flex items-center gap-2 px-2 py-1.5 hover:bg-gray-50 text-left text-xs"
                            >
                              <div
                                className="w-5 h-5 rounded-full flex items-center justify-center text-white text-[10px] font-medium shrink-0"
                                style={{ backgroundColor: u.color }}
                              >
                                {u.name[0]}
                              </div>
                              <span>{u.name}</span>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                    <button
                      onClick={() => handleReply(comment.id)}
                      disabled={!replyTexts[comment.id]?.trim()}
                      className="p-1.5 bg-blue-500 text-white rounded hover:bg-blue-600 disabled:opacity-40 disabled:cursor-not-allowed"
                    >
                      <Send size={12} />
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
