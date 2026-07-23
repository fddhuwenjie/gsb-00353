import { create } from 'zustand';
import type {
  CanvasElement,
  ToolState,
  ViewportState,
  SelectionState,
  User,
  Template,
  VersionSnapshot,
  Comment,
  ShareLink,
  AlignmentGuide,
  ConnectionState,
} from '@/types';

interface BoardState {
  boardId: string | null;
  boardName: string;
  elements: CanvasElement[];
  toolState: ToolState;
  viewport: ViewportState;
  selection: SelectionState;
  users: User[];
  currentUser: User | null;
  templates: Template[];
  versionSnapshots: VersionSnapshot[];
  comments: Comment[];
  shareLinks: ShareLink[];
  alignmentGuides: AlignmentGuide[];
  showTemplatePanel: boolean;
  showVersionPanel: boolean;
  showCommentPanel: boolean;
  showSharePanel: boolean;
  connectionState: ConnectionState;
  setBoardId: (id: string | null) => void;
  setBoardName: (name: string) => void;
  setElements: (elements: CanvasElement[]) => void;
  addElement: (element: CanvasElement) => void;
  updateElement: (id: string, updates: Partial<CanvasElement>) => void;
  deleteElement: (id: string) => void;
  setToolState: (state: Partial<ToolState>) => void;
  setViewport: (viewport: Partial<ViewportState>) => void;
  setSelection: (selection: Partial<SelectionState>) => void;
  setUsers: (users: User[] | ((prev: User[]) => User[])) => void;
  setCurrentUser: (user: User | null) => void;
  setConnectionState: (state: ConnectionState) => void;
  clearSelection: () => void;
  bringToFront: (id: string) => void;
  sendToBack: (id: string) => void;
  moveUp: (id: string) => void;
  moveDown: (id: string) => void;
  setTemplates: (templates: Template[]) => void;
  addTemplate: (template: Template) => void;
  setVersionSnapshots: (snapshots: VersionSnapshot[]) => void;
  setComments: (comments: Comment[]) => void;
  addComment: (comment: Comment) => void;
  addReplyToComment: (commentId: string, reply: Comment) => void;
  resolveComment: (commentId: string) => void;
  applySnapshot: (elements: CanvasElement[], comments: Comment[], users: User[]) => void;
  setShareLinks: (links: ShareLink[]) => void;
  setShowTemplatePanel: (show: boolean) => void;
  setShowVersionPanel: (show: boolean) => void;
  setShowCommentPanel: (show: boolean) => void;
  setShowSharePanel: (show: boolean) => void;
  setAlignmentGuides: (guides: AlignmentGuide[]) => void;
  toggleElementLock: (elementId: string, userId: string) => void;
  setSelectedElementIds: (ids: string[]) => void;
  alignElements: (elementIds: string[], direction: 'left' | 'centerH' | 'right' | 'top' | 'centerV' | 'bottom') => void;
  distributeElements: (elementIds: string[], direction: 'horizontal' | 'vertical') => void;
}

