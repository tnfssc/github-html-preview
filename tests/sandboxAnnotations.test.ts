// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  ANCHOR_FOCUS_MESSAGE,
  ANCHOR_FOCUSED_MESSAGE,
  ANCHORS_MESSAGE,
  ANCHORS_REQUEST_MESSAGE,
  type AnchoredComment,
} from '../utils/annotations';

const comment: AnchoredComment = {
  id: 'issuecomment-5078326898',
  path: 'docs/index.html',
  anchor: { kind: 'element', css: ['p'] },
  excerpt: 'Pinned from POC test.',
  author: 'poc-tester',
  url: 'https://github.com/fixture/ghp-annotation-poc/pull/1#issuecomment-5078326898',
};

describe('sandbox annotations render gating', () => {
  const posted: unknown[] = [];

  beforeEach(() => {
    vi.resetModules();
    posted.length = 0;
    document.body.innerHTML = '<p>Waiting for preview content…</p>';
    Element.prototype.scrollIntoView = vi.fn();
    vi.spyOn(window.parent, 'postMessage').mockImplementation((message) => {
      posted.push(message);
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('defers focus and pins until preview HTML has rendered', async () => {
    const { installAnnotations, notifyAnnotationsRendered } = await import(
      '../entrypoints/sandbox/annotations'
    );
    const channel = 'test-channel';
    installAnnotations(channel);

    window.dispatchEvent(
      new MessageEvent('message', {
        source: window.parent,
        data: { channel, kind: ANCHORS_MESSAGE, anchors: [comment] },
      }),
    );
    window.dispatchEvent(
      new MessageEvent('message', {
        source: window.parent,
        data: { channel, kind: ANCHOR_FOCUS_MESSAGE, id: comment.id },
      }),
    );

    const placeholder = document.querySelector('p') as HTMLElement;
    expect(placeholder.style.outline).toBe('');
    expect(document.querySelector('[data-gh-html-preview-annotations]')).toBeNull();
    expect(posted).toEqual([]);

    document.body.innerHTML = '<p>This paragraph explains the first concept</p>';
    notifyAnnotationsRendered();

    const realParagraph = document.querySelector('p') as HTMLElement;
    expect(realParagraph.style.outline).toContain('3px solid');
    expect(document.querySelector('button[title*="Pinned from POC test"]')).not.toBeNull();
    expect(posted).toContainEqual({
      kind: ANCHOR_FOCUSED_MESSAGE,
      id: comment.id,
      channel,
    });
    expect(posted).toContainEqual({
      kind: ANCHORS_REQUEST_MESSAGE,
      channel,
    });
  });
});
