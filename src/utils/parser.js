import TurndownService from 'turndown';
import { gfm } from 'turndown-plugin-gfm';

const turndownService = new TurndownService({
  headingStyle: 'atx',
  hr: '---',
  bulletListMarker: '-',
  codeBlockStyle: 'fenced'
});

turndownService.use(gfm);

// Custom rules for WeChat
turndownService.addRule('wechat-images', {
  filter: 'img',
  replacement: function(content, node) {
    const src = node.getAttribute('data-src') || node.getAttribute('src');
    if (!src) return '';
    
    // We will use a local path in the zip: images/hash.png
    // The background script will provide the mapping
    const localPath = node.getAttribute('data-local-path') || src;
    return `![${node.getAttribute('alt') || ''}](${localPath})`;
  }
});

// Custom rule for WeChat code blocks
turndownService.addRule('wechat-code', {
  filter: function(node) {
    return (
      node.nodeName === 'PRE' || 
      node.classList.contains('code-snippet__js') ||
      node.getAttribute('data-is-code-snippet') === '1'
    );
  },
  replacement: function(content, node) {
    // Clean up content: sometimes WeChat adds line numbers or extra spans
    const code = node.innerText || node.textContent || '';
    return '\n```\n' + code.trim() + '\n```\n';
  }
});

// Remove noise
turndownService.addRule('remove-noise', {
  filter: ['style', 'script', 'noscript', 'iframe', 'button'],
  replacement: () => ''
});

export function htmlToMarkdown(data) {
  const { html, title, author, date, url, imageMapping = {} } = data;

  // 1. Pre-process HTML: replace data-src with local paths for Turndown
  const tempDiv = document.createElement('div');
  tempDiv.innerHTML = html;
  
  const imgs = tempDiv.querySelectorAll('img');
  imgs.forEach((img, index) => {
    const src = img.getAttribute('data-src') || img.getAttribute('src');
    if (src && imageMapping[src]) {
      img.setAttribute('data-local-path', imageMapping[src]);
    }
  });

  // 2. Convert to Markdown
  const markdown = turndownService.turndown(tempDiv.innerHTML);

  // 3. Add YAML Frontmatter
  const frontmatter = [
    '---',
    `title: ${title}`,
    `author: ${author || '未知'}`,
    `date: ${date || ''}`,
    `url: ${url}`,
    '---',
    '',
    ''
  ].join('\n');

  return frontmatter + markdown;
}