export const useBoardStore = create<BoardState>((set) => ({
  boardId: null,
  boardName: '',
  elements: [],
  toolState: {
    currentTool: 'select',
    strokeColor: '#1F2937',
    strokeWidth: 3,
    fillColor: 'transparent',
    opacity: 1,
    fontSize: 16,
    stickyColor: '#FEF3C7',
  },
  viewport: {
    zoom: 1,
    offsetX: 0,
    offsetY: 0,
  },
  selection: {
    selectedElementId: null,
    selectionBox: null,
    selectedElementIds: [],
  },
  users: [],
  currentUser: null,
  templates: [],
  versionSnapshots: [],
  comments: [],
  shareLinks: [],
  alignmentGuides: [],
  showTemplatePanel: false,
  showVersionPanel: false,
  showCommentPanel: false,
  showSharePanel: false,
  connectionState: 'connecting',

  setBoardId: (id) => set({ boardId: id }),
  setBoardName: (name) => set({ boardName: name }),
  setElements: (elements) => set({ elements }),

  addElement: (element) => set((state) => {
    if (state.elements.some(el => el.id === element.id)) {
      return state;
    }
    return { elements: [...state.elements, element] };
  }),

  updateElement: (id, updates) => set((state) => ({
    elements: state.elements.map((el) =>
      el.id === id ? { ...el, ...updates } : el
    ),
  })),

  deleteElement: (id) => set((state) => ({
    elements: state.elements.filter((el) => el.id !== id),
    selection: state.selection.selectedElementId === id
      ? { selectedElementId: null, selectionBox: null, selectedElementIds: state.selection.selectedElementIds.filter(eid => eid !== id) }
      : state.selection,
  })),

  setToolState: (state) => set((prev) => ({
    toolState: { ...prev.toolState, ...state },
  })),

  setViewport: (viewport) => set((prev) => ({
    viewport: { ...prev.viewport, ...viewport },
  })),

  setSelection: (selection) => set((prev) => ({
    selection: { ...prev.selection, ...selection },
  })),

  setUsers: (users) => set((state) => ({
    users: typeof users === 'function' ? users(state.users) : users,
  })),
  setCurrentUser: (user) => set({ currentUser: user }),
  setConnectionState: (connectionState) => set({ connectionState }),

  clearSelection: () => set({
    selection: { selectedElementId: null, selectionBox: null, selectedElementIds: [] },
  }),

  bringToFront: (id) => set((state) => {
    const maxZ = Math.max(...state.elements.map((el) => el.zIndex), 0);
    return {
      elements: state.elements.map((el) =>
        el.id === id ? { ...el, zIndex: maxZ + 1 } : el
      ),
    };
  }),

  sendToBack: (id) => set((state) => {
    const minZ = Math.min(...state.elements.map((el) => el.zIndex), 0);
    return {
      elements: state.elements.map((el) =>
        el.id === id ? { ...el, zIndex: minZ - 1 } : el
      ),
    };
  }),

  moveUp: (id) => set((state) => {
    const sorted = [...state.elements].sort((a, b) => a.zIndex - b.zIndex);
    const index = sorted.findIndex((el) => el.id === id);
    if (index === -1 || index === sorted.length - 1) return state;

    const current = sorted[index];
    const next = sorted[index + 1];
    return {
      elements: state.elements.map((el) => {
        if (el.id === id) return { ...el, zIndex: next.zIndex };
        if (el.id === next.id) return { ...el, zIndex: current.zIndex };
        return el;
      }),
    };
  }),

  moveDown: (id) => set((state) => {
    const sorted = [...state.elements].sort((a, b) => a.zIndex - b.zIndex);
    const index = sorted.findIndex((el) => el.id === id);
    if (index <= 0) return state;

    const current = sorted[index];
    const prev = sorted[index - 1];
    return {
      elements: state.elements.map((el) => {
        if (el.id === id) return { ...el, zIndex: prev.zIndex };
        if (el.id === prev.id) return { ...el, zIndex: current.zIndex };
        return el;
      }),
    };
  }),

  setTemplates: (templates) => set({ templates }),
  addTemplate: (template) => set((state) => ({
    templates: [...state.templates, template],
  })),
  setVersionSnapshots: (snapshots) => set({ versionSnapshots: snapshots }),
  setComments: (comments) => set({ comments }),

  addComment: (comment) => set((state) => {
    function existsIn(list: Comment[]): boolean {
      for (const c of list) {
        if (c.id === comment.id) return true;
        if (existsIn(c.replies)) return true;
      }
      return false;
    }
    if (existsIn(state.comments)) return state;

    if (comment.parentId) {
      return {
        comments: state.comments.map((c) => {
          if (c.id === comment.parentId) {
            return { ...c, replies: [...c.replies, comment] };
          }
          return c;
        }),
      };
    }
    return { comments: [...state.comments, comment] };
  }),

  addReplyToComment: (commentId, reply) => set((state) => {
    function addReply(list: Comment[]): Comment[] {
      return list.map((c) => {
        if (c.id === commentId) {
          if (c.replies.some(r => r.id === reply.id)) return c;
          return { ...c, replies: [...c.replies, reply] };
        }
        return { ...c, replies: addReply(c.replies) };
      });
    }
    return { comments: addReply(state.comments) };
  }),

  resolveComment: (commentId) => set((state) => ({
    comments: state.comments.map((c) =>
      c.id === commentId ? { ...c, resolved: true } : c
    ),
  })),

  applySnapshot: (elements, comments, users) => set({
    elements,
    comments,
    users,
  }),

  setShareLinks: (links) => set({ shareLinks: links }),
  setShowTemplatePanel: (show) => set({ showTemplatePanel: show }),
  setShowVersionPanel: (show) => set({ showVersionPanel: show }),
  setShowCommentPanel: (show) => set({ showCommentPanel: show }),
  setShowSharePanel: (show) => set({ showSharePanel: show }),
  setAlignmentGuides: (guides) => set({ alignmentGuides: guides }),

  toggleElementLock: (elementId, userId) => set((state) => ({
    elements: state.elements.map((el) =>
      el.id === elementId
        ? { ...el, lockedBy: el.lockedBy === userId ? null : userId }
        : el
    ),
  })),

  setSelectedElementIds: (ids) => set((state) => ({
    selection: { ...state.selection, selectedElementIds: ids },
  })),

  alignElements: (elementIds, direction) => set((state) => {
    const selected = state.elements.filter((el) => elementIds.includes(el.id));
    if (selected.length < 2) return state;

    const updates: Map<string, Partial<CanvasElement>> = new Map();

    switch (direction) {
      case 'left': {
        const minX = Math.min(...selected.map((el) => el.x));
        selected.forEach((el) => updates.set(el.id, { x: minX }));
        break;
      }
      case 'centerH': {
        const avgCenterX = selected.reduce((sum, el) => sum + el.x + el.width / 2, 0) / selected.length;
        selected.forEach((el) => updates.set(el.id, { x: avgCenterX - el.width / 2 }));
        break;
      }
      case 'right': {
        const maxRight = Math.max(...selected.map((el) => el.x + el.width));
        selected.forEach((el) => updates.set(el.id, { x: maxRight - el.width }));
        break;
      }
      case 'top': {
        const minY = Math.min(...selected.map((el) => el.y));
        selected.forEach((el) => updates.set(el.id, { y: minY }));
        break;
      }
      case 'centerV': {
        const avgCenterY = selected.reduce((sum, el) => sum + el.y + el.height / 2, 0) / selected.length;
        selected.forEach((el) => updates.set(el.id, { y: avgCenterY - el.height / 2 }));
        break;
      }
      case 'bottom': {
        const maxBottom = Math.max(...selected.map((el) => el.y + el.height));
        selected.forEach((el) => updates.set(el.id, { y: maxBottom - el.height }));
        break;
      }
    }

    return {
      elements: state.elements.map((el) =>
        updates.has(el.id) ? { ...el, ...updates.get(el.id) } : el
      ),
    };
  }),

  distributeElements: (elementIds, direction) => set((state) => {
    const selected = state.elements.filter((el) => elementIds.includes(el.id));
    if (selected.length < 3) return state;

    const updates: Map<string, Partial<CanvasElement>> = new Map();

    if (direction === 'horizontal') {
      const sorted = [...selected].sort((a, b) => a.x - b.x);
      const leftmost = sorted[0].x;
      const rightmost = sorted[sorted.length - 1].x + sorted[sorted.length - 1].width;
      const totalWidth = sorted.reduce((sum, el) => sum + el.width, 0);
      const gap = (rightmost - leftmost - totalWidth) / (sorted.length - 1);
      let currentX = leftmost;
      sorted.forEach((el) => {
        updates.set(el.id, { x: currentX });
        currentX += el.width + gap;
      });
    } else {
      const sorted = [...selected].sort((a, b) => a.y - b.y);
      const topmost = sorted[0].y;
      const bottommost = sorted[sorted.length - 1].y + sorted[sorted.length - 1].height;
      const totalHeight = sorted.reduce((sum, el) => sum + el.height, 0);
      const gap = (bottommost - topmost - totalHeight) / (sorted.length - 1);
      let currentY = topmost;
      sorted.forEach((el) => {
        updates.set(el.id, { y: currentY });
        currentY += el.height + gap;
      });
    }

    return {
      elements: state.elements.map((el) =>
        updates.has(el.id) ? { ...el, ...updates.get(el.id) } : el
      ),
    };
  }),
}));
