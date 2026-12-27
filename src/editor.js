import { sleep } from './util.js';

// Slate adds zero-width characters and spacing around topic nodes.
const normalize = text => text.replace(/[\s\u200b\uFEFF]/g, '');

/** Replace a standard input using native selection, including on macOS. */
export async function fillTitleInput(page, selector, title) {
  await page.$eval(selector, el => { el.focus(); el.select(); });
  await page.keyboard.type(title);
  const actual = await page.$eval(selector, el => el.value);
  return actual === title
    ? { ok: true }
    : { ok: false, error: 'title_readback_mismatch', actual };
}

/** Clear Slate, enter paragraphs/topics separately, and verify the full body. */
export async function fillDescriptionInput(page, selector, description, { platform = process.platform } = {}) {
  await page.$eval(selector, el => el.focus());
  const modifier = platform === 'darwin' ? 'Meta' : 'Control';
  await page.keyboard.down(modifier);
  try {
    await page.keyboard.press('a');
  } finally {
    await page.keyboard.up(modifier);
  }
  await page.keyboard.press('Backspace');
  await sleep(200);
  const remaining = await page.$eval(selector, el => el.innerText);
  if (normalize(remaining)) {
    return { ok: false, error: 'description_clear_failed' };
  }

  const lines = description.replace(/\r\n?/g, '\n').split('\n');
  for (let i = 0; i < lines.length; i++) {
    if (i) await page.keyboard.press('Enter');
    // Topic-only lines get individual Space events to commit topic nodes.
    const topics = lines[i].trim().split(/\s+/);
    if (topics.every(topic => /^#[^#\s]+$/.test(topic))) {
      for (const topic of topics) {
        await page.keyboard.type(topic);
        await page.keyboard.press('Space');
      }
    } else {
      await page.keyboard.type(lines[i]);
    }
  }
  await page.$eval(selector, el => el.blur());
  await sleep(300);
  const actual = await page.$eval(selector, el => el.innerText);
  return normalize(actual) === normalize(description)
    ? { ok: true }
    : { ok: false, error: 'description_readback_mismatch', actual };
}
