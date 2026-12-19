/**
 * Small safe DOM builder — uses textContent for all dynamic values (no raw HTML interpolation).
 */

export function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, val] of Object.entries(attrs || {})) {
    if (val === undefined || val === null || val === false) continue;
    if (key === 'className') {
      node.className = val;
    } else if (key === 'dataset' && typeof val === 'object') {
      for (const [dk, dv] of Object.entries(val)) {
        if (dv !== undefined && dv !== null) node.dataset[dk] = String(dv);
      }
    } else if (key.startsWith('on') && typeof val === 'function') {
      node.addEventListener(key.slice(2).toLowerCase(), val);
    } else if (key === 'checked' || key === 'disabled' || key === 'readOnly' || key === 'required' || key === 'value') {
      node[key] = val;
    } else if (val === true) {
      node.setAttribute(key, '');
    } else {
      node.setAttribute(key, String(val));
    }
  }
  appendChildren(node, children);
  return node;
}

function appendChildren(parent, children) {
  for (const child of children.flat(Infinity)) {
    if (child === null || child === undefined || child === false) continue;
    if (child instanceof Node) {
      parent.appendChild(child);
    } else {
      parent.appendChild(document.createTextNode(String(child)));
    }
  }
}

export function prefersReducedMotion() {
  return typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/**
 * Reusable pure-CSS wax-sealed envelope graphic mirroring the Dear Future logo.
 */
export function createEnvelopeVisual({ opening = false } = {}) {
  const stage = el('div', {
    className: opening ? 'envelope-stage is-opening' : 'envelope-stage',
    'aria-hidden': 'true',
  });

  const body = el('div', { className: 'envelope-body' });
  const letter = el(
    'div',
    { className: 'envelope-letter' },
    el('div', { className: 'envelope-letter-line' }),
    el('div', { className: 'envelope-letter-line' }),
    el('div', { className: 'envelope-letter-line' }),
    el('div', { className: 'envelope-letter-line' }),
  );
  const pocket = el('div', { className: 'envelope-pocket' });
  pocket.appendChild(createEnvelopePocketSvg());

  const flap = el('div', { className: 'envelope-flap' });
  flap.appendChild(createEnvelopeFlapSvg());

  const seal = el('div', { className: 'wax-seal' });
  seal.appendChild(createLeafSvg());

  body.append(letter, pocket, flap, seal);
  stage.appendChild(body);
  return stage;
}

function createEnvelopePocketSvg() {
  const NS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', '0 0 220 150');
  svg.setAttribute('preserveAspectRatio', 'none');
  svg.setAttribute('width', '220');
  svg.setAttribute('height', '150');

  const elements = [
    // Left side olive fold triangle
    ['polygon', { points: '0,0 110,78 0,150', fill: '#F8F2E4', stroke: '#3B2A1E', 'stroke-width': '2' }],
    ['line', { x1: '0', y1: '4', x2: '104', y2: '78', stroke: '#6B7A3A', 'stroke-width': '6', 'stroke-linecap': 'round' }],
    // Right side olive fold triangle
    ['polygon', { points: '220,0 110,78 220,150', fill: '#F8F2E4', stroke: '#3B2A1E', 'stroke-width': '2' }],
    ['line', { x1: '220', y1: '4', x2: '116', y2: '78', stroke: '#6B7A3A', 'stroke-width': '6', 'stroke-linecap': 'round' }],
    // Bottom front flap triangle with mustard edges mirroring logo.jpeg
    ['polygon', { points: '0,150 110,74 220,150', fill: '#FAF4E8', stroke: '#3B2A1E', 'stroke-width': '2.2', 'stroke-linejoin': 'round' }],
    ['line', { x1: '5', y1: '146', x2: '106', y2: '77', stroke: '#D9A441', 'stroke-width': '4.5', 'stroke-linecap': 'round' }],
    ['line', { x1: '215', y1: '146', x2: '114', y2: '77', stroke: '#D9A441', 'stroke-width': '4.5', 'stroke-linecap': 'round' }],
    ['rect', { x: '0', y: '143', width: '220', height: '7', fill: '#D9A441' }],
    ['line', { x1: '0', y1: '143', x2: '220', y2: '143', stroke: '#3B2A1E', 'stroke-width': '1.2', 'stroke-opacity': '0.35' }],
  ];

  for (const [tag, attrs] of elements) {
    const node = document.createElementNS(NS, tag);
    for (const [k, v] of Object.entries(attrs)) {
      node.setAttribute(k, v);
    }
    svg.appendChild(node);
  }
  return svg;
}

function createEnvelopeFlapSvg() {
  const NS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', '0 0 220 88');
  svg.setAttribute('preserveAspectRatio', 'none');
  svg.setAttribute('width', '220');
  svg.setAttribute('height', '88');

  const flap = document.createElementNS(NS, 'polygon');
  flap.setAttribute('points', '0,0 220,0 110,84');
  flap.setAttribute('fill', '#FAF5EB');
  flap.setAttribute('stroke', '#3B2A1E');
  flap.setAttribute('stroke-width', '2.4');
  flap.setAttribute('stroke-linejoin', 'round');

  const leftTrim = document.createElementNS(NS, 'line');
  leftTrim.setAttribute('x1', '5');
  leftTrim.setAttribute('y1', '3');
  leftTrim.setAttribute('x2', '106');
  leftTrim.setAttribute('y2', '79');
  leftTrim.setAttribute('stroke', '#6B7A3A');
  leftTrim.setAttribute('stroke-width', '4.5');
  leftTrim.setAttribute('stroke-linecap', 'round');

  const rightTrim = document.createElementNS(NS, 'line');
  rightTrim.setAttribute('x1', '215');
  rightTrim.setAttribute('y1', '3');
  rightTrim.setAttribute('x2', '114');
  rightTrim.setAttribute('y2', '79');
  rightTrim.setAttribute('stroke', '#6B7A3A');
  rightTrim.setAttribute('stroke-width', '4.5');
  rightTrim.setAttribute('stroke-linecap', 'round');

  svg.append(flap, leftTrim, rightTrim);
  return svg;
}

function createLeafSvg() {
  const NS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '1.8');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');

  const path = document.createElementNS(NS, 'path');
  path.setAttribute('d', 'M5 19c4-6 8-10 14-14M9 13c-1-3 0-6 2-7M11 11c3-1 6 0 7 2M13 15c1 2 4 2 6 1');
  svg.appendChild(path);
  return svg;
}

