const ALLOWED_ELEMENTS = [
  'h1',
  'h2',
  'h3',
  'h4',
  'h5',
  'h6',
  'p',
  'br',
  'hr',
  'ul',
  'ol',
  'li',
  'blockquote',
  'pre',
  'code',
  'strong',
  'b',
  'em',
  'i',
  'del',
  's',
  'a',
  'img',
  'table',
  'thead',
  'tbody',
  'tr',
  'th',
  'td',
  'details',
  'summary',
  'input',
];

const ALLOWED_ATTRIBUTES = [
  'href',
  'title',
  'src',
  'alt',
  'class',
  'open',
  'type',
  'checked',
  'disabled',
];

let domPurifyPromise: Promise<(typeof import('dompurify'))['default']> | undefined;

function loadDOMPurify(): Promise<(typeof import('dompurify'))['default']> {
  domPurifyPromise ??= import('dompurify').then((mod) => mod.default ?? mod);
  return domPurifyPromise;
}

export async function safeSetHTML(el: Element, html: string): Promise<void> {
  if ('setHTML' in Element.prototype) {
    const fn: unknown = Reflect.get(el, 'setHTML');
    if (typeof fn === 'function') {
      Reflect.apply(fn, el, [
        html,
        {
          sanitizer: {
            elements: ALLOWED_ELEMENTS,
            attributes: ALLOWED_ATTRIBUTES,
          },
        },
      ]);
      return;
    }
  }

  const DOMPurify = await loadDOMPurify();
  el.innerHTML = DOMPurify.sanitize(html, {
    ALLOWED_TAGS: [...ALLOWED_ELEMENTS, '#text'],
    ALLOWED_ATTR: ALLOWED_ATTRIBUTES,
    ALLOW_ARIA_ATTR: false,
    ALLOW_DATA_ATTR: false,
    KEEP_CONTENT: false,
  });
}
