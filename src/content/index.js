// Inject the main world script
function injectScript() {
  try {
    if (typeof chrome === 'undefined' || !chrome.runtime?.id) return;
    const script = document.createElement('script');
    script.src = chrome.runtime.getURL('inject.js');
    script.onload = () => script.remove();
    (document.head || document.documentElement).appendChild(script);
  } catch (e) {
    console.error('[VXFetcher] Script injection failed:', e);
  }
}

injectScript();

// --- UI State & Constants ---
let articles = [];
let competitors = [];
let selectedBiz = null;
let selectedArticles = new Set();
let bizResults = [];
let currentToken = new URL(window.location.href).searchParams.get('token');

const SELECTORS = {
  SEARCH_INPUT: '.weui-desktop-search__input',
  SEARCH_BTN: '.weui-desktop-search__btn',
  PAGINATION_NEXT: '.weui-desktop-pagination__nav .weui-desktop-btn_default:last-child',
  // Note: These might need adjustment based on the actual WeChat MP version
};

// --- Storage Logic ---
async function loadCompetitors() {
  return new Promise((resolve) => {
    chrome.storage.local.get(['competitors'], (result) => {
      competitors = result.competitors || [];
      resolve(competitors);
    });
  });
}

async function saveCompetitor(biz) {
  if (competitors.find(c => c.fakeid === biz.fakeid)) return;
  competitors.push(biz);
  await chrome.storage.local.set({ competitors });
  renderSidebar();
}

async function removeCompetitor(fakeid) {
  competitors = competitors.filter(c => c.fakeid !== fakeid);
  await chrome.storage.local.set({ competitors });
  renderSidebar();
}

// --- RPA Engine ---
const RPA = {
  async simulateSearch(keyword, isBizSearch = false) {
    console.log('[VXFetcher] RPA: Simulating search for', keyword);
    const input = document.querySelector(SELECTORS.SEARCH_INPUT);
    const btn = document.querySelector(SELECTORS.SEARCH_BTN);

    if (!input || !btn) {
      console.warn('[VXFetcher] RPA: Native components not found, falling back to Direct API.');
      if (!currentToken) return alert('未检测到 Token，请重新刷新微信后台页面。');
      
      window.postMessage({
        type: isBizSearch ? 'VX_FETCHER_FALLBACK_SEARCH_BIZ' : 'VX_FETCHER_FALLBACK_SEARCH_ARTICLES',
        keyword,
        fakeid: selectedBiz ? selectedBiz.fakeid : '',
        token: currentToken
      }, '*');
      return;
    }

    input.value = keyword;
    input.dispatchEvent(new Event('input', { bubbles: true }));
    
    await new Promise(r => setTimeout(r, 500));
    btn.click();
  },

  async simulateNextPage() {
    console.log('[VXFetcher] RPA: Simulating next page');
    const nextBtn = document.querySelector(SELECTORS.PAGINATION_NEXT);
    if (nextBtn) {
      nextBtn.click();
    } else {
      console.warn('[VXFetcher] RPA: Next page button not found, falling back to Direct API.');
      if (!currentToken) return;
      
      // Calculate next begin index
      const nextBegin = articles.length;
      window.postMessage({
        type: 'VX_FETCHER_FALLBACK_SEARCH_ARTICLES',
        fakeid: selectedBiz ? selectedBiz.fakeid : '',
        begin: nextBegin,
        token: currentToken
      }, '*');
    }
  }
};

// --- Shadow DOM UI ---
let shadow = null;

