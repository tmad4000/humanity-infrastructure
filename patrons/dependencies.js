'use strict';
const inventory = document.querySelector('#inventory-prompt');
const promptStatus = document.querySelector('#prompt-status');
for (const button of document.querySelectorAll('[data-copy-prompt]')) {
  button.addEventListener('click', async () => {
    const part = document.getElementById(button.dataset.copyPrompt);
    const text = part === inventory ? part.textContent : inventory.textContent + '\n\n' + part.textContent;
    try {
      await navigator.clipboard.writeText(text);
      promptStatus.textContent = part === inventory ? 'Inventory prompt copied.' : 'Both prompts copied.';
    } catch {
      const field = document.createElement('textarea');
      field.readOnly = true;
      field.setAttribute('aria-label', 'Prompt to copy manually');
      field.value = text;
      promptStatus.replaceChildren('Select and copy the prompt here.', field);
      field.focus();
      field.select();
    }
  });
}

const samples = [
  {root: 'Unlinked', revision: '8c764d9', paths: [
    ['@modelcontextprotocol/sdk@1.32.1', 'express@5.3.0', 'accepts@2.0.0', 'mime-types@3.0.2', 'mime-db@1.54.0'],
    ['jszip@3.10.1', 'pako@1.0.11'], ['parse5@7.3.0', 'entities@6.0.1']
  ]},
  {root: 'Express', revision: '4.21.2', paths: [
    ['accepts@1.3.8', 'mime-types@2.1.35', 'mime-db@1.52.0'], ['escape-html@1.0.3']
  ]},
  {root: 'Koa', revision: '2.15.4', paths: [
    ['accepts@1.3.8', 'mime-types@2.1.35', 'mime-db@1.52.0'], ['escape-html@1.0.3']
  ]}
];
const rootsByLibrary = new Map();
const pathsArea = document.querySelector('#dependency-paths');
for (const sample of samples) {
  const group = document.createElement('article');
  const heading = document.createElement('h4');
  heading.textContent = sample.root + ' · ' + sample.revision;
  group.append(heading);
  for (const path of sample.paths) {
    const chain = document.createElement('p');
    chain.className = 'dep-chain';
    for (const spec of path) {
      const split = spec.lastIndexOf('@');
      const name = spec.slice(0, split);
      if (!rootsByLibrary.has(name)) rootsByLibrary.set(name, new Set());
      rootsByLibrary.get(name).add(sample.root);
      const node = document.createElement('span');
      node.dataset.library = name;
      node.textContent = spec;
      chain.append(' → ', node);
    }
    group.append(chain);
  }
  pathsArea.append(group);
}
const library = document.querySelector('#score-library');
for (const name of [...rootsByLibrary.keys()].sort()) library.add(new Option(name, name));
library.value = 'mime-db';
const effort = document.querySelector('#score-effort');
const funded = document.querySelector('#score-funded');
function updatePriority() {
  const roots = rootsByLibrary.get(library.value);
  const score = 100 * roots.size / samples.length * Number(effort.value) * (1 - Number(funded.value));
  document.querySelector('#score-result').textContent = library.value + ' appears under ' + roots.size + ' of ' + samples.length
    + ' sample projects. Illustrative priority: ' + Math.round(score) + ' / 100.';
  for (const node of pathsArea.querySelectorAll('[data-library]')) node.classList.toggle('selected', node.dataset.library === library.value);
}
for (const control of [library, effort, funded]) control.addEventListener('change', updatePriority);
updatePriority();
function openLinkedSection() {
  const target = document.getElementById(location.hash.slice(1));
  if (target && target.tagName === 'DETAILS') target.open = true;
}
addEventListener('hashchange', openLinkedSection);
openLinkedSection();
