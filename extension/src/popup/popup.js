(() => {
  const KEYS = [
    'extensionEnabled',
    'filterSponsored',
    'filterSuggestedPosts',
    'filterPeopleYouMayKnow',
    'filterSuggestedGroups',
    'filterSuggestedPages',
    'filterSuggestedStories'
  ];
  const DEFAULTS = Object.fromEntries(KEYS.map((key) => [key, true]));
  const { call } = globalThis.ZenFeedPlus.ChromeApi;
  const STRINGS = {
    en: {
      dashboard: 'This tab', scanned: 'Posts scanned', currentlyHidden: 'Currently hidden',
      sponsoredDetected: 'Sponsored detected', sponsoredHidden: 'Sponsored posts hidden', sidebarHidden: 'Right-column ads hidden',
      suggestedDetected: 'Suggestions detected', suggestedHidden: 'Suggestions hidden',
      suggestedPostsHidden: 'Suggested posts hidden', groupsHidden: 'Group suggestions hidden', pagesHidden: 'Page suggestions hidden',
      rules: 'Rules', checkRules: 'Check for updates', rulesVersion: 'Version', activeRules: 'active rules',
      lastUpdate: 'Last applied', checking: 'Checking packaged rules…',
      bundled: 'Using packaged rules', updated: 'Rules updated from this release', current: 'Packaged rules are current',
      olderBundle: 'This release is older than the saved rules', invalid: 'Update rejected. Using last valid rules',
      error: 'Unable to check rules', lastScan: 'Last scan', active: 'Active', paused: 'Paused', loading: 'Starting',
      outside: 'Outside News Feed', unavailable: 'Reload Facebook',
      subtitle: 'A quieter Facebook feed', language: 'Language', master: 'Filtering',
      masterHint: 'Apply selected filters', section: 'HIDE THESE CARDS',
      sponsored: 'Sponsored', sponsoredHint: 'Paid posts and right-column ads',
      suggestedPosts: 'Suggested posts', suggestedPostsHint: 'Suggested for you',
      testerTitle: 'Debug & reports', testerHint: 'Start capture, find the problem on Facebook, then reopen this panel to export. Capture lasts up to 10 minutes and clears when you reload.',
      testerPrivacy: 'Reports contain no post text, names, links or HTML and stay on this device until you share them.',
      testerStart: 'Start capture', testerStop: 'Stop and clear', testerExport: 'Export JSON', testerPick: 'Select a card on Facebook',
      testerPickHint: 'Click a visible card within 20 seconds to select it without opening it. Press Escape to cancel. You can export without selecting a card.',
      testerIssue: 'Issue', testerCategory: 'Card type', testerMissed: 'Card stayed visible', testerIncorrect: 'Card hidden by mistake',
      testerOther: 'Other', testerUnknown: 'Not sure', testerWaiting: 'Checking…', testerOff: 'Off', testerOn: 'Capturing',
      testerOutside: 'Open the Facebook News Feed to start a capture.', testerReload: 'Reload the Facebook tab and reopen this panel.',
      testerInactive: 'Capture ended. Start a new capture to export.', testerEnded: 'Capture cleared.', testerUntil: 'Ends at',
      testerPicking: 'Waiting for a card selection.', testerSelected: 'Card selected for this report.',
      testerSaved: 'JSON export started. Check your browser downloads.', testerFailed: 'Could not export the report. Try again.',
      peopleHidden: 'Friend suggestions hidden',
      people: 'Friend suggestions', peopleHint: 'People You May Know', groups: 'Suggested Groups', pages: 'Suggested Pages',
      stories: 'Suggested Stories', localOnly: 'Filters run on this device'
    },
    vi: {
      dashboard: 'Tab này', scanned: 'Bài đã quét', currentlyHidden: 'Đang ẩn',
      sponsoredDetected: 'Quảng cáo phát hiện', sponsoredHidden: 'Bài quảng cáo đã ẩn', sidebarHidden: 'Quảng cáo cột phải đang ẩn',
      suggestedDetected: 'Đề xuất phát hiện', suggestedHidden: 'Đề xuất đã ẩn',
      suggestedPostsHidden: 'Bài đề xuất đã ẩn', groupsHidden: 'Nhóm đề xuất đã ẩn', pagesHidden: 'Trang đề xuất đã ẩn',
      rules: 'Quy tắc', checkRules: 'Kiểm tra cập nhật', rulesVersion: 'Phiên bản', activeRules: 'quy tắc đang bật',
      lastUpdate: 'Áp dụng lần cuối', checking: 'Đang kiểm tra quy tắc đi kèm…',
      bundled: 'Đang dùng quy tắc đi kèm', updated: 'Đã cập nhật quy tắc từ bản phát hành này',
      current: 'Quy tắc đi kèm đã được cập nhật', olderBundle: 'Bản phát hành này cũ hơn quy tắc đã lưu',
      invalid: 'Bản cập nhật không hợp lệ. Đang dùng quy tắc hợp lệ gần nhất',
      error: 'Không kiểm tra được quy tắc', lastScan: 'Lần quét cuối', active: 'Đang chạy', paused: 'Đã tạm dừng', loading: 'Đang khởi động',
      outside: 'Ngoài Bảng tin', unavailable: 'Tải lại Facebook',
      subtitle: 'Bảng tin Facebook gọn hơn', language: 'Ngôn ngữ', master: 'Bộ lọc',
      masterHint: 'Áp dụng các bộ lọc đã chọn', section: 'ẨN CÁC BÀI VIẾT NÀY',
      sponsored: 'Bài viết được tài trợ', sponsoredHint: 'Quảng cáo trong Bảng tin và cột phải',
      suggestedPosts: 'Bài viết được đề xuất', suggestedPostsHint: 'Gợi ý dành cho bạn',
      testerTitle: 'Gỡ lỗi và báo cáo', testerHint: 'Bắt đầu ghi, tìm lỗi trên Facebook rồi mở lại mục này để xuất báo cáo. Phiên ghi kéo dài tối đa 10 phút và bị xoá khi tải lại trang.',
      testerPrivacy: 'Báo cáo không có nội dung bài viết, tên, liên kết hay HTML. Tệp chỉ nằm trên thiết bị cho đến khi bạn chia sẻ.',
      testerStart: 'Bắt đầu ghi', testerStop: 'Dừng và xoá phiên', testerExport: 'Xuất JSON', testerPick: 'Chọn thẻ trên Facebook',
      testerPickHint: 'Nhấp vào một thẻ đang hiển thị trong 20 giây để chọn mà không mở thẻ. Nhấn Escape để huỷ. Bạn có thể xuất báo cáo mà không cần chọn thẻ.',
      testerIssue: 'Lỗi', testerCategory: 'Loại thẻ', testerMissed: 'Thẻ vẫn hiển thị', testerIncorrect: 'Thẻ bị ẩn nhầm',
      testerOther: 'Lỗi khác', testerUnknown: 'Chưa rõ', testerWaiting: 'Đang kiểm tra…', testerOff: 'Đang tắt', testerOn: 'Đang ghi',
      testerOutside: 'Mở Bảng tin Facebook để bắt đầu ghi.', testerReload: 'Tải lại tab Facebook rồi mở lại mục này.',
      testerInactive: 'Phiên ghi đã kết thúc. Bắt đầu phiên mới để xuất báo cáo.', testerEnded: 'Đã xoá phiên ghi.', testerUntil: 'Kết thúc lúc',
      testerPicking: 'Đang chờ chọn thẻ.', testerSelected: 'Đã chọn thẻ cho báo cáo.',
      testerSaved: 'Đã bắt đầu xuất JSON. Xem mục tải xuống của trình duyệt.', testerFailed: 'Không thể xuất báo cáo. Hãy thử lại.',
      peopleHidden: 'Đề xuất kết bạn đã ẩn',
      people: 'Đề xuất kết bạn', peopleHint: 'Những người bạn có thể biết', groups: 'Nhóm được đề xuất', pages: 'Trang được đề xuất',
      stories: 'Tin được đề xuất', localOnly: 'Bộ lọc chạy trên thiết bị này'
    }
  };

  const languageSelect = document.getElementById('language');
  const controls = new Map(KEYS.map((key) => [key, document.getElementById(key)]));
  let language = 'en';
  let statsKey;
  let entry;
  let defaultStatus = 'loading';
  const metrics = ['scanned', 'currentlyHidden', 'sponsoredDetected', 'sponsoredHidden', 'sidebarHidden', 'suggestedDetected', 'suggestedPostsHidden', 'groupsHidden', 'pagesHidden', 'peopleHidden'];
  const statusElement = document.getElementById('engine-status');
  const timeElement = document.getElementById('last-scan');
  const registry = globalThis.ZenFeedPlus.RuleRegistry;
  const updateButton = document.getElementById('check-rules');
  let ruleState;
  let updateStatus;

  const testerPanel = document.getElementById('tester');
  const testerState = document.getElementById('tester-state');
  const testerStart = document.getElementById('tester-start');
  const testerStop = document.getElementById('tester-stop');
  const testerReport = document.getElementById('tester-report');
  const testerExpiry = document.getElementById('tester-expiry');
  const testerPick = document.getElementById('tester-pick');
  const testerSelection = document.getElementById('tester-selection');
  const testerIssue = document.getElementById('tester-issue');
  const testerCategory = document.getElementById('tester-category');
  const testerExport = document.getElementById('tester-export');
  const testerNotice = document.getElementById('tester-notice');
  let testerTabId;
  let testerReady = false;
  let testerBusy = false;
  let testerCapture = {};
  let testerMessage;
  let testerExpiryTimer;
  let testerPickTimer;

  function renderTester() {
    const strings = STRINGS[language];
    const active = testerCapture.active === true;
    testerState.textContent = strings[testerBusy ? 'testerWaiting' : active ? 'testerOn' : 'testerOff'];
    testerState.dataset.active = String(active);
    testerStart.hidden = active;
    testerStart.disabled = !testerReady || testerBusy;
    testerStop.hidden = !active;
    testerStop.disabled = testerBusy;
    testerPick.disabled = testerBusy || testerCapture.picking === true;
    testerExport.disabled = testerBusy;
    testerReport.hidden = !active;
    testerExpiry.hidden = !active || !Number.isFinite(testerCapture.expiresAt);
    if (!testerExpiry.hidden) {
      const time = new Date(testerCapture.expiresAt).toLocaleTimeString(language, { hour: 'numeric', minute: '2-digit' });
      testerExpiry.textContent = strings.testerUntil + ' ' + time;
    }
    const selection = testerCapture.picking ? 'testerPicking' : testerCapture.selected ? 'testerSelected' : null;
    testerSelection.hidden = !selection;
    testerSelection.textContent = selection ? strings[selection] : '';
    testerNotice.hidden = !testerMessage;
    testerNotice.textContent = testerMessage ? strings[testerMessage] : '';
  }

  function setTesterCapture(reply) {
    const { expiresAt, pickExpiresAt } = reply;
    testerCapture = {
      active: reply.active === true,
      expiresAt,
      picking: reply.picking === true,
      selected: reply.selected === true
    };
    clearTimeout(testerExpiryTimer);
    clearTimeout(testerPickTimer);
    if (testerCapture.picking && Number.isFinite(pickExpiresAt)) {
      testerPickTimer = setTimeout(() => {
        testerCapture.picking = false;
        renderTester();
        requestTester('status');
      }, Math.max(0, pickExpiresAt - Date.now()));
    }
    if (testerCapture.active && Number.isFinite(expiresAt)) {
      const delay = Math.max(0, expiresAt - Date.now());
      testerExpiryTimer = setTimeout(() => {
        clearTimeout(testerPickTimer);
        testerCapture = {};
        testerMessage = 'testerInactive';
        renderTester();
      }, delay);
    }
  }

  function exportTesterReport(report) {
    if (!report || typeof report !== 'object' || Array.isArray(report)) return false;
    const version = String(chrome.runtime.getManifest().version).replace(/[^0-9.]/g, '');
    const day = new Date().toISOString().slice(0, 10);
    const file = new Blob([JSON.stringify(report, null, 2) + '\n'], { type: 'application/json' });
    const url = URL.createObjectURL(file);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'zenfeed-report-' + version + '-' + day + '.json';
    document.body.appendChild(link);
    link.click();
    link.remove();
    // Allow the browser to begin reading the object before releasing it.
    setTimeout(() => URL.revokeObjectURL(url), 30000);
    return true;
  }

  async function requestTester(action, payload = {}) {
    if (testerBusy || !Number.isInteger(testerTabId)) return;
    testerBusy = true;
    testerMessage = undefined;
    renderTester();

    try {
      const reply = await call(chrome.tabs, "sendMessage", testerTabId, { type: 'zfp.debug.' + action, ...payload }, { frameId: 0 });
      if (!reply?.ok) {
        testerReady = reply?.reason === 'inactive';
        setTesterCapture({});
        const errors = { not_feed: 'testerOutside', inactive: 'testerInactive' };
        testerMessage = errors[reply?.reason] || 'testerReload';
        return;
      }

      testerReady = true;
      setTesterCapture(reply);
      if (action === 'status' && reply.active) testerPanel.open = true;
      if (action === 'stop') testerMessage = 'testerEnded';
      if (action === 'report') {
        try {
          testerMessage = exportTesterReport(reply.report) ? 'testerSaved' : 'testerFailed';
        } catch {
          testerMessage = 'testerFailed';
        }
      }
      if (action === 'pick' && reply.active && reply.picking) window.close();
    } catch {
      testerReady = false;
      setTesterCapture({});
      testerMessage = 'testerReload';
    } finally {
      testerBusy = false;
      renderTester();
    }
  }

  testerStart.addEventListener('click', () => requestTester('start'));
  testerStop.addEventListener('click', () => requestTester('stop'));
  testerPick.addEventListener('click', () => requestTester('pick'));
  testerExport.addEventListener('click', () => requestTester('report', {
    issue: testerIssue.value, category: testerCategory.value
  }));
  renderTester();

  function renderRules() {
    const strings = STRINGS[language];
    const state = registry.select(ruleState);
    const bundle = state.bundle;
    document.getElementById('rules-version').textContent = strings.rulesVersion + ' ' + (bundle?.version || '—');
    document.getElementById('rules-count').textContent = (bundle?.rules.filter(rule => rule.enabled).length || 0) + ' ' + strings.activeRules;
    const date = ruleState?.updatedAt ? new Date(ruleState.updatedAt).toLocaleString(language) : '—';
    document.getElementById('rules-updated').textContent = strings.lastUpdate + ' ' + date;
    document.getElementById('rules-status').textContent = strings[updateStatus || ruleState?.status || state.status];
  }

  call(chrome.storage.local, "get", registry.KEY).then(values => {
    ruleState = values[registry.KEY];
    renderRules();
  }).catch(() => {
    updateStatus = 'error';
    renderRules();
  });

  updateButton.addEventListener('click', async () => {
    updateButton.disabled = true;
    updateStatus = 'checking';
    renderRules();
    try {
      const result = await call(chrome.runtime, "sendMessage", { type: 'zfp.checkRules' });
      updateStatus = result?.status || 'error';
    } catch {
      updateStatus = 'error';
    } finally {
      updateButton.disabled = false;
      renderRules();
    }
  });

  function renderStats() {
    const stats = entry?.stats;
    const status = stats?.status || defaultStatus;
    statusElement.textContent = STRINGS[language][status];
    statusElement.dataset.status = status;
    const format = new Intl.NumberFormat(language);
    for (const field of metrics) {
      document.getElementById(field).textContent = stats ? format.format(stats[field] ?? 0) : '—';
    }
    timeElement.textContent = stats?.lastScan ? new Date(stats.lastScan).toLocaleTimeString(language) : '—';
    timeElement.dateTime = stats?.lastScan ? new Date(stats.lastScan).toISOString() : '';
  }

  call(chrome.tabs, "query", { active: true, currentWindow: true }).then(async ([tab]) => {
    if (!tab || !/^https:\/\/(?:www\.)?facebook\.com(?:\/|$)/i.test(tab.url || '')) {
      defaultStatus = 'outside';
      testerMessage = 'testerOutside';
      renderTester();
    } else {
      defaultStatus = 'unavailable';
      testerTabId = tab.id;
      requestTester('status');
      statsKey = 'zfp.tab.' + tab.id;
      const session = chrome.storage.session;
      const current = session
        ? (await call(session, "get", statsKey))[statsKey]
        : (await call(chrome.runtime, "sendMessage", { type: "zfp.tabStats", tabId: tab.id }))?.entry;
      if (!entry) entry = current;
    }
    renderStats();
  }).catch(() => {
    defaultStatus = 'unavailable';
    if (!Number.isInteger(testerTabId)) {
      testerMessage = 'testerReload';
      renderTester();
    }
    renderStats();
  });

  function applyLanguage() {
    const strings = STRINGS[language] || STRINGS.en;
    document.documentElement.lang = language;
    document.querySelectorAll('[data-t]').forEach((element) => {
      const value = strings[element.dataset.t];
      if (value) element.textContent = value;
    });
    languageSelect.setAttribute('aria-label', strings.language);
    renderStats();
    renderRules();
    renderTester();
  }

  function applySettings(settings) {
    language = settings.language === 'vi' || settings.language === 'en'
      ? settings.language
      : (navigator.language.toLowerCase().startsWith('vi') ? 'vi' : 'en');
    languageSelect.value = language;
    applyLanguage();
    controls.forEach((control, key) => { control.checked = settings[key] !== false; });
  }

  call(chrome.storage.local, "get", { ...DEFAULTS, language: '' }).then(applySettings, () => applySettings(DEFAULTS));

  controls.forEach((control, key) => {
    control.addEventListener('change', () => {
      call(chrome.storage.local, "set", { [key]: control.checked }).catch(() => {});
    });
  });

  languageSelect.addEventListener('change', () => {
    language = languageSelect.value === 'vi' ? 'vi' : 'en';
    applyLanguage();
    call(chrome.storage.local, "set", { language }).catch(() => {});
  });

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === 'session' && statsKey && changes[statsKey]) {
      entry = changes[statsKey].newValue;
      renderStats();
    }
    if (area !== 'local') return;
    if (changes[registry.KEY]) {
      ruleState = changes[registry.KEY].newValue;
      renderRules();
    }
    for (const [key, control] of controls) {
      if (changes[key]) control.checked = changes[key].newValue !== false;
    }
    if (changes.language) {
      language = changes.language.newValue === 'vi' ? 'vi' : 'en';
      languageSelect.value = language;
      applyLanguage();
    }
  });
})();
