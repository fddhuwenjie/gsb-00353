import type { CanvasElement, Template } from '@/types';

const mindmapElements: CanvasElement[] = [
  { id: 'mindmap-center', type: 'sticky', x: 350, y: 250, width: 160, height: 80, rotation: 0, zIndex: 2, stickyColor: '#FEF3C7', text: '中心主题', fontSize: 16 },
  { id: 'mindmap-arrow-1', type: 'arrow', x: 510, y: 270, width: 140, height: -105, rotation: 0, zIndex: 1, strokeColor: '#6B7280', strokeWidth: 2 },
  { id: 'mindmap-branch-1', type: 'sticky', x: 650, y: 130, width: 140, height: 70, rotation: 0, zIndex: 2, stickyColor: '#DBEAFE', text: '分支1', fontSize: 14 },
  { id: 'mindmap-arrow-2', type: 'arrow', x: 510, y: 310, width: 140, height: 125, rotation: 0, zIndex: 1, strokeColor: '#6B7280', strokeWidth: 2 },
  { id: 'mindmap-branch-2', type: 'sticky', x: 650, y: 400, width: 140, height: 70, rotation: 0, zIndex: 2, stickyColor: '#DBEAFE', text: '分支2', fontSize: 14 },
  { id: 'mindmap-arrow-3', type: 'arrow', x: 350, y: 310, width: -140, height: 125, rotation: 0, zIndex: 1, strokeColor: '#6B7280', strokeWidth: 2 },
  { id: 'mindmap-branch-3', type: 'sticky', x: 70, y: 400, width: 140, height: 70, rotation: 0, zIndex: 2, stickyColor: '#DBEAFE', text: '分支3', fontSize: 14 },
  { id: 'mindmap-arrow-4', type: 'arrow', x: 350, y: 270, width: -140, height: -105, rotation: 0, zIndex: 1, strokeColor: '#6B7280', strokeWidth: 2 },
  { id: 'mindmap-branch-4', type: 'sticky', x: 70, y: 130, width: 140, height: 70, rotation: 0, zIndex: 2, stickyColor: '#DBEAFE', text: '分支4', fontSize: 14 },
];

const flowchartElements: CanvasElement[] = [
  { id: 'flow-rect-1', type: 'rectangle', x: 80, y: 200, width: 150, height: 60, rotation: 0, zIndex: 1, strokeColor: '#1F2937', fillColor: '#D1FAE5', strokeWidth: 2 },
  { id: 'flow-text-1', type: 'text', x: 120, y: 220, width: 80, height: 24, rotation: 0, zIndex: 2, text: '开始', fontSize: 18, strokeColor: '#1F2937' },
  { id: 'flow-arrow-1', type: 'arrow', x: 230, y: 230, width: 100, height: 0, rotation: 0, zIndex: 1, strokeColor: '#374151', strokeWidth: 2 },
  { id: 'flow-rect-2', type: 'rectangle', x: 330, y: 200, width: 150, height: 60, rotation: 0, zIndex: 1, strokeColor: '#1F2937', fillColor: '#FEF3C7', strokeWidth: 2 },
  { id: 'flow-text-2', type: 'text', x: 370, y: 220, width: 80, height: 24, rotation: 0, zIndex: 2, text: '处理', fontSize: 18, strokeColor: '#1F2937' },
  { id: 'flow-arrow-2', type: 'arrow', x: 480, y: 230, width: 100, height: 0, rotation: 0, zIndex: 1, strokeColor: '#374151', strokeWidth: 2 },
  { id: 'flow-rect-3', type: 'rectangle', x: 580, y: 200, width: 150, height: 60, rotation: 0, zIndex: 1, strokeColor: '#1F2937', fillColor: '#FEE2E2', strokeWidth: 2 },
  { id: 'flow-text-3', type: 'text', x: 620, y: 220, width: 80, height: 24, rotation: 0, zIndex: 2, text: '结束', fontSize: 18, strokeColor: '#1F2937' },
];

