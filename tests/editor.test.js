import assert from 'node:assert/strict';
import test from 'node:test';
import { fillTitleInput, fillDescriptionInput } from '../src/editor.js';

function editor({ platform = 'darwin', cannotClear = false, corruptReadback = false, maxLength = Infinity } = {}) {
  let focused;
  let selected = false;
  let held;
  let typed = 0;
  const title = {
    value: '旧标题',
    focus() { focused = this; },
    select() { selected = true; },
  };
  const body = {
    innerText: '旧正文 #旧话题',
    focus() { focused = this; },
    blur() { if (corruptReadback) this.innerText += '错误内容'; },
  };
  const page = {
    $eval: async (selector, fn) => fn(selector === 'title' ? title : body),
    keyboard: {
      down: async key => { held = key; },
      up: async () => { held = undefined; },
      press: async key => {
        if (key === 'a' && held === (platform === 'darwin' ? 'Meta' : 'Control')) selected = true;
        if (key === 'Backspace' && selected && !cannotClear) body.innerText = '';
        if (key === 'Backspace') selected = false;
        if (key === 'Enter') body.innerText += '\n';
        if (key === 'Space') body.innerText += '\u200b ';
      },
      type: async text => {
        typed++;
        if (focused === title) {
          title.value = ((selected ? '' : title.value) + text).slice(0, maxLength);
          selected = false;
        } else {
          // A bulk multiline paste is deliberately not equivalent to Enter.
          body.innerText += text.replace(/\n/g, '\\n');
        }
      },
    },
  };
  return { page, title, body, typed: () => typed };
}

test('title replaces existing text with native selection and rejects truncation', async () => {
  const fake = editor();
  assert.equal((await fillTitleInput(fake.page, 'title', '新标题')).ok, true);
  assert.equal(fake.title.value, '新标题');
  const limited = editor({ maxLength: 2 });
  assert.equal((await fillTitleInput(limited.page, 'title', '新标题')).error, 'title_readback_mismatch');
});

test('description replaces old content, preserves paragraphs and commits topics on each OS', async () => {
  const description = '主题\r\n第一段\r\n\r\n第二段\r\n#话题一 #话题二';
  for (const platform of ['darwin', 'linux', 'win32']) {
    const fake = editor({ platform });
    assert.equal((await fillDescriptionInput(fake.page, 'body', description, { platform })).ok, true);
    assert.equal(fake.body.innerText, '主题\n第一段\n\n第二段\n#话题一\u200b #话题二\u200b ');
    assert.ok(!fake.body.innerText.includes('旧正文'));
  }
});

test('a failed clear stops before typing, and altered readback is rejected', async () => {
  const occupied = editor({ cannotClear: true });
  assert.equal((await fillDescriptionInput(occupied.page, 'body', '新正文', { platform: 'darwin' })).error,
    'description_clear_failed');
  assert.equal(occupied.typed(), 0);
  const changed = editor({ corruptReadback: true });
  assert.equal((await fillDescriptionInput(changed.page, 'body', '新正文', { platform: 'darwin' })).error,
    'description_readback_mismatch');
});

test('hash-prefixed prose is not converted into a topic-only line', async () => {
  const fake = editor();
  const description = '#备注 这里是正文\n还有 #内联话题';
  assert.equal((await fillDescriptionInput(fake.page, 'body', description, { platform: 'darwin' })).ok, true);
  assert.equal(fake.body.innerText, description);
});
