(() => {
  const $ = id => document.getElementById(id);
  const form = document.querySelector('form'), input = $('question'), status = $('status');
  const storageKey = 'hi-site-chat-v1';
  let turns = [], page = 'https://humanityinfrastructure.com/', pending = false;
  try {
    const saved = JSON.parse(sessionStorage.getItem(storageKey));
    if (Array.isArray(saved)) turns = saved.filter(t => t && ['user','assistant'].includes(t.role) && typeof t.content === 'string').slice(-24);
  } catch {}

  function save() {
    try { sessionStorage.setItem(storageKey,JSON.stringify(turns.slice(-24))); } catch {}
  }
  function sourceLink(source, label) {
    if (!source || typeof source.url !== 'string' || !source.url.startsWith('https://')) return document.createTextNode('');
    const link = document.createElement('a');
    link.textContent = label || source.title; link.href = source.url; link.target = '_blank'; link.rel = 'noopener';
    return link;
  }
  function feedbackUrl(source,draft) {
    const params = new URLSearchParams({page:source});
    if (draft) params.set('draft',draft);
    return '/feedback#' + params;
  }
  function show(turn) {
    const item = document.createElement('article'), name = document.createElement('strong'), copy = document.createElement('p');
    const isUser = turn.role === 'user', sources = Array.isArray(turn.sources) ? turn.sources : [];
    item.className = 'turn ' + turn.role;
    name.textContent = isUser ? 'You' : 'Site guide';
    const cited = new Set();
    if (isUser) copy.textContent = turn.content;
    else for (const part of turn.content.split(/(\[\d+\])/g)) {
      if (!/^\[\d+\]$/.test(part)) { copy.append(part); continue; }
      const n = Number(part.slice(1,-1)) - 1;
      if (sources[n]) { cited.add(n); copy.append(sourceLink(sources[n],part)); }
    }
    item.append(name,copy);
    if (!isUser && turn.action === 'open_feedback') {
      const link = document.createElement('a');
      link.href = feedbackUrl(turn.page || page,turn.draft);
      link.textContent = 'Review and send feedback';
      link.target = '_blank'; link.rel = 'noopener';
      item.append(link);
    }
    if (sources.length) {
      const links = document.createElement('div');
      links.className = 'sources'; links.setAttribute('aria-label','Related website pages');
      for (const n of cited.size ? cited : [0,1]) if (sources[n]) links.append(sourceLink(sources[n]));
      item.append(links);
    }
    $('turns').append(item);
    $('welcome').hidden = true; $('clear').hidden = false;
  }
  function scrollToEnd() { $('feed').scrollTop = $('feed').scrollHeight; }
  turns.forEach(show); scrollToEnd();

  function close() { parent.postMessage('hi-chat-close',location.origin); }
  $('close').addEventListener('click',close);
  document.addEventListener('keydown',e => { if (e.key === 'Escape') close(); });
  window.addEventListener('message',e => {
    if (e.source !== parent || e.origin !== location.origin || e.data?.type !== 'hi-chat-open') return;
    page = e.data.page;
    $('feedback').href = feedbackUrl(page);
    if (['light','dark'].includes(e.data.theme)) document.documentElement.dataset.theme = e.data.theme;
    (matchMedia('(pointer:coarse)').matches ? $('close') : input).focus();
  });
  parent.postMessage('hi-chat-ready',location.origin);
  $('clear').addEventListener('click',() => {
    if (pending) return;
    turns = []; save(); $('turns').replaceChildren(); status.textContent = ''; input.value = '';
    $('clear').hidden = true; $('welcome').hidden = false; input.focus();
  });
  async function ask(question) {
    if (pending || !question) return;
    pending = true; $('send').disabled = true; $('clear').disabled = true;
    const history = turns.slice(-6).map(t => ({role:t.role,content:t.content.slice(0,1000)}));
    const user = {role:'user',content:question};
    show(user); input.value = ''; status.textContent = 'Reading the site…'; scrollToEnd();
    try {
      const response = await fetch('/api/site-chat',{method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({question,history,page}),signal:AbortSignal.timeout(45000)});
      const data = await response.json();
      if (!response.ok || !data.answer) throw Error(data.error || 'The guide could not answer just now.');
      const reply = {role:'assistant',content:data.answer,sources:data.sources,action:data.action,draft:data.draft,page};
      turns.push(user,reply); turns = turns.slice(-24); save(); show(reply);
      status.textContent = '';
    } catch (err) {
      status.textContent = err.name === 'TimeoutError' ? 'That took too long. Send your question again.' : err.message || 'Could not connect.';
      $('turns').lastElementChild?.remove();
      if (!input.value) input.value = question;
      $('welcome').hidden = turns.length > 0;
    } finally {
      pending = false; $('send').disabled = false; $('clear').disabled = false; scrollToEnd();
    }
  }
  form.addEventListener('submit',e => { e.preventDefault(); ask(input.value.trim()); });
  input.addEventListener('keydown',e => {
    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); form.requestSubmit(); }
  });
  $('starters').addEventListener('click',e => { if (e.target.matches('button')) ask(e.target.textContent); });
})();
