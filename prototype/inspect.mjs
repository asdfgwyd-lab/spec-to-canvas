export function inspectPrototype(penpot, trace) {
  const page = penpot.currentPage;
  const target = { fileId: penpot.currentFile?.id, pageId: page?.id };
  if (target.fileId !== trace.target.fileId || target.pageId !== trace.target.pageId) {
    throw new Error('当前 Penpot 文件或页面与关联记录的目标不一致');
  }

  function descendants(shape, parentVisible, visit) {
    const visible = parentVisible && shape.hidden !== true;
    visit(shape, visible);
    for (const child of shape.children ?? []) descendants(child, visible, visit);
  }

  const byId = new Map();
  descendants(page.root ?? penpot.root, true, (shape, visible) => {
    if (shape.type === 'board') byId.set(shape.id, { shape, visible });
  });
  const boards = {};
  for (const [key, expected] of Object.entries(trace.boards)) {
    const observed = byId.get(expected.id);
    if (!observed) continue;
    const board = observed.shape;
    // Penpot's View mode flag controls whether this board is a separate screen.
    const visible = observed.visible && board.showInViewMode !== false;
    const texts = {};
    const links = [];
    descendants(board, visible, (shape, shapeVisible) => {
      if (shape.type === 'text' && Object.hasOwn(expected.texts, shape.id)) {
        texts[shape.id] = { text: shape.characters, visible: shapeVisible };
      }
      const interactions = (shape.interactions ?? []).map(edge => ({
        type: edge.action?.type ?? null,
        trigger: edge.trigger,
        destinationId: edge.action?.destination?.id ?? null,
      }));
      if (interactions.length) links.push({ id: shape.id, visible: shapeVisible, interactions });
    });
    boards[key] = { id: board.id, title: board.name, visible, texts, links };
  }
  const flowStarts = Object.fromEntries(trace.flowRefs.map(({ field, value }) => {
    const matches = page.flows.filter(flow => flow[field] === value);
    return [value, matches.length === 1 ? (matches[0].startingBoard?.id ?? null) : null];
  }));
  return { target, specRevision: trace.specRevision, boards, flowStarts };
}