export function createIcon(name) {
  const NS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('width', '18');
  svg.setAttribute('height', '18');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '2');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  svg.setAttribute('aria-hidden', 'true');

  const shapes = {
    sun: [
      ['circle', { cx: '12', cy: '12', r: '4' }],
      ['path', { d: 'M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41' }],
    ],
    moon: [['path', { d: 'M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z' }]],
    lock: [
      ['rect', { x: '3', y: '11', width: '18', height: '11', rx: '2' }],
      ['path', { d: 'M7 11V7a5 5 0 0 1 10 0v4' }],
    ],
    photo: [
      ['rect', { x: '3', y: '3', width: '18', height: '18', rx: '2' }],
      ['circle', { cx: '8.5', cy: '8.5', r: '1.5' }],
      ['path', { d: 'm21 15-5-5L5 21' }],
    ],
    check: [['path', { d: 'M20 6 9 17l-5-5' }]],
    bell: [
      ['path', { d: 'M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9' }],
      ['path', { d: 'M13.73 21a2 2 0 0 1-3.46 0' }],
    ],
    copy: [
      ['rect', { x: '9', y: '9', width: '13', height: '13', rx: '2' }],
      ['path', { d: 'M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1' }],
    ],
    share: [
      ['circle', { cx: '18', cy: '5', r: '3' }],
      ['circle', { cx: '6', cy: '12', r: '3' }],
      ['circle', { cx: '18', cy: '19', r: '3' }],
      ['path', { d: 'm8.59 13.51 6.83 3.98M15.41 6.51l-6.82 3.98' }],
    ],
  };

  for (const [tag, attrs] of shapes[name] || []) {
    const node = document.createElementNS(NS, tag);
    for (const [k, v] of Object.entries(attrs)) {
      node.setAttribute(k, v);
    }
    svg.appendChild(node);
  }
  return svg;
}
