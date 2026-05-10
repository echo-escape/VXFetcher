function e(){try{if(typeof chrome>`u`||!chrome.runtime?.id)return;let e=document.createElement(`script`);e.src=chrome.runtime.getURL(`inject.js`),e.onload=()=>e.remove(),(document.head||document.documentElement).appendChild(e)}catch(e){console.error(`[VXFetcher] Script injection failed:`,e)}}e();var t=[],n=[],r=null,i=new Set,a=[],o=new URL(window.location.href).searchParams.get(`token`),s={SEARCH_INPUT:`.weui-desktop-search__input`,SEARCH_BTN:`.weui-desktop-search__btn`,PAGINATION_NEXT:`.weui-desktop-pagination__nav .weui-desktop-btn_default:last-child`};async function c(){return new Promise(e=>{chrome.storage.local.get([`competitors`],t=>{n=t.competitors||[],e(n)})})}async function l(e){n.find(t=>t.fakeid===e.fakeid)||(n.push(e),await chrome.storage.local.set({competitors:n}),h())}async function u(e){n=n.filter(t=>t.fakeid!==e),await chrome.storage.local.set({competitors:n}),h()}var d={async simulateSearch(e,t=!1){console.log(`[VXFetcher] RPA: Simulating search for`,e);let n=document.querySelector(s.SEARCH_INPUT),i=document.querySelector(s.SEARCH_BTN);if(!n||!i){if(console.warn(`[VXFetcher] RPA: Native components not found, falling back to Direct API.`),!o)return alert(`未检测到 Token，请重新刷新微信后台页面。`);window.postMessage({type:t?`VX_FETCHER_FALLBACK_SEARCH_BIZ`:`VX_FETCHER_FALLBACK_SEARCH_ARTICLES`,keyword:e,fakeid:r?r.fakeid:``,token:o},`*`);return}n.value=e,n.dispatchEvent(new Event(`input`,{bubbles:!0})),await new Promise(e=>setTimeout(e,500)),i.click()},async simulateNextPage(){console.log(`[VXFetcher] RPA: Simulating next page`);let e=document.querySelector(s.PAGINATION_NEXT);if(e)e.click();else{if(console.warn(`[VXFetcher] RPA: Next page button not found, falling back to Direct API.`),!o)return;let e=t.length;window.postMessage({type:`VX_FETCHER_FALLBACK_SEARCH_ARTICLES`,fakeid:r?r.fakeid:``,begin:e,token:o},`*`)}}},f=null;function p(){let e=document.createElement(`div`);e.id=`wx-scraper-root`,document.body.appendChild(e),f=e.attachShadow({mode:`open`});let t=document.createElement(`style`);t.textContent=`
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
  `;let n=document.createElement(`div`);n.className=`overlay hidden`,n.innerHTML=`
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
  `,f.appendChild(t),f.appendChild(n),m(),c().then(h)}function m(){let e=f.querySelector(`.overlay`),n=f.querySelector(`#btn-close`),r=f.querySelector(`#btn-search-art`),a=f.querySelector(`#btn-load-more`),o=f.querySelector(`#btn-add-biz`),s=f.querySelector(`#search-keyword`),c=f.querySelector(`#btn-export-selected`),l=f.querySelector(`#btn-select-all`);n.onclick=()=>e.classList.add(`hidden`),r.onclick=()=>{let e=s.value.trim();t=[],g(),d.simulateSearch(e)},a.onclick=()=>d.simulateNextPage(),o.onclick=()=>{let e=prompt(`请输入公众号名称进行搜索：`);e&&(f.querySelector(`#biz-search-box`).classList.remove(`hidden`),d.simulateSearch(e,!0))},c.onclick=()=>{let e=t.filter((e,t)=>i.has(t));if(e.length===0)return alert(`请先勾选要导出的文章`);chrome.runtime.sendMessage({type:`EXPORT_BATCH`,data:e})},l.onclick=()=>{i.size===t.length?i.clear():t.forEach((e,t)=>i.add(t)),g()},s.onkeypress=e=>{e.key===`Enter`&&r.click()}}function h(){let e=f.querySelector(`#sidebar-list`);e.innerHTML=n.map(e=>`
    <div class="competitor-item" data-fakeid="${e.fakeid}">
      <img src="${e.round_head_img}">
      <div class="biz-name">${e.nickname}</div>
      <button class="remove-biz" style="border:none;background:none;color:#fa5151;cursor:pointer;">&times;</button>
    </div>
  `).join(``),e.querySelectorAll(`.competitor-item`).forEach(a=>{a.onclick=o=>{if(o.target.classList.contains(`remove-biz`)){u(a.dataset.fakeid);return}e.querySelectorAll(`.competitor-item`).forEach(e=>e.classList.remove(`active`)),a.classList.add(`active`);let s=n.find(e=>e.fakeid===a.dataset.fakeid);r=s,console.log(`[VXFetcher] Focused on competitor:`,s.nickname),t=[],i.clear(),g(),f.querySelector(`#search-keyword`).value=``,f.querySelector(`#search-keyword`).placeholder=`正在获取 ${s.nickname} 的最新文章...`,d.simulateSearch(``,!1)}})}function g(){let e=f.querySelector(`#article-list`),n=f.querySelector(`#selected-count`);if(n.innerText=i.size,t.length===0){e.innerHTML=`<div style="padding:40px;text-align:center;color:#999;">暂无数据，请通过搜索获取</div>`;return}e.innerHTML=t.map((e,t)=>`
    <div class="article-item">
      <input type="checkbox" ${i.has(t)?`checked`:``} data-index="${t}">
      <div class="article-info">
        <div class="article-title">${e.title}</div>
        <div class="article-meta">${new Date(e.update_time*1e3).toLocaleDateString()} | ${e.author||`未知`}</div>
      </div>
    </div>
  `).join(``),e.querySelectorAll(`input[type="checkbox"]`).forEach(e=>{e.onchange=t=>{let r=parseInt(e.dataset.index);e.checked?i.add(r):i.delete(r),n.innerText=i.size}})}function _(){let e=f.querySelector(`#biz-search-box`),t=f.querySelector(`#biz-results-list`);if(a.length===0){t.innerHTML=`<div style="font-size:12px;color:#999;">未搜索到结果</div>`;return}t.innerHTML=a.map((e,t)=>`
    <div class="biz-result-item">
      <img src="${e.round_head_img}">
      <div class="biz-name">${e.nickname}</div>
      <button class="btn btn-primary" style="padding:2px 8px;font-size:11px;" data-index="${t}">添加</button>
    </div>
  `).join(``),t.querySelectorAll(`button`).forEach(t=>{t.onclick=()=>{let n=a[t.dataset.index];l(n),e.classList.add(`hidden`)}})}window.addEventListener(`message`,e=>{e.source===window&&(e.data.type===`VX_FETCHER_LIST`?(e.data.data.forEach(e=>{t.find(t=>t.link===e.link)||t.push(e)}),g()):e.data.type===`VX_FETCHER_BIZ_LIST`&&(a=e.data.data,_()))});function v(){let e=document.createElement(`button`);e.innerText=`VX`,e.style.cssText=`position:fixed;bottom:20px;right:20px;width:40px;height:40px;border-radius:50%;background:#07c160;color:#fff;border:none;cursor:pointer;z-index:999997;box-shadow:0 4px 10px rgba(0,0,0,0.2);font-weight:bold;`,e.onclick=()=>{f.querySelector(`.overlay`).classList.remove(`hidden`)},document.body.appendChild(e)}document.readyState===`loading`?document.addEventListener(`DOMContentLoaded`,()=>{p(),v()}):(p(),v());