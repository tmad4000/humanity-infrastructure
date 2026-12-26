const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

test('Open quests only shows tracked open challenges and links to trusted hosts', async () => {
  const html = fs.readFileSync('index.html', 'utf8');
  const source = html.split('// Show public OpenWeb challenges')[1].split('// ---- Live WIT')[0];
  const script = source.slice(source.indexOf('(async function'));
  const item = {stage:'Open', title:'A challenge', progress:'One test', desc:'Example',
    path:'/quests/example', publicId:'example-id'};
  const quests = [item, {...item, stage:'Live'}, {...item, progress:''},
    {...item, path:'https://example.com'}, {...item, publicId:'bad?id'}];
  function element() {
    return {children:[], appendChild(child){this.children.push(child)}, append(text){this.textContent+=text}};
  }
  const list = element();
  let request;
  await vm.runInNewContext(script, {
    document: {getElementById: () => list, createElement: element},
    fetch: async (url, options) => {
      request = [url, options.credentials];
      return {ok:true, json:async () => ({quests})};
    }
  });
  assert.deepEqual(request, ['https://openweb.global/catalog.json','omit']);
  assert.equal(list.children.length, 1);
  const [,description,progress,actions] = list.children[0].children;
  assert.equal(description.textContent, item.desc);
  assert.equal(progress.textContent, item.progress);
  assert.equal(actions.children[0].href,'https://openweb.global/quests/example');
  assert.equal(actions.children[1].href,'https://questbook.globalbr.ai/#quest=example-id');
});