const meetingElements: CanvasElement[] = [
  { id: 'meet-section-1', type: 'rectangle', x: 40, y: 40, width: 400, height: 280, rotation: 0, zIndex: 0, strokeColor: '#6B7280', fillColor: '#F9FAFB', strokeWidth: 1 },
  { id: 'meet-sticky-1', type: 'sticky', x: 60, y: 60, width: 160, height: 50, rotation: 0, zIndex: 1, stickyColor: '#DBEAFE', text: '议题', fontSize: 16 },
  { id: 'meet-section-2', type: 'rectangle', x: 480, y: 40, width: 400, height: 280, rotation: 0, zIndex: 0, strokeColor: '#6B7280', fillColor: '#F9FAFB', strokeWidth: 1 },
  { id: 'meet-sticky-2', type: 'sticky', x: 500, y: 60, width: 160, height: 50, rotation: 0, zIndex: 1, stickyColor: '#FEF3C7', text: '讨论', fontSize: 16 },
  { id: 'meet-section-3', type: 'rectangle', x: 40, y: 360, width: 400, height: 280, rotation: 0, zIndex: 0, strokeColor: '#6B7280', fillColor: '#F9FAFB', strokeWidth: 1 },
  { id: 'meet-sticky-3', type: 'sticky', x: 60, y: 380, width: 160, height: 50, rotation: 0, zIndex: 1, stickyColor: '#D1FAE5', text: '决议', fontSize: 16 },
  { id: 'meet-section-4', type: 'rectangle', x: 480, y: 360, width: 400, height: 280, rotation: 0, zIndex: 0, strokeColor: '#6B7280', fillColor: '#F9FAFB', strokeWidth: 1 },
  { id: 'meet-sticky-4', type: 'sticky', x: 500, y: 380, width: 160, height: 50, rotation: 0, zIndex: 1, stickyColor: '#FCE7F3', text: '行动', fontSize: 16 },
];

const swotElements: CanvasElement[] = [
  { id: 'swot-s', type: 'rectangle', x: 40, y: 40, width: 420, height: 280, rotation: 0, zIndex: 0, strokeColor: '#1F2937', fillColor: '#D1FAE5', strokeWidth: 2 },
  { id: 'swot-s-title', type: 'text', x: 180, y: 140, width: 120, height: 30, rotation: 0, zIndex: 1, text: '优势 S', fontSize: 24, strokeColor: '#065F46' },
  { id: 'swot-w', type: 'rectangle', x: 500, y: 40, width: 420, height: 280, rotation: 0, zIndex: 0, strokeColor: '#1F2937', fillColor: '#FEE2E2', strokeWidth: 2 },
  { id: 'swot-w-title', type: 'text', x: 640, y: 140, width: 120, height: 30, rotation: 0, zIndex: 1, text: '劣势 W', fontSize: 24, strokeColor: '#991B1B' },
  { id: 'swot-o', type: 'rectangle', x: 40, y: 360, width: 420, height: 280, rotation: 0, zIndex: 0, strokeColor: '#1F2937', fillColor: '#DBEAFE', strokeWidth: 2 },
  { id: 'swot-o-title', type: 'text', x: 180, y: 460, width: 120, height: 30, rotation: 0, zIndex: 1, text: '机会 O', fontSize: 24, strokeColor: '#1E40AF' },
  { id: 'swot-t', type: 'rectangle', x: 500, y: 360, width: 420, height: 280, rotation: 0, zIndex: 0, strokeColor: '#1F2937', fillColor: '#FEF3C7', strokeWidth: 2 },
  { id: 'swot-t-title', type: 'text', x: 640, y: 460, width: 120, height: 30, rotation: 0, zIndex: 1, text: '威胁 T', fontSize: 24, strokeColor: '#92400E' },
];