function initUI() {
  const root = document.createElement('div');
  root.id = 'wx-scraper-root';
  document.body.appendChild(root);

  shadow = root.attachShadow({ mode: 'open' });

  const style = document.createElement('style');
  style.textContent = `
    :host { --primary: #07c160; --bg: #f5f5f5; --border: #e7e7e7; }
    .overlay { position: fixed; inset: 0; background: rgba(0,0,0,0.5); z-index: 999998; display: flex; align-items: center; justify-content: center; font-family: sans-serif; }
    .modal { width: 900px; height: 600px; background: #fff; border-radius: 8px; display: flex; overflow: hidden; box-shadow: 0 12px 30px rgba(0,0,0,0.2); z-index: 999999; }
    
    .sidebar { width: 260px; border-right: 1px solid var(--border); background: #fafafa; display: flex; flex-direction: column; }
    .sidebar-header { padding: 20px; font-weight: bold; border-bottom: 1px solid var(--border); display: flex; justify-content: space-between; align-items: center; }
    .sidebar-content { flex: 1; overflow-y: auto; padding: 10px; }
    
    .main { flex: 1; display: flex; flex-direction: column; }
    .main-header { padding: 15px 20px; border-bottom: 1px solid var(--border); display: flex; justify-content: space-between; align-items: center; }
    .main-header h2 { margin: 0; font-size: 18px; }
    .close-btn { cursor: pointer; border: none; background: none; font-size: 24px; color: #999; }

    .actions { padding: 15px 20px; display: flex; gap: 10px; border-bottom: 1px solid var(--border); align-items: center; }
    .search-input { flex: 1; padding: 8px 12px; border: 1px solid var(--border); border-radius: 4px; outline: none; }
    .btn { padding: 8px 16px; border-radius: 4px; border: none; cursor: pointer; color: #fff; font-size: 14px; }
    .btn-primary { background: var(--primary); }
    .btn-secondary { background: #576b95; }
    .btn-outline { background: #fff; border: 1px solid var(--border); color: #666; }

    .list-container { flex: 1; overflow-y: auto; padding: 0; position: relative; }
    .article-item { padding: 12px 20px; border-bottom: 1px solid var(--border); display: flex; align-items: center; gap: 12px; transition: background 0.2s; }
    .article-item:hover { background: #f9f9f9; }
    .article-info { flex: 1; }
    .article-title { font-weight: 500; margin-bottom: 4px; font-size: 14px; }
    .article-meta { font-size: 12px; color: #999; }

    .biz-result-item { padding: 8px; border: 1px solid #e7f6ed; background: #f0fdf4; border-radius: 4px; margin-bottom: 8px; display: flex; align-items: center; gap: 10px; }
    .biz-result-item img { width: 30px; height: 30px; border-radius: 50%; }
    .biz-name { flex: 1; font-size: 13px; }
    
    .competitor-item { padding: 10px; display: flex; align-items: center; gap: 10px; border-radius: 6px; cursor: pointer; margin-bottom: 5px; }
    .competitor-item:hover { background: #eee; }
    .competitor-item.active { background: #e7f6ed; color: var(--primary); }
    .competitor-item img { width: 24px; height: 24px; border-radius: 50%; }
    
    .hidden { display: none !important; }
    .footer { padding: 15px 20px; border-top: 1px solid var(--border); display: flex; justify-content: space-between; align-items: center; }
  `;

  const container = document.createElement('div');
  container.className = 'overlay hidden';
  container.innerHTML = `
    <div class="modal">
      <div class="sidebar">
        <div class="sidebar-header">
          <span>竞品库</span>
          <button class="btn btn-outline" id="btn-add-biz" style="padding: 2px 8px; font-size: 12px;">+ 添加</button>
        </div>
        <div class="sidebar-content" id="sidebar-list">
          <!-- Competitors here -->
        </div>
      </div>
      <div class="main">
        <div class="main-header">
          <h2>文章抓取控制台</h2>
          <button class="close-btn" id="btn-close">&times;</button>
        </div>
        <div class="actions">
          <input type="text" class="search-input" id="search-keyword" placeholder="在当前公众号搜索文章...">
          <button class="btn btn-primary" id="btn-search-art">搜索文章</button>
          <button class="btn btn-secondary" id="btn-load-more">加载更多</button>
        </div>
        <div id="biz-search-box" class="hidden" style="padding: 10px 20px; border-bottom: 1px solid var(--border); background: #fcfcfc;">
          <div style="font-size: 12px; color: #666; margin-bottom: 8px;">搜索并添加公众号：</div>
          <div id="biz-results-list"></div>
        </div>
        <div class="list-container" id="article-list">
          <!-- Articles here -->
        </div>
        <div class="footer">
          <div style="font-size: 13px; color: #666;">
            已选 <span id="selected-count">0</span> 篇文章
          </div>
          <div style="display: flex; gap: 10px;">
            <button class="btn btn-outline" id="btn-select-all">全选</button>
            <button class="btn btn-primary" id="btn-export-selected">导出选中</button>
          </div>
        </div>
      </div>
    </div>
  `;

  shadow.appendChild(style);
  shadow.appendChild(container);

  bindEvents();
  loadCompetitors().then(renderSidebar);
}

function bindEvents() {
  const overlay = shadow.querySelector('.overlay');
  const btnClose = shadow.querySelector('#btn-close');
  const btnSearchArt = shadow.querySelector('#btn-search-art');
  const btnLoadMore = shadow.querySelector('#btn-load-more');
  const btnAddBiz = shadow.querySelector('#btn-add-biz');
  const searchInput = shadow.querySelector('#search-keyword');
  const btnExport = shadow.querySelector('#btn-export-selected');
  const btnSelectAll = shadow.querySelector('#btn-select-all');

  btnClose.onclick = () => overlay.classList.add('hidden');
  
  btnSearchArt.onclick = () => {
    const kw = searchInput.value.trim();
    articles = []; // Reset list
    renderArticles();
    RPA.simulateSearch(kw);
  };

  btnLoadMore.onclick = () => RPA.simulateNextPage();

  btnAddBiz.onclick = () => {
    const kw = prompt('请输入公众号名称进行搜索：');
    if (!kw) return;
    shadow.querySelector('#biz-search-box').classList.remove('hidden');
    RPA.simulateSearch(kw, true);
  };

  btnExport.onclick = () => {
    const selected = articles.filter((_, i) => selectedArticles.has(i));
    if (selected.length === 0) return alert('请先勾选要导出的文章');
    chrome.runtime.sendMessage({ type: 'EXPORT_BATCH', data: selected });
  };

  btnSelectAll.onclick = () => {
    if (selectedArticles.size === articles.length) {
      selectedArticles.clear();
    } else {
      articles.forEach((_, i) => selectedArticles.add(i));
    }
    renderArticles();
  };

  // Keyboard support
  searchInput.onkeypress = (e) => {
    if (e.key === 'Enter') btnSearchArt.click();
  };
}

