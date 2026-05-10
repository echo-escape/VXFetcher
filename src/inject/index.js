(function() {
  const XHR = XMLHttpRequest.prototype;
  const open = XHR.open;
  const send = XHR.send;

  // Intercept XHR responses
  XHR.open = function(method, url) {
    this._url = url;
    return open.apply(this, arguments);
  };

  XHR.send = function() {
    this.addEventListener('load', function() {
      if (!this._url) return;

      try {
        const response = JSON.parse(this.responseText);
        console.log(`[VXFetcher] API Response Intercepted from ${this._url.split('?')[0]}`);

        // Handle Article List (list_ex)
        if (this._url.includes('action=list_ex') || this._url.includes('appmsgpublish')) {
          if (response.app_msg_list) {
            window.postMessage({
              type: 'VX_FETCHER_LIST',
              data: response.app_msg_list
            }, '*');
          } else if (response.base_resp && response.base_resp.ret !== 0) {
            console.error('[VXFetcher] Article search intercepted with error:', response.base_resp);
          }
        }
        
        // Handle Official Account Search (searchbiz)
        if (this._url.includes('searchbiz')) {
          if (response.list) {
            window.postMessage({
              type: 'VX_FETCHER_BIZ_LIST',
              data: response.list
            }, '*');
          } else if (response.base_resp && response.base_resp.ret !== 0) {
            console.error('[VXFetcher] Biz search intercepted with error:', response.base_resp);
          }
        }
      } catch (e) {
        // Silently fail for non-JSON or other errors
      }
    });
    return send.apply(this, arguments);
  };

  const WeChatAPI = {
    searchBiz(keyword, token) {
      const url = `/cgi-bin/searchbiz?action=search_biz&begin=0&count=5&query=${encodeURIComponent(keyword)}&token=${token}&lang=zh_CN&f=json&ajax=1`;
      this._request(url);
    },

    fetchArticles(keyword, fakeid, token, begin = 0) {
      const url = `/cgi-bin/appmsg?action=list_ex&begin=${begin}&count=10&fakeid=${fakeid || ''}&type=9&query=${encodeURIComponent(keyword || '')}&token=${token}&lang=zh_CN&f=json&ajax=1`;
      this._request(url);
    },

    _request(url) {
      const xhr = new XMLHttpRequest();
      xhr.open('GET', url);
      xhr.send();
    }
  };

  // Listen for fallback API requests from Content Script
  window.addEventListener('message', (event) => {
    if (event.source !== window) return;
    
    const { type, keyword, token, fakeid, begin } = event.data;

    switch (type) {
      case 'VX_FETCHER_FALLBACK_SEARCH_BIZ':
        console.log('[VXFetcher] RPA Failed, Falling back to Direct SearchBiz:', keyword);
        WeChatAPI.searchBiz(keyword, token);
        break;
      
      case 'VX_FETCHER_FALLBACK_SEARCH_ARTICLES':
        console.log('[VXFetcher] RPA Failed, Falling back to Direct FetchArticles:', { keyword, fakeid, begin });
        WeChatAPI.fetchArticles(keyword, fakeid, token, begin);
        break;
    }
  });

  console.log('[VXFetcher] XHR Interceptor Loaded (Hybrid Mode)');
})();