const weeklyElements: CanvasElement[] = [
  { id: 'weekly-header-1', type: 'rectangle', x: 40, y: 40, width: 180, height: 50, rotation: 0, zIndex: 1, strokeColor: '#1F2937', fillColor: '#DBEAFE', strokeWidth: 2 },
  { id: 'weekly-text-1', type: 'text', x: 100, y: 53, width: 60, height: 24, rotation: 0, zIndex: 2, text: '周一', fontSize: 18, strokeColor: '#1E40AF' },
  { id: 'weekly-col-1', type: 'rectangle', x: 40, y: 90, width: 180, height: 500, rotation: 0, zIndex: 0, strokeColor: '#E5E7EB', fillColor: '#F9FAFB', strokeWidth: 1 },
  { id: 'weekly-header-2', type: 'rectangle', x: 240, y: 40, width: 180, height: 50, rotation: 0, zIndex: 1, strokeColor: '#1F2937', fillColor: '#D1FAE5', strokeWidth: 2 },
  { id: 'weekly-text-2', type: 'text', x: 300, y: 53, width: 60, height: 24, rotation: 0, zIndex: 2, text: '周二', fontSize: 18, strokeColor: '#065F46' },
  { id: 'weekly-col-2', type: 'rectangle', x: 240, y: 90, width: 180, height: 500, rotation: 0, zIndex: 0, strokeColor: '#E5E7EB', fillColor: '#F9FAFB', strokeWidth: 1 },
  { id: 'weekly-header-3', type: 'rectangle', x: 440, y: 40, width: 180, height: 50, rotation: 0, zIndex: 1, strokeColor: '#1F2937', fillColor: '#FEF3C7', strokeWidth: 2 },
  { id: 'weekly-text-3', type: 'text', x: 500, y: 53, width: 60, height: 24, rotation: 0, zIndex: 2, text: '周三', fontSize: 18, strokeColor: '#92400E' },
  { id: 'weekly-col-3', type: 'rectangle', x: 440, y: 90, width: 180, height: 500, rotation: 0, zIndex: 0, strokeColor: '#E5E7EB', fillColor: '#F9FAFB', strokeWidth: 1 },
  { id: 'weekly-header-4', type: 'rectangle', x: 640, y: 40, width: 180, height: 50, rotation: 0, zIndex: 1, strokeColor: '#1F2937', fillColor: '#FCE7F3', strokeWidth: 2 },
  { id: 'weekly-text-4', type: 'text', x: 700, y: 53, width: 60, height: 24, rotation: 0, zIndex: 2, text: '周四', fontSize: 18, strokeColor: '#9D174D' },
  { id: 'weekly-col-4', type: 'rectangle', x: 640, y: 90, width: 180, height: 500, rotation: 0, zIndex: 0, strokeColor: '#E5E7EB', fillColor: '#F9FAFB', strokeWidth: 1 },
  { id: 'weekly-header-5', type: 'rectangle', x: 840, y: 40, width: 180, height: 50, rotation: 0, zIndex: 1, strokeColor: '#1F2937', fillColor: '#E0E7FF', strokeWidth: 2 },
  { id: 'weekly-text-5', type: 'text', x: 900, y: 53, width: 60, height: 24, rotation: 0, zIndex: 2, text: '周五', fontSize: 18, strokeColor: '#3730A3' },
  { id: 'weekly-col-5', type: 'rectangle', x: 840, y: 90, width: 180, height: 500, rotation: 0, zIndex: 0, strokeColor: '#E5E7EB', fillColor: '#F9FAFB', strokeWidth: 1 },
];

const presetTemplates: Template[] = [
  {
    id: 'preset-mindmap',
    name: '思维导图骨架',
    description: '中心主题向四个方向延伸的思维导图',
    category: 'preset',
    thumbnail: '',
    elements: mindmapElements,
    createdAt: Date.now(),
  },
  {
    id: 'preset-flowchart',
    name: '流程图',
    description: '开始→处理→结束三步流程图',
    category: 'preset',
    thumbnail: '',
    elements: flowchartElements,
    createdAt: Date.now(),
  },
  {
    id: 'preset-meeting',
    name: '会议白板',
    description: '议题、讨论、决议、行动四区域会议模板',
    category: 'preset',
    thumbnail: '',
    elements: meetingElements,
    createdAt: Date.now(),
  },
  {
    id: 'preset-swot',
    name: 'SWOT分析',
    description: '优势、劣势、机会、威胁四象限分析',
    category: 'preset',
    thumbnail: '',
    elements: swotElements,
    createdAt: Date.now(),
  },
  {
    id: 'preset-weekly',
    name: '周计划看板',
    description: '周一至周五五列看板布局',
    category: 'preset',
    thumbnail: '',
    elements: weeklyElements,
    createdAt: Date.now(),
  },
];

export function getPresetTemplates(): Template[] {
  return presetTemplates;
}

export function createBoardFromTemplate(template: Template): { name: string; elements: CanvasElement[] } {
  const idMap = new Map<string, string>();
  template.elements.forEach((el) => {
    idMap.set(el.id, crypto.randomUUID());
  });

  const elements = template.elements.map((el) => ({
    ...el,
    id: idMap.get(el.id)!,
  }));

  return {
    name: template.name,
    elements,
  };
}