function renderSidebar() {
  const list = shadow.querySelector('#sidebar-list');
  list.innerHTML = competitors.map(biz => `
    <div class="competitor-item" data-fakeid="${biz.fakeid}">
      <img src="${biz.round_head_img}">
      <div class="biz-name">${biz.nickname}</div>
      <button class="remove-biz" style="border:none;background:none;color:#fa5151;cursor:pointer;">&times;</button>
    </div>
  `).join('');

  list.querySelectorAll('.competitor-item').forEach(item => {
    item.onclick = (e) => {
      if (e.target.classList.contains('remove-biz')) {
        removeCompetitor(item.dataset.fakeid);
        return;
      }
      
      // Update UI active state
      list.querySelectorAll('.competitor-item').forEach(i => i.classList.remove('active'));
      item.classList.add('active');

      // Set selected biz and focus search
      const biz = competitors.find(c => c.fakeid === item.dataset.fakeid);
      selectedBiz = biz;
      
      console.log('[VXFetcher] Focused on competitor:', biz.nickname);
      
      // Clear current articles and trigger search for this biz
      articles = [];
      selectedArticles.clear();
      renderArticles();
      
      shadow.querySelector('#search-keyword').value = ''; // Clear keyword to get all latest
      shadow.querySelector('#search-keyword').placeholder = `正在获取 ${biz.nickname} 的最新文章...`;
      
      // Trigger search using the biz fakeid
      RPA.simulateSearch('', false);
    };
  });
}

function renderArticles() {
  const list = shadow.querySelector('#article-list');
  const countSpan = shadow.querySelector('#selected-count');
  countSpan.innerText = selectedArticles.size;

  if (articles.length === 0) {
    list.innerHTML = '<div style="padding:40px;text-align:center;color:#999;">暂无数据，请通过搜索获取</div>';
    return;
  }

  list.innerHTML = articles.map((art, index) => `
    <div class="article-item">
      <input type="checkbox" ${selectedArticles.has(index) ? 'checked' : ''} data-index="${index}">
      <div class="article-info">
        <div class="article-title">${art.title}</div>
        <div class="article-meta">${new Date(art.update_time * 1000).toLocaleDateString()} | ${art.author || '未知'}</div>
      </div>
    </div>
  `).join('');

  list.querySelectorAll('input[type="checkbox"]').forEach(cb => {
    cb.onchange = (e) => {
      const idx = parseInt(cb.dataset.index);
      if (cb.checked) selectedArticles.add(idx);
      else selectedArticles.delete(idx);
      countSpan.innerText = selectedArticles.size;
    };
  });
}

function renderBizResults() {
  const box = shadow.querySelector('#biz-search-box');
  const list = shadow.querySelector('#biz-results-list');
  
  if (bizResults.length === 0) {
    list.innerHTML = '<div style="font-size:12px;color:#999;">未搜索到结果</div>';
    return;
  }

  list.innerHTML = bizResults.map((biz, index) => `
    <div class="biz-result-item">
      <img src="${biz.round_head_img}">
      <div class="biz-name">${biz.nickname}</div>
      <button class="btn btn-primary" style="padding:2px 8px;font-size:11px;" data-index="${index}">添加</button>
    </div>
  `).join('');

  list.querySelectorAll('button').forEach(btn => {
    btn.onclick = () => {
      const biz = bizResults[btn.dataset.index];
      saveCompetitor(biz);
      box.classList.add('hidden');
    };
  });
}

// --- Message Handlers ---
window.addEventListener('message', (event) => {
  if (event.source !== window) return;

  if (event.data.type === 'VX_FETCHER_LIST') {
    const newArticles = event.data.data;
    // Deduplicate
    newArticles.forEach(na => {
      if (!articles.find(a => a.link === na.link)) {
        articles.push(na);
      }
    });
    renderArticles();
  } else if (event.data.type === 'VX_FETCHER_BIZ_LIST') {
    bizResults = event.data.data;
    renderBizResults();
  }
});

// Listen for the shortcut or a small trigger button to open the Modal
function addTriggerButton() {
  const btn = document.createElement('button');
  btn.innerText = 'VX';
  btn.style.cssText = 'position:fixed;bottom:20px;right:20px;width:40px;height:40px;border-radius:50%;background:#07c160;color:#fff;border:none;cursor:pointer;z-index:999997;box-shadow:0 4px 10px rgba(0,0,0,0.2);font-weight:bold;';
  btn.onclick = () => {
    const overlay = shadow.querySelector('.overlay');
    overlay.classList.remove('hidden');
  };
  document.body.appendChild(btn);
}

// Init
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => {
    initUI();
    addTriggerButton();
  });
} else {
  initUI();
  addTriggerButton();
}
