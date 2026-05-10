import { createZip } from '../utils/zipper';

// Listen for messages from Content Script
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === 'EXPORT_SINGLE') {
    handleSingleExport(message.data);
  } else if (message.type === 'EXPORT_BATCH') {
    handleBatchExport(message.data);
  }
});

async function setupOffscreenDocument() {
  const offscreenUrl = chrome.runtime.getURL('offscreen.html');
  const existingContexts = await chrome.runtime.getContexts({
    contextTypes: ['OFFSCREEN_DOCUMENT'],
    documentUrls: [offscreenUrl]
  });

  if (existingContexts.length > 0) {
    return;
  }

  await chrome.offscreen.createDocument({
    url: offscreenUrl,
    reasons: ['DOM_PARSER'],
    justification: 'Parse WeChat HTML to Markdown'
  });
}

async function handleSingleExport(article) {
  console.log('[VXFetcher] Exporting article:', article.title);
  
  try {
    // 1. Setup Offscreen
    await setupOffscreenDocument();

    // 2. Create a tab (inactive/silent)
    const tab = await chrome.tabs.create({ url: article.link, active: false });
    
    // 3. Wait for loading and extract
    const extraction = await waitForTabAndExtract(tab.id);
    
    // 4. Close tab
    await chrome.tabs.remove(tab.id);
    
    // 5. Download Images and create mapping
    const { images, imageMapping } = await downloadImages(extraction.html);
    
    // 6. Parse HTML to Markdown (via Offscreen)
    const response = await chrome.runtime.sendMessage({
      type: 'PARSE_HTML',
      data: {
        html: extraction.html,
        title: extraction.title || article.title,
        author: extraction.author,
        date: extraction.date,
        url: extraction.url,
        imageMapping
      }
    });

    if (!response || !response.success) {
      throw new Error('Parsing failed: ' + (response?.error || 'Unknown error'));
    }

    // 7. Create Zip
    const zipBlob = await createZip(response.markdown, images, article.title);
    
    // 8. Trigger Download
    const reader = new FileReader();
    const dataUrl = await new Promise((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(reader.result);
      reader.readAsDataURL(zipBlob);
    });

    await chrome.downloads.download({
      url: dataUrl,
      filename: `${article.title.replace(/[\\/:*?"<>|]/g, '_')}.zip`,
      saveAs: true
    });

    // 9. Notify Success
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      if (tabs[0]) {
        chrome.tabs.sendMessage(tabs[0].id, { 
          type: 'EXPORT_PROGRESS', 
          status: 'success', 
          title: article.title 
        });
      }
    });

  } catch (error) {
    console.error('[VXFetcher] Export failed:', error);
    // Notify Failure
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      if (tabs[0]) {
        chrome.tabs.sendMessage(tabs[0].id, { 
          type: 'EXPORT_PROGRESS', 
          status: 'error', 
          title: article.title,
          error: error.message
        });
      }
    });
  }
}

async function downloadImages(html) {
  // Find both data-src and src
  const imgUrls = [...html.matchAll(/(?:data-src|src)="([^"]+)"/g)].map(m => m[1]);
  const images = [];
  const imageMapping = {};
  const uniqueUrls = [...new Set(imgUrls)].filter(url => url.startsWith('http'));

  for (let i = 0; i < uniqueUrls.length; i++) {
    let url = uniqueUrls[i];
    // Force HTTPS to avoid Mixed Content issues
    if (url.startsWith('http://')) {
      url = url.replace('http://', 'https://');
    }

    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 10000); // 10s timeout per image

      const resp = await fetch(url, { 
        referrer: "", 
        mode: 'no-cors', // Try to get at least something if CORS fails
        signal: controller.signal 
      });
      
      clearTimeout(timeoutId);
      const blob = await resp.blob();
      const ext = blob.type.split('/')[1] || 'png';
      const name = `pic_${i}.${ext}`;
      images.push({ name: `${name}`, blob }); // Simplified path for zip
      imageMapping[uniqueUrls[i]] = `images/${name}`;
    } catch (e) {
      console.warn('[VXFetcher] Failed to download image:', url, e);
    }
  }

  return { images, imageMapping };
}

async function handleBatchExport(articles) {
  console.log('[VXFetcher] Exporting batch of', articles.length);
  for (const article of articles) {
    try {
      await handleSingleExport(article);
    } catch (e) {
      console.error('[VXFetcher] Batch export failed for article:', article.title, e);
    }
    // Random delay between 1.5s and 3.5s (1500ms - 3500ms)
    const delay = Math.floor(Math.random() * 2000) + 1500;
    console.log(`[VXFetcher] Waiting ${delay}ms before next export...`);
    await new Promise(r => setTimeout(r, delay));
  }
}

function waitForTabAndExtract(tabId) {
  return new Promise((resolve, reject) => {
    const listener = (updatedTabId, info) => {
      if (updatedTabId === tabId && info.status === 'complete') {
        chrome.tabs.onUpdated.removeListener(listener);
        
        // Inject extraction script
        chrome.scripting.executeScript({
          target: { tabId: tabId },
          func: () => {
            const content = document.getElementById('js_content');
            const title = document.getElementById('activity-name')?.innerText.trim();
            const author = document.getElementById('js_name')?.innerText.trim();
            const date = document.getElementById('publish_time')?.innerText.trim();
            
            return {
              html: content ? content.innerHTML : '',
              title,
              author,
              date,
              url: window.location.href
            };
          }
        }, (results) => {
          if (chrome.runtime.lastError) {
            reject(chrome.runtime.lastError);
          } else {
            resolve(results[0].result);
          }
        });
      }
    };
    
    chrome.tabs.onUpdated.addListener(listener);
    
    // Timeout safety
    setTimeout(() => {
      chrome.tabs.onUpdated.removeListener(listener);
      reject(new Error('Tab load timeout'));
    }, 45000); // 45s for slow WeChat pages
  });
}
