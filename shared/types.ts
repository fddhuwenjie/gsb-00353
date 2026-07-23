export const MessageType = {
  JOIN: 'join',
  LEAVE: 'leave',
  CURSOR_UPDATE: 'cursor_update',
  ELEMENT_ADD: 'element_add',
  ELEMENT_UPDATE: 'element_update',
  ELEMENT_DELETE: 'element_delete',
  ELEMENTS_BATCH_UPDATE: 'elements_batch_update',
  SYNC_STATE: 'sync_state',
  USER_LIST: 'user_list',
  ELEMENT_LOCK: 'element_lock',
  ELEMENT_UNLOCK: 'element_unlock',
  COMMENT_ADD: 'comment_add',
  COMMENT_REPLY: 'comment_reply',
  ERROR: 'error',
} as const;

export type MessageType = typeof MessageType[keyof typeof MessageType];

export type ElementType = 'pen' | 'line' | 'rectangle' | 'ellipse' | 'arrow' | 'text' | 'sticky' | 'eraser';

export interface Point {
  x: number;
  y: number;
}

export interface CanvasElement {
  id: string;
  type: ElementType;
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number;
  zIndex: number;
  strokeColor?: string;
  strokeWidth?: number;
  fillColor?: string;
  opacity?: number;
  points?: Point[];
  text?: string;
  fontSize?: number;
  stickyColor?: string;
  lockedBy?: string | null;
}

export interface User {
  id: string;
  name: string;
  color: string;
  cursor: Point;
  boardId: string;
}

export interface Board {
  id: string;
  name: string;
  thumbnail: string;
  createdAt: number;
  updatedAt: number;
  elements: CanvasElement[];
}

export interface BoardMetadata {
  id: string;
  name: string;
  thumbnail: string;
  createdAt: number;
  updatedAt: number;
}

export type ToolType = 'select' | 'pen' | 'line' | 'rectangle' | 'ellipse' | 'arrow' | 'text' | 'eraser' | 'sticky';

export interface ToolState {
  currentTool: ToolType;
  strokeColor: string;
  strokeWidth: number;
  fillColor: string;
  opacity: number;
  fontSize: number;
  stickyColor: string;
}

export interface ViewportState {
  zoom: number;
  offsetX: number;
  offsetY: number;
}

export interface SelectionState {
  selectedElementId: string | null;
  selectionBox: { x: number; y: number; width: number; height: number } | null;
  selectedElementIds: string[];
}

export interface Template {
  id: string;
  name: string;
  description: string;
  category: 'preset' | 'custom';
  thumbnail: string;
  elements: CanvasElement[];
  createdAt: number;
  createdBy?: string;
}

export interface VersionSnapshot {
  id: string;
  boardId: string;
  elements: CanvasElement[];
  thumbnail: string;
  createdAt: number;
  description: string;
}

export interface Comment {
  id: string;
  boardId: string;
  userId: string;
  userName: string;
  userColor: string;
  x: number;
  y: number;
  text: string;
  mentions: string[];
  parentId: string | null;
  replies: Comment[];
  createdAt: number;
  resolved: boolean;
}

export interface ShareLink {
  id: string;
  boardId: string;
  token: string;
  permission: 'read' | 'edit';
  createdAt: number;
  expiresAt: number | null;
}

export interface AlignmentGuide {
  type: 'horizontal' | 'vertical';
  position: number;
  start: number;
  end: number;
}

export type ConnectionState = 'connecting' | 'open' | 'reconnecting' | 'closed';

export interface JoinPayload {
  user: User;
  elements: CanvasElement[];
  comments: Comment[];
  users: User[];
}

export interface ElementDeletePayload {
  id: string;
}

export interface ElementUpdatePayload {
  id: string;
  updates: Partial<CanvasElement>;
}

export interface ElementLockPayload {
  elementId: string;
  lockedBy: string;
}

export interface ElementUnlockPayload {
  elementId: string;
}

export interface CursorUpdatePayload {
  userId: string;
  cursor: Point;
}

export interface CommentAddPayload {
  comment: Comment;
}

export interface CommentReplyPayload {
  commentId: string;
  reply: Comment;
}

export interface ErrorPayload {
  message: string;
  code?: string;
}

export interface WSMessageBase {
  type: MessageType;
  userId: string;
  boardId: string;
  timestamp: number;
}

export interface JoinMessage extends WSMessageBase {
  type: typeof MessageType.JOIN;
  data: JoinPayload;
}

export interface JoinRequestMessage extends WSMessageBase {
  type: typeof MessageType.JOIN;
  data: Record<string, never>;
}

export interface LeaveMessage extends WSMessageBase {
  type: typeof MessageType.LEAVE;
  data: { userId: string };
}

export interface CursorUpdateMessage extends WSMessageBase {
  type: typeof MessageType.CURSOR_UPDATE;
  data: CursorUpdatePayload;
}

export interface ElementAddMessage extends WSMessageBase {
  type: typeof MessageType.ELEMENT_ADD;
  data: CanvasElement;
}

export interface ElementUpdateMessage extends WSMessageBase {
  type: typeof MessageType.ELEMENT_UPDATE;
  data: ElementUpdatePayload;
}

export interface ElementDeleteMessage extends WSMessageBase {
  type: typeof MessageType.ELEMENT_DELETE;
  data: ElementDeletePayload;
}

export interface ElementsBatchUpdateMessage extends WSMessageBase {
  type: typeof MessageType.ELEMENTS_BATCH_UPDATE;
  data: CanvasElement[];
}

export interface SyncStateMessage extends WSMessageBase {
  type: typeof MessageType.SYNC_STATE;
  data: JoinPayload;
}

export interface UserListMessage extends WSMessageBase {
  type: typeof MessageType.USER_LIST;
  data: User[];
}

export interface ElementLockMessage extends WSMessageBase {
  type: typeof MessageType.ELEMENT_LOCK;
  data: ElementLockPayload;
}

export interface ElementUnlockMessage extends WSMessageBase {
  type: typeof MessageType.ELEMENT_UNLOCK;
  data: ElementUnlockPayload;
}

export interface CommentAddMessage extends WSMessageBase {
  type: typeof MessageType.COMMENT_ADD;
  data: Comment;
}

export interface CommentReplyMessage extends WSMessageBase {
  type: typeof MessageType.COMMENT_REPLY;
  data: CommentReplyPayload;
}

export interface ErrorMessage extends WSMessageBase {
  type: typeof MessageType.ERROR;
  data: ErrorPayload;
}

export type WSMessage =
  | JoinMessage
  | JoinRequestMessage
  | LeaveMessage
  | CursorUpdateMessage
  | ElementAddMessage
  | ElementUpdateMessage
  | ElementDeleteMessage
  | ElementsBatchUpdateMessage
  | SyncStateMessage
  | UserListMessage
  | ElementLockMessage
  | ElementUnlockMessage
  | CommentAddMessage
  | CommentReplyMessage
  | ErrorMessage;

export function createWSMessage<T extends WSMessage>(
  type: T['type'],
  userId: string,
  boardId: string,
  data: T['data']
): T {
  return { type, userId, boardId, data, timestamp: Date.now() } as T;
}
