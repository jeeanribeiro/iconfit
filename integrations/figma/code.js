/* global figma, __html__ */
figma.showUI(__html__, { width: 344, height: 356, themeColors: true });
let originals = [];
figma.ui.onmessage = async (message) => {
  try {
    if (message.type === 'read') {
      originals = [...figma.currentPage.selection];
      if (!originals.length) throw Error('Select one or more icon layers in Figma.');
      const sources = [];
      for (const node of originals) {
        sources.push(await node.exportAsync({ format: 'SVG_STRING', svgOutlineText: true }));
      }
      figma.ui.postMessage({ sources });
    }
    if (
      message.type === 'insert' &&
      originals.length &&
      message.results.length === originals.length
    ) {
      const created = [];
      const right =
        Math.max(...originals.map((n) => n.absoluteBoundingBox.x + n.absoluteBoundingBox.width)) +
        32;
      const top = Math.min(...originals.map((n) => n.absoluteBoundingBox.y));
      for (const [i, svg] of message.results.entries()) {
        const copy = figma.createNodeFromSvg(svg);
        copy.name = originals[i].name + ' · Iconfit';
        copy.x = right + (i % 8) * (copy.width + 16);
        copy.y = top + Math.floor(i / 8) * (copy.height + 16);
        created.push(copy);
      }
      figma.currentPage.selection = created;
      figma.viewport.scrollAndZoomIntoView(created);
      figma.closePlugin('Created ' + created.length + ' fitted icons.');
    }
  } catch (e) {
    figma.ui.postMessage({ error: e.message });
  }
};
