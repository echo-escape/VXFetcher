import { htmlToMarkdown } from '../utils/parser';

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === 'PARSE_HTML') {
    try {
      const markdown = htmlToMarkdown(message.data);
      sendResponse({ success: true, markdown });
    } catch (error) {
      sendResponse({ success: false, error: error.message });
    }
    return true; // Keep channel open for async
  }
});
