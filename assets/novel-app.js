
    // Toast 提示函数
    function showToast(message, type = 'info', duration = 3000) {
        const container = document.getElementById('toast-container');
        const toast = document.createElement('div');
        toast.className = `toast ${type}`;
        
        const icon = type === 'success' ? 'fa-check-circle' : 
                     type === 'error' ? 'fa-exclamation-circle' : 
                     type === 'warning' ? 'fa-exclamation-triangle' : 
                     'fa-info-circle';
        
        toast.innerHTML = `<i class="fas ${icon}"></i><span>${message}</span>`;
        container.appendChild(toast);
        
        setTimeout(() => {
            toast.classList.add('hiding');
            setTimeout(() => toast.remove(), 300);
        }, duration);
    }

    // --- 逻辑层 (保持 v6.19 核心逻辑完全一致，仅适配新ID) ---
    const genres = ["玄幻", "都市", "仙侠", "科幻", "悬疑", "同人", "历史", "游戏"];
    let appState = { models: [], books: [], activeBookId: null, activeVolumeId: null, currentChapterId: null, expandedVolumeIds: [] };
    let abortController = null, streamBuffer = "", jsonTargetType = '';
    let titleUpdateTimeout;

    window.onload = () => { loadState(); renderGenres('create'); renderGenres('edit'); initModelSelects(); loadRouteFromUrl(); };

    // Update Title Logic
    function updateChapterTitle() {
        const val = document.getElementById('editor-chapter-title').value;
        if(appState.activeBookId && appState.activeVolumeId && appState.currentChapterId) {
            const book = getActiveBook(); const vol = book.volumes.find(v => v.id === appState.activeVolumeId); const ch = vol.chapters.find(c => c.id === appState.currentChapterId);
            if(ch) { ch.title = val; saveState(); clearTimeout(titleUpdateTimeout); titleUpdateTimeout = setTimeout(updateSidebar, 500); }
        }
    }

    // Routing
    function syncUrlState() { const url = new URL(window.location); if (appState.activeBookId) url.searchParams.set('b', appState.activeBookId); else url.searchParams.delete('b'); if (appState.activeVolumeId) url.searchParams.set('v', appState.activeVolumeId); else url.searchParams.delete('v'); if (appState.currentChapterId) url.searchParams.set('c', appState.currentChapterId); else url.searchParams.delete('c'); window.history.pushState({}, '', url); }
    function loadRouteFromUrl() {
        const p = new URLSearchParams(window.location.search); const bid = p.get('b') || p.get('book'), vid = p.get('v') || p.get('vol'), cid = p.get('c') || p.get('ch');
        if (bid) { const book = appState.books.find(x => x.id == bid); if (book) { appState.activeBookId = parseInt(bid); if (vid) { const vol = book.volumes.find(x => x.id == vid); if (vol) { appState.activeVolumeId = parseInt(vid); if (!appState.expandedVolumeIds.includes(appState.activeVolumeId)) appState.expandedVolumeIds.push(appState.activeVolumeId); if (cid) { const ch = vol.chapters.find(x => x.id == cid); if (ch) { appState.currentChapterId = parseInt(cid); openEditor(); return; } } switchPage('view-volume'); return; } } switchPage('view-overview'); return; } } switchPage('view-home');
    }
    window.addEventListener('popstate', loadRouteFromUrl);

    // Sidebar & Navigation
    function openEditor() { switchPage('view-editor'); }
    function toggleSidebarVolume(volId, e) { if(e) e.stopPropagation(); const idx = appState.expandedVolumeIds.indexOf(volId); if (idx > -1) { appState.expandedVolumeIds.splice(idx, 1); } else { appState.expandedVolumeIds.push(volId); } saveState(); updateSidebar(); }
    function updateSidebar() {
        const treeContent = document.getElementById('sidebar-tree-content');
        const treeContainer = document.getElementById('sidebar-tree-container');
        document.querySelectorAll('.sidebar-item').forEach(el => el.classList.remove('active'));
        if (appState.activeBookId && getActiveBook()) {
            document.getElementById('nav-home').classList.remove('active'); treeContainer.classList.remove('hidden');
            const book = getActiveBook();
            let html = `<div onclick="switchPage('view-overview')" class="sidebar-item ${document.getElementById('view-overview').classList.contains('active') ? 'active' : ''} text-gray-400 hover:text-white"><i class="fas fa-sitemap mr-3"></i>全书总纲</div>`;
            if (book.volumes) {
                book.volumes.forEach((vol) => {
                    const isVolActive = appState.activeVolumeId === vol.id && document.getElementById('view-volume').classList.contains('active');
                    const isExpanded = appState.expandedVolumeIds.includes(vol.id);
                    html += `<div class="mt-1"><div class="sidebar-item group ${isVolActive ? 'active' : ''} text-gray-400 hover:text-white justify-between" onclick="appState.activeVolumeId=${vol.id};switchPage('view-volume')"><div class="flex items-center overflow-hidden"><i class="fas fa-folder${isVolActive || isExpanded ? '-open' : ''} mr-3 ${isVolActive ? 'text-white' : 'text-gray-600'}"></i><span class="truncate text-sm">${vol.title}</span></div><button onclick="toggleSidebarVolume(${vol.id}, event)" class="opacity-50 hover:opacity-100 p-1"><i class="fas ${isExpanded ? 'fa-chevron-down' : 'fa-chevron-right'} text-[10px]"></i></button></div><div class="${isExpanded ? 'block' : 'hidden'} ml-4 border-l border-gray-700 pl-1 transition-all">${vol.chapters.map((ch) => `<div onclick="appState.activeVolumeId=${vol.id};appState.currentChapterId=${ch.id};openEditor()" class="sidebar-item ${appState.currentChapterId === ch.id && document.getElementById('view-editor').classList.contains('active') ? 'active text-orange-400' : 'text-gray-500'} text-xs py-1.5 my-0.5"><span class="truncate">${ch.title}</span></div>`).join('')}</div></div>`;
                });
            }
            treeContent.innerHTML = html;
        } else { document.getElementById('nav-home').classList.add('active'); treeContainer.classList.add('hidden'); }
    }

    function switchPage(id) {
        document.body.classList.remove('directory-open', 'tools-open');
        document.querySelectorAll('.page-view').forEach(e => e.classList.remove('active')); document.getElementById(id).classList.add('active');
        if(id === 'view-home') { appState.activeBookId = null; appState.activeVolumeId = null; appState.currentChapterId = null; renderBookList(); }
        else if (id === 'view-overview') { appState.activeVolumeId = null; appState.currentChapterId = null; renderVolumeList(); document.getElementById('total-outline-input').value = getActiveBook().totalOutline||''; document.getElementById('total-outline-count').innerText = countWords(getActiveBook().totalOutline||''); if(getActiveBook()) document.getElementById('overview-title').innerText = getActiveBook().title; }
        else if(id==='view-volume') { 
            appState.currentChapterId = null; renderChapterList(); const vol = getActiveBook().volumes.find(v=>v.id===appState.activeVolumeId);
            document.getElementById('volume-title-header').innerText = vol.title; document.getElementById('current-volume-outline').value = vol.outline||''; document.getElementById('vol-outline-count').innerText = countWords(vol.outline||'');
            if(!appState.expandedVolumeIds.includes(vol.id)) { appState.expandedVolumeIds.push(vol.id); saveState(); }
        }
        else if(id==='view-editor') {
            const c = getActiveBook().volumes.find(v=>v.id===appState.activeVolumeId).chapters.find(c=>c.id===appState.currentChapterId);
            document.getElementById('editor-chapter-title').value = c.title; document.getElementById('editor-content').innerHTML = c.content||''; document.getElementById('editor-outline-view').value = c.outline; document.getElementById('editor-outline-count').innerText = countWords(c.outline||'');
            document.getElementById('drawer-volume-outline').innerText = getActiveBook().volumes.find(v=>v.id===appState.activeVolumeId).outline || "暂无本卷大纲";
            if(appState.activeVolumeId && !appState.expandedVolumeIds.includes(appState.activeVolumeId)) { appState.expandedVolumeIds.push(appState.activeVolumeId); saveState(); }
            onEditorInput();
        }
        syncUrlState(); updateSidebar();
    }

    // --- Book Management (UI Updated) ---
    function renderBookList() {
        const list = document.getElementById('book-list');
        list.innerHTML = appState.books.map(b => `
            <div class="bg-white rounded-xl p-6 shadow-sm border border-gray-100 hover:shadow-xl hover:-translate-y-1 transition duration-300 group relative flex flex-col h-64">
                <div onclick="appState.activeBookId=${b.id};switchPage('view-overview')" class="cursor-pointer flex-1 flex flex-col">
                    <div class="flex justify-between items-start mb-4">
                        <h4 class="font-bold text-xl text-gray-900 group-hover:text-orange-600 transition truncate pr-2">${b.title}</h4>
                        <span class="badge bg-gray-100 text-gray-500">${getBookTotalWords(b)}字</span>
                    </div>
                    <div class="flex gap-2 mb-4">
                         <span class="badge bg-orange-50 text-orange-600 border border-orange-100">${b.audience}</span>
                         <span class="badge bg-orange-100 text-orange-700 border border-orange-200">${(b.genre||'').split(' ')[1]||'未分类'}</span>
                    </div>
                    <p class="text-sm text-gray-500 line-clamp-3 leading-relaxed flex-1">${b.synopsis}</p>
                </div>
                <div class="absolute top-4 right-4 opacity-0 group-hover:opacity-100 transition">
                    <button onclick="deleteBook(${b.id}, event)" class="text-gray-300 hover:text-red-500 p-2"><i class="fas fa-trash-alt"></i></button>
                </div>
            </div>`).reverse().join(''); 
        document.getElementById('total-books').innerText = appState.books.length;
    }

    function renderVolumeList() {
        const vList = document.getElementById('volume-list');
        vList.innerHTML = getActiveBook().volumes.map((v, i) => `
            <div class="bg-white p-6 rounded-xl border border-gray-200 shadow-sm hover:shadow-lg transition relative group cursor-pointer hover:border-orange-300" onclick="appState.activeVolumeId=${v.id};switchPage('view-volume')">
                <div class="flex justify-between items-center mb-3">
                    <span class="font-bold text-gray-900 text-lg">第${i+1}卷：${v.title}</span>
                    <button class="text-gray-300 hover:text-red-500 p-1 opacity-0 group-hover:opacity-100 transition" onclick="deleteVolume(${v.id}, event)"><i class="fas fa-trash-alt"></i></button>
                </div>
                <p class="text-xs text-gray-500 line-clamp-3 mb-4 h-10 leading-relaxed">${v.outline || '暂无大纲...'}</p>
                <div class="flex justify-between items-center text-xs text-gray-400 border-t pt-3">
                    <span><i class="fas fa-layer-group mr-1"></i> ${v.chapters.length} 章</span>
                    <span>${getVolumeTotalWords(v)} 字</span>
                </div>
            </div>`).join('');
    }

    function renderChapterList() {
        const v = getActiveBook().volumes.find(v=>v.id===appState.activeVolumeId);
        document.getElementById('chapter-list').innerHTML = v.chapters.map((c, index) => {
            const words = countWords(c.content);
            const status = words > 50 ? `<span class="badge bg-green-50 text-green-600">已写 ${words}字</span>` : `<span class="badge bg-gray-100 text-gray-400">未完成</span>`;
            const isSelected = selectedChapterIds.includes(c.id);
            const inBatchMode = batchDeleteMode || batchGenerateMode;
            const checkbox = inBatchMode ? `<input type="checkbox" ${isSelected ? 'checked' : ''} onclick="toggleChapterSelect(${c.id}, event)" class="mr-3 w-4 h-4 accent-orange-500">` : '';
            const clickAction = inBatchMode ? `toggleChapterSelect(${c.id}, event)` : `appState.currentChapterId=${c.id};openEditor()`;
            const borderClass = isSelected ? (batchDeleteMode ? 'border-red-400 bg-red-50' : 'border-blue-400 bg-blue-50') : 'border-gray-100 hover:border-orange-200';
            return `
            <div class="bg-white p-4 rounded-xl border ${borderClass} hover:shadow-md transition flex justify-between items-center group relative cursor-pointer" onclick="${clickAction}">
                <div class="flex-1 flex items-center justify-between pr-4">
                    <div class="flex items-center gap-3">
                        ${checkbox}
                        <span class="text-gray-400 font-mono text-sm">#${index+1}</span>
                        <span class="font-bold text-gray-800">${c.title}</span>
                    </div>
                    ${status}
                </div>
                ${!inBatchMode ? `
                    <div class="flex gap-2 opacity-0 group-hover:opacity-100 transition">
                        <button onclick="copyChapterForPublish(${c.id}, event)" class="text-blue-500 hover:text-blue-600 p-2" title="复制标题和内容"><i class="fas fa-copy"></i></button>
                        <button onclick="deleteChapter(${c.id}, event)" class="text-gray-300 hover:text-red-500 p-2"><i class="fas fa-trash-alt"></i></button>
                    </div>
                ` : ''}
            </div>`;
        }).join('');
        document.getElementById('chapter-count').innerText = v.chapters.length;
    }
    
    // 复制章节标题和内容（用于发布）
    function copyChapterForPublish(chapterId, event) {
        event.stopPropagation();
        const v = getActiveBook().volumes.find(v => v.id === appState.activeVolumeId);
        const chapter = v.chapters.find(c => c.id === chapterId);
        
        if (!chapter) return;
        
        // 将HTML内容转换为纯文本，保留换行
        let content = chapter.content || '';
        // 将<br>和</p>等标签转换为换行符
        content = content.replace(/<br\s*\/?>/gi, '\n');
        content = content.replace(/<\/p>/gi, '\n');
        content = content.replace(/<p[^>]*>/gi, '');
        // 移除其他HTML标签
        content = content.replace(/<[^>]+>/g, '');
        // 解码HTML实体
        const textarea = document.createElement('textarea');
        textarea.innerHTML = content;
        content = textarea.value;
        // 清理多余的空行（保留段落间的单个空行）
        content = content.replace(/\n{3,}/g, '\n\n').trim();
        
        // 组合标题和内容
        const textToCopy = `${chapter.title}\n\n${content}`;
        
        // 复制到剪贴板
        navigator.clipboard.writeText(textToCopy).then(() => {
            showToast(`已复制 ${chapter.title}`, 'success');
        }).catch(err => {
            showToast('复制失败', 'error');
        });
    }

    // --- Book Settings Logic (UI Updated to Match Create) ---
    function openBookSettings() { 
        const b=getActiveBook(); if(!b)return; 
        const auds=document.getElementsByName('edit-audience'); for(let r of auds)r.checked=(r.value===b.audience); 
        renderGenres('edit'); const trg=b.genre?b.genre.split(' ')[1]||'玄幻':'玄幻'; const grs=document.getElementsByName('edit-genre'); for(let r of grs)r.checked=(r.value===trg); 
        document.getElementById('edit-title').value=b.title; 
        document.getElementById('edit-total-volumes').value=b.totalVolCount||5; document.getElementById('edit-chapters-per-vol').value=b.chaptersPerVol||20; 
        document.getElementById('edit-cheat').value=b.cheat||""; document.getElementById('edit-char').value=b.charInfo||""; 
        document.getElementById('edit-synopsis').value=b.synopsis||""; document.getElementById('edit-system-prompt').value=b.systemPrompt||""; 
        // 初始化字数统计
        document.getElementById('edit-cheat-count').innerText = countWords(b.cheat||"");
        document.getElementById('edit-char-count').innerText = countWords(b.charInfo||"");
        document.getElementById('edit-synopsis-count').innerText = countWords(b.synopsis||"");
        document.getElementById('edit-prompt-count').innerText = countWords(b.systemPrompt||"");
        ['title','cheat','char','synopsis'].forEach(k=>{const s=document.getElementById(`model-select-edit-${k}`);if(s)s.innerHTML=document.getElementById('model-select-create-title').innerHTML;});
        document.getElementById('modal-edit-book').classList.remove('hidden'); 
    }
    function saveBookSettings() { 
        const b=getActiveBook(); 
        b.audience=document.querySelector('input[name="edit-audience"]:checked').value; 
        b.genre=b.audience+" "+document.querySelector('input[name="edit-genre"]:checked').value; 
        b.title=document.getElementById('edit-title').value; b.totalVolCount=document.getElementById('edit-total-volumes').value; b.chaptersPerVol=document.getElementById('edit-chapters-per-vol').value; 
        b.cheat=document.getElementById('edit-cheat').value; b.charInfo=document.getElementById('edit-char').value; b.synopsis=document.getElementById('edit-synopsis').value; b.systemPrompt=document.getElementById('edit-system-prompt').value; 
        saveState(); closeBookSettings(); 
        if(document.getElementById('view-overview').classList.contains('active')) document.getElementById('overview-title').innerText=b.title; showToast("设定已更新", "success"); 
    }
    function closeBookSettings() { document.getElementById('modal-edit-book').classList.add('hidden'); }

    // --- Standard Utils (Copied from v6.19) ---
    function startJsonStream(prompt, mid, type) { jsonTargetType=type; document.getElementById('json-preview-modal').classList.remove('hidden'); const v = document.getElementById('json-stream-area'); v.value = ""; streamBuffer = ""; streamAI(prompt, "只输出纯JSON数组，禁止任何解释、markdown、代码块。格式：[{...}]", mid, (c)=>{streamBuffer+=c; v.value+=c; v.scrollTop=v.scrollHeight}, ()=>{ document.getElementById('stream-status').innerText="完成"; }); }
    function finishJsonGeneration() { try { let jsonStr = document.getElementById('json-stream-area').value; let j = []; const firstBracket = jsonStr.indexOf('['); const lastBracket = jsonStr.lastIndexOf(']'); if (firstBracket !== -1 && lastBracket !== -1 && lastBracket > firstBracket) { let cleanJson = jsonStr.substring(firstBracket, lastBracket + 1); cleanJson = cleanJson.replace(/```json/gi, "").replace(/```/g, "").replace(/，/g, ",").replace(/：/g, ":").replace(/"/g, '"').replace(/"/g, '"').replace(/'/g, "'").replace(/'/g, "'").trim(); cleanJson = cleanJson.replace(/,\s*]/g, ']').replace(/,\s*}/g, '}'); try { j = JSON.parse(cleanJson); } catch(e1) { const items = []; const regex = /\{\s*"title"\s*:\s*"([^"]*?)"\s*,\s*"outline"\s*:\s*"([^"]*?)"\s*\}/g; let match; while ((match = regex.exec(cleanJson)) !== null) { items.push({ title: match[1], outline: match[2] }); } if (items.length > 0) j = items; } } if (j.length === 0) { const textLines = jsonStr.split(/\\n|\n/); textLines.forEach(line => { const chapterMatch = line.match(/第(\d+)章[：:]\s*(.+?)\s*[-–—]\s*(.+)/); if (chapterMatch) { j.push({ title: `第${chapterMatch[1]}章：${chapterMatch[2].trim()}`, outline: chapterMatch[3].trim() }); } else { const simpleMatch = line.match(/第(\d+)章[：:]\s*(.+)/); if (simpleMatch) { j.push({ title: `第${simpleMatch[1]}章`, outline: simpleMatch[2].trim() }); } } }); } if (j.length === 0) { const globalRegex = /第(\d+)章[：:]\s*([^\\n\n第]+?)(?:\s*[-–—]\s*([^\\n\n第]+))?/g; let match; while ((match = globalRegex.exec(jsonStr)) !== null) { j.push({ title: `第${match[1]}章：${(match[2]||'').trim()}`, outline: (match[3] || match[2] || '').trim() }); } } if (j.length === 0) throw new Error("无法解析内容，请检查AI输出格式"); let mappedData = []; j.forEach(item => { const title = item.title || item.chapter_title || "未命名"; const rangeMatch = title.match(/(\d+)\s*[-~至到]\s*(\d+)/); if (jsonTargetType === 'chapter' && rangeMatch) { const start = parseInt(rangeMatch[1]); const end = parseInt(rangeMatch[2]); if (end > start && (end - start) < 100) { for (let k = start; k <= end; k++) { mappedData.push({ title: `第${k}章`, outline: item.outline || item.synopsis || "..." }); } return; } } mappedData.push({ title: title, outline: item.outline || item.synopsis || "..." }); }); if(jsonTargetType==='volume') { if(!getActiveBook().volumes) getActiveBook().volumes=[]; mappedData.forEach((x,i)=>getActiveBook().volumes.push({id:Date.now()+i, title:x.title, outline:x.outline, chapters:[]})); renderVolumeList(); } else { const v=getActiveBook().volumes.find(v=>v.id===appState.activeVolumeId); mappedData.forEach((x,i)=>v.chapters.push({id:Date.now()+i, title:x.title, outline:x.outline, content:''})); renderChapterList(); } saveState(); cancelJson(); updateSidebar(); showToast("成功解析 " + mappedData.length + " 条数据", "success"); } catch(e){ showToast("解析失败: " + e.message, "error"); } }
    function aiGenerateChapters() { const b = getActiveBook(); const v = b.volumes.find(v=>v.id===appState.activeVolumeId); if(!v.outline || v.outline.length < 5) return showToast("本卷大纲为空", "warning"); const targetCount = parseInt(b.chaptersPerVol) || 20; const currentCount = v.chapters.length; const remaining = targetCount - currentCount; if (remaining <= 0) { if(!confirm(`本卷已达标 (${targetCount}章)，是否继续生成？`)) return; } const genCount = remaining > 0 ? remaining : targetCount; const volIndex = b.volumes.findIndex(vol => vol.id === v.id); let prevChaptersTotal = 0; for(let i = 0; i < volIndex; i++) { prevChaptersTotal += b.volumes[i].chapters.length; } const startChapterNum = prevChaptersTotal + currentCount + 1; const endChapterNum = startChapterNum + genCount - 1; const prompt = `规划${genCount}章。书名《${b.title}》卷《${v.title}》大纲：${v.outline}\n本卷已有${currentCount}章，现在规划第${startChapterNum}章到第${endChapterNum}章，共${genCount}章。\n输出JSON：[{"title":"第${startChapterNum}章 章名","outline":"详细大纲"},{"title":"第${startChapterNum+1}章 章名","outline":"详细大纲"}...]，章节编号必须从${startChapterNum}开始连续递增到${endChapterNum}，每章大纲50-100字包含核心冲突、关键情节、人物互动。`; startJsonStream(prompt, document.getElementById('model-select-chapters').value, 'chapter'); }
    function toggleVolumeOutline() { const el = document.getElementById('current-volume-outline'); const btn = document.getElementById('btn-toggle-vol-outline'); if (el.classList.contains('outline-collapsed')) { el.classList.remove('outline-collapsed'); el.classList.add('outline-expanded'); btn.innerHTML = '收起'; } else { el.classList.remove('outline-expanded'); el.classList.add('outline-collapsed'); btn.innerHTML = '展开查看详情'; } }
    let volSaveTimeout; function autoSaveVolumeOutline() { document.getElementById('vol-outline-save-status').classList.remove('opacity-0'); clearTimeout(volSaveTimeout); volSaveTimeout = setTimeout(() => { const b = getActiveBook(); const v = b.volumes.find(vol => vol.id === appState.activeVolumeId); v.outline = document.getElementById('current-volume-outline').value; saveState(); document.getElementById('vol-outline-save-status').classList.add('opacity-0'); }, 800); }
    function countWords(s) { return s ? s.replace(/\s+/g, '').length : 0; }
    function updateWordCount(el, countId) { document.getElementById(countId).innerText = countWords(el.value); }
    function getBookTotalWords(b) { return b.volumes ? b.volumes.reduce((a,v)=>a+getVolumeTotalWords(v),0) : 0; }
    function getVolumeTotalWords(v) { return v.chapters ? v.chapters.reduce((a,c)=>a+countWords(c.content),0) : 0; }
    function getActiveBook() { return appState.books.find(b => b.id === appState.activeBookId); }
    function saveState() { localStorage.setItem('ai_novel_unified_v1', JSON.stringify(appState)); }
    function loadState() {
        const saved = localStorage.getItem('ai_novel_unified_v1');
        try {
            if (saved) appState = JSON.parse(saved);
            else {
                for (const key of ['ai_novel_pc_v6_21', 'ai_novel_pc_v6_19', 'ai_novel_v6_17']) {
                    const raw = localStorage.getItem(key);
                    if (!raw) continue;
                    const old = JSON.parse(raw);
                    for (const field of ['books', 'models']) {
                        for (const item of old[field] || []) {
                            if (appState[field].some(existing => JSON.stringify(existing) === JSON.stringify(item))) continue;
                            const copy = JSON.parse(JSON.stringify(item));
                            if (appState[field].some(existing => existing.id === copy.id)) {
                                copy.id = field === 'books' ? Date.now() + appState.books.length : 'm_' + Date.now() + '_' + appState.models.length;
                            }
                            appState[field].push(copy);
                        }
                    }
                    // Prefer v6.21 over its older PC snapshot.
                    if (key === 'ai_novel_pc_v6_21') break;
                }
                const mobileRaw = localStorage.getItem('ai_novel_v6_17');
                if (mobileRaw && localStorage.getItem('ai_novel_pc_v6_21')) {
                    const mobile = JSON.parse(mobileRaw);
                    for (const field of ['books', 'models']) for (const item of mobile[field] || []) {
                        if (appState[field].some(existing => JSON.stringify(existing) === JSON.stringify(item))) continue;
                        const copy = JSON.parse(JSON.stringify(item));
                        if (appState[field].some(existing => existing.id === copy.id)) copy.id = field === 'books' ? Date.now() + appState.books.length : 'm_' + Date.now() + '_' + appState.models.length;
                        appState[field].push(copy);
                    }
                }
                saveState();
            }
        } catch (error) { console.error('读取小说数据失败，原始数据已保留', error); showToast('读取数据失败，请先备份浏览器原始数据', 'error'); }
        appState.models ||= []; appState.books ||= []; appState.expandedVolumeIds ||= [];
    }
    async function streamAI(prompt, systemPrompt, modelId, onChunk, onDone) { const m = appState.models.find(x => x.id === modelId); if(!m) return showToast("请在设置中配置模型", "warning"); document.getElementById('stream-overlay').classList.remove('hidden'); abortController = new AbortController(); try { const res = await fetch(`${m.url.replace(/\/$/, "")}/chat/completions`, { method:'POST', headers:{'Content-Type':'application/json','Authorization':`Bearer ${m.key}`}, body:JSON.stringify({model:m.modelName, messages:[{role:"system",content:systemPrompt},{role:"user",content:prompt}], temperature:0.7, stream:true}), signal:abortController.signal }); if(!res.ok) throw new Error('AI 请求失败：' + res.status); const reader = res.body.getReader(); const decoder = new TextDecoder(); let fullText=""; let streamDone=false; let pending=""; while(true) { const {done, value} = await reader.read(); if(done) break; pending += decoder.decode(value, {stream:true}); const lines = pending.split('\n'); pending = lines.pop(); for(const line of lines) { if(line.startsWith('data: ')) { const jsonStr = line.slice(6); if(jsonStr.trim()==='[DONE]') { streamDone=true; break; } try { const t = JSON.parse(jsonStr).choices[0].delta.content||""; fullText+=t; onChunk(t, fullText); } catch(e){ console.error('AI 流式数据解析失败', e); } } } if(streamDone) break; } if(onDone) onDone(fullText); } catch(e){ if(e.name!=='AbortError') showToast(e.message, "error"); } finally { if(!isGenerating) document.getElementById('stream-overlay').classList.add('hidden'); abortController=null; } }
    function stopStream() { if(abortController) abortController.abort(); }
    function aiHelp(field, context) { let selectId = context === 'create' ? `model-select-create-${field}` : `model-select-edit-${field}`; let targetId = context === 'create' ? `create-${field}` : `edit-${field}`; const titleVal = document.getElementById(`${context}-title`).value; const aud = document.querySelector(`input[name="${context}-audience"]:checked`).value; const gen = document.querySelector(`input[name="${context}-genre"]:checked`)?.value || '未分类'; let prompt = ""; const sys = "直接输出内容，禁止开场白、解释、总结、markdown格式。"; if(field === 'title') prompt = `生成书名。受众：${aud}，类型：${gen}。只输出书名本身。`; else if (field === 'cheat') prompt = `设计金手指。书名：${titleVal}，类型：${aud} ${gen}。50字内，只输出金手指内容。`; else if (field === 'char') prompt = `生成主角人设。书名：${titleVal}。100字左右，只输出人设内容。`; else if (field === 'synopsis') prompt = `写简介。书名：${titleVal}，类型：${aud} ${gen}。200字，只输出简介内容。`; const target = document.getElementById(targetId); target.value = ""; streamAI(prompt, sys, document.getElementById(selectId).value, (c) => target.value += c); }
    function aiGenerateTotalOutline() { const b = getActiveBook(); const el = document.getElementById('total-outline-input'); el.value = ""; const volCount = b.totalVolCount || 5; const chPerVol = b.chaptersPerVol || 20; const p = `《${b.title}》
简介：${b.synopsis}
金手指：${b.cheat}
主角：${b.charInfo}

要求：${volCount}卷，每卷${chPerVol}章

格式：
第一卷：卷名
（本卷主线）
第1章：章名 - 剧情
第2章：章名 - 剧情
...共${chPerVol}章

第二卷：卷名
...

写满${volCount}卷，每卷${chPerVol}章。`; streamAI(p, "直接输出大纲内容，禁止任何开场白、解释、总结。严格按格式输出，不遗漏任何一卷一章。", document.getElementById('model-select-total').value, (c)=>el.value+=c, ()=>saveTotalOutline()); }
    function saveTotalOutline() { getActiveBook().totalOutline = document.getElementById('total-outline-input').value; saveState(); }
    function aiGenerateVolumes() { const o=document.getElementById('total-outline-input').value; if(!o) return showToast("请先写大纲", "warning"); startJsonStream(`拆解分卷。大纲：${o}\n输出JSON：[{"title":"卷名","outline":"大纲"}]`, document.getElementById('model-select-volumes').value, 'volume'); }
    function aiAddNextVolume() { const currentOutline = document.getElementById('total-outline-input').value; const b = getActiveBook(); if(!currentOutline) return showToast("请先填写总大纲", "warning"); const prevVolumes = b.volumes.map(v => v.title).join('\n'); const prompt = `续写下一卷。总大纲：${currentOutline}\n已有卷：${prevVolumes}\n输出JSON：[{"title":"卷名","outline":"大纲"}]`; startJsonStream(prompt, document.getElementById('model-select-volumes').value, 'volume'); }
    function parseChaptersFromOutline() {
        const b = getActiveBook();
        const v = b.volumes.find(v => v.id === appState.activeVolumeId);
        if(!v.outline || v.outline.length < 10) return showToast("本卷大纲为空，请先填写大纲", "warning");
        
        const lines = v.outline.split('\n');
        const chapters = [];
        
        for(const line of lines) {
            const match = line.match(/第(\d+)章[：:\s]+(.+?)\s*[-–—]\s*(.+)/);
            if(match) {
                chapters.push({ title: `第${match[1]}章：${match[2].trim()}`, outline: match[3].trim() });
                continue;
            }
            const match2 = line.match(/第(\d+)章[：:\s]+(.+)/);
            if(match2 && !match) {
                chapters.push({ title: `第${match2[1]}章：${match2[2].trim()}`, outline: '' });
            }
        }
        
        if(chapters.length === 0) {
            return showToast("未能从大纲中解析出章节，请检查格式", "error");
        }
        
        if(!confirm(`从大纲中解析出 ${chapters.length} 章，是否导入？\n\n前3章预览：\n${chapters.slice(0,3).map(c=>c.title).join('\n')}`)) return;
        
        chapters.forEach((c, i) => {
            v.chapters.push({ id: Date.now() + i, title: c.title, outline: c.outline, content: '' });
        });
        
        saveState();
        renderChapterList();
        showToast(`成功导入 ${chapters.length} 章`, "success");
    }
    function aiAddNextChapter() { const b = getActiveBook(); const v = b.volumes.find(v => v.id === appState.activeVolumeId); const volIndex = b.volumes.findIndex(vol => vol.id === v.id); let prevChaptersTotal = 0; for(let i = 0; i < volIndex; i++) { prevChaptersTotal += b.volumes[i].chapters.length; } const nextChapterNum = prevChaptersTotal + v.chapters.length + 1; const prevChapters = v.chapters.slice(-3).map(c => c.title).join('\n'); const prompt = `规划下一章（第${nextChapterNum}章）。书名《${b.title}》卷《${v.title}》\n卷大纲：${v.outline}\n最近章节：${prevChapters}\n输出JSON：[{"title":"第${nextChapterNum}章 章名","outline":"大纲"}]`; startJsonStream(prompt, document.getElementById('model-select-chapters').value, 'chapter'); }
    function aiWriteContent() { const b = getActiveBook(); const v = b.volumes.find(x=>x.id===appState.activeVolumeId); const c = v.chapters.find(x=>x.id===appState.currentChapterId); const ed = document.getElementById('editor-content'); const wordGoal = parseInt(document.getElementById('input-word-goal').value) || 2500; const chapterIndex = v.chapters.findIndex(x=>x.id===appState.currentChapterId); let prevContext = ''; for(let i = Math.max(0, chapterIndex - 3); i < chapterIndex; i++) { const prevChapter = v.chapters[i]; if(prevChapter.content && prevChapter.content.length > 0) { prevContext += `【${prevChapter.title}片段】${prevChapter.content.slice(-800)}\n\n`; } } const currentWords = ed.innerText.length; const remainingWords = Math.max(wordGoal - currentWords, 500); const sys = `你是专业网文作家，续写小说正文。\n\n【作品信息】\n书名：${b.title}\n类型：${b.genre}\n金手指：${b.cheat}\n主角：${b.charInfo}\n风格：${b.systemPrompt}\n本卷大纲：${v.outline}\n本章大纲：${c.outline}\n\n【字数控制】\n当前章节已有${currentWords}字，目标总字数${wordGoal}字。\n本次续写${remainingWords}字左右（允许±10%浮动）。\n写到${remainingWords}字附近找个合适的停顿点结束。\n\n【写作要求】\n1. 直接续写，禁止开场白、解释、总结、markdown\n2. 保持人物名称一致，不要改前文已有的人名绰号\n3. 细腻描写，对话、心理、动作、环境结合\n4. 控制节奏，不要为了凑字数而啰嗦，也不要为了省字数而跳跃`; let usr = ''; if(prevContext) { usr += `前文回顾：\n${prevContext}\n`; } usr += `当前章节正文：\n${ed.innerText.slice(-500)}\n\n（直接续写，不要重复，保持人物名称一致）`; const sp = document.createElement('span'); sp.className="typing-cursor"; ed.appendChild(sp); streamAI(usr, sys, document.getElementById('model-select-writer').value, (c)=>{ sp.innerHTML = (sp.innerText + c).replace(/\n/g,'<br>'); document.getElementById('editor-content').scrollTop = document.getElementById('editor-content').scrollHeight; onEditorInput(); }, ()=>{ sp.classList.remove('typing-cursor'); autoSaveContent(); }); }
    function deleteBook(id, e) { e.stopPropagation(); if(confirm("删除？")) { appState.books=appState.books.filter(b=>b.id!==id); if(appState.activeBookId==id) appState.activeBookId=null; saveState(); renderBookList(); updateSidebar(); } }
    function deleteVolume(id, e) { e.stopPropagation(); if(confirm("删除？")) { const b=getActiveBook(); b.volumes=b.volumes.filter(v=>v.id!==id); if(appState.activeVolumeId==id) appState.activeVolumeId=null; saveState(); renderVolumeList(); updateSidebar(); } }
    function deleteChapter(id, e) { e.stopPropagation(); if(confirm("删除？")) { const v=getActiveBook().volumes.find(x=>x.id===appState.activeVolumeId); v.chapters=v.chapters.filter(c=>c.id!==id); if(appState.currentChapterId==id) appState.currentChapterId=null; saveState(); renderChapterList(); updateSidebar(); } }
    
    // 批量删除功能
    let batchDeleteMode = false;
    let batchGenerateMode = false;
    let selectedChapterIds = [];
    let isGenerating = false;
    let generateCancelled = false;
    
    function toggleBatchDeleteMode() {
        batchDeleteMode = !batchDeleteMode;
        if (batchGenerateMode) toggleBatchGenerateMode(); // 关闭生成模式
        selectedChapterIds = [];
        document.getElementById('batch-delete-bar').classList.toggle('hidden', !batchDeleteMode);
        document.getElementById('btn-batch-delete').classList.toggle('hidden', batchDeleteMode);
        document.getElementById('btn-batch-generate').classList.toggle('hidden', batchDeleteMode);
        renderChapterList();
    }
    
    function toggleBatchGenerateMode() {
        batchGenerateMode = !batchGenerateMode;
        if (batchDeleteMode) toggleBatchDeleteMode(); // 关闭删除模式
        selectedChapterIds = [];
        document.getElementById('batch-generate-bar').classList.toggle('hidden', !batchGenerateMode);
        document.getElementById('btn-batch-generate').classList.toggle('hidden', batchGenerateMode);
        document.getElementById('btn-batch-delete').classList.toggle('hidden', batchGenerateMode);
        if (batchGenerateMode) {
            document.getElementById('selected-generate-count').innerText = selectedChapterIds.length;
        }
        renderChapterList();
    }
    
    function cancelBatchDelete() { toggleBatchDeleteMode(); }
    function cancelBatchGenerate() { 
        if (isGenerating) {
            generateCancelled = true;
        }
        toggleBatchGenerateMode(); 
    }
    
    function toggleChapterSelect(id, e) {
        e.stopPropagation();
        if (selectedChapterIds.includes(id)) {
            selectedChapterIds = selectedChapterIds.filter(x => x !== id);
        } else {
            selectedChapterIds.push(id);
        }
        if (batchDeleteMode) {
            document.getElementById('selected-count').innerText = selectedChapterIds.length;
        } else if (batchGenerateMode) {
            document.getElementById('selected-generate-count').innerText = selectedChapterIds.length;
        }
        renderChapterList();
    }
    
    function selectAllChapters() {
        const v = getActiveBook().volumes.find(x => x.id === appState.activeVolumeId);
        selectedChapterIds = v.chapters.map(c => c.id);
        if (batchDeleteMode) {
            document.getElementById('selected-count').innerText = selectedChapterIds.length;
        } else if (batchGenerateMode) {
            document.getElementById('selected-generate-count').innerText = selectedChapterIds.length;
        }
        renderChapterList();
    }
    
    function confirmBatchDelete() {
        if (selectedChapterIds.length === 0) return showToast("请先选择章节", "warning");
        if (!confirm(`确定删除 ${selectedChapterIds.length} 章？`)) return;
        const v = getActiveBook().volumes.find(x => x.id === appState.activeVolumeId);
        v.chapters = v.chapters.filter(c => !selectedChapterIds.includes(c.id));
        saveState();
        toggleBatchDeleteMode();
        updateSidebar();
    }
    
    // 批量生成功能
    async function startBatchGenerate() {
        if (selectedChapterIds.length === 0) return showToast("请先选择章节", "warning");
        
        const b = getActiveBook();
        const v = b.volumes.find(x => x.id === appState.activeVolumeId);
        const wordGoal = parseInt(document.getElementById('batch-word-goal').value) || 2500;
        const modelId = document.getElementById('model-select-chapters').value;
        
        if (!modelId || appState.models.length === 0) {
            return showToast("请先配置 AI 模型", "warning");
        }
        
        if (!confirm(`确定生成 ${selectedChapterIds.length} 章内容？\n\n每章目标字数: ${wordGoal} 字\n将按章节顺序依次生成，每章生成完成后自动保存。`)) return;
        
        // 按章节顺序排序（根据章节在列表中的位置）
        const sortedChapterIds = v.chapters
            .filter(c => selectedChapterIds.includes(c.id))
            .map(c => c.id);
        
        isGenerating = true;
        generateCancelled = false;
        
        // 隐藏批量生成栏，显示进度
        document.getElementById('batch-generate-bar').classList.add('hidden');
        const progressBar = document.createElement('div');
        progressBar.id = 'generate-progress-bar';
        progressBar.className = 'bg-blue-50 border border-blue-200 rounded-lg p-4 mb-4';
        progressBar.innerHTML = `
            <div class="flex justify-between items-center mb-2">
                <span class="text-sm font-bold text-blue-600">批量生成进度</span>
                <button onclick="cancelGeneration()" class="text-xs text-white bg-red-500 px-3 py-1.5 rounded hover:bg-red-600">取消生成</button>
            </div>
            <div class="text-sm text-gray-600 mb-2">
                正在生成: <span id="current-chapter-title" class="font-bold"></span>
            </div>
            <div class="text-xs text-gray-500">
                进度: <span id="generate-progress">0</span> / ${sortedChapterIds.length}
            </div>
            <div class="w-full bg-gray-200 rounded-full h-2 mt-2">
                <div id="generate-progress-fill" class="bg-blue-500 h-2 rounded-full transition-all" style="width: 0%"></div>
            </div>
        `;
        document.getElementById('chapter-header-sticky').appendChild(progressBar);
        
        // 依次生成每一章
        for (let i = 0; i < sortedChapterIds.length; i++) {
            console.log(`\n========== 开始处理第 ${i + 1}/${sortedChapterIds.length} 章 ==========`);
            
            if (generateCancelled) {
                console.log('用户取消了批量生成');
                break;
            }
            
            const chapterId = sortedChapterIds[i];
            const chapter = v.chapters.find(c => c.id === chapterId);
            const chapterIndex = v.chapters.findIndex(c => c.id === chapterId);
            
            console.log(`章节ID: ${chapterId}, 标题: ${chapter.title}, 索引: ${chapterIndex}`);
            
            // 更新进度
            document.getElementById('current-chapter-title').innerText = chapter.title;
            document.getElementById('generate-progress').innerText = i + 1;
            const progress = ((i + 1) / sortedChapterIds.length * 100).toFixed(0);
            document.getElementById('generate-progress-fill').style.width = progress + '%';
            
            // 生成章节内容
            console.log('调用 generateChapterContent...');
            await generateChapterContent(b, v, chapter, chapterIndex, wordGoal, modelId);
            console.log('generateChapterContent 返回，准备保存');
            
            // 保存
            saveState();
            console.log('保存完成，准备下一章');
        }
        
        console.log('\n========== 批量生成循环结束 ==========');
        
        // 完成
        isGenerating = false;
        document.getElementById('stream-overlay').classList.add('hidden');
        document.getElementById('generate-progress-bar')?.remove();
        
        const completedCount = sortedChapterIds.findIndex((id, idx) => {
            if (generateCancelled && idx > 0) return true;
            return false;
        });
        const actualCompleted = generateCancelled ? completedCount : sortedChapterIds.length;
        
        if (generateCancelled) {
            showToast(`已取消，成功生成 ${actualCompleted} 章`, "info");
        } else {
            showToast(`批量生成完成！共生成 ${sortedChapterIds.length} 章`, "success");
        }
        
        toggleBatchGenerateMode();
        renderChapterList();
    }
    
    function cancelGeneration() {
        generateCancelled = true;
        isGenerating = false;
        
        // 停止当前的 AI 流式生成
        stopStream();
        
        // 隐藏 loading 遮罩
        document.getElementById('stream-overlay').classList.add('hidden');
        
        // 立即清理进度条
        const progressBar = document.getElementById('generate-progress-bar');
        if (progressBar) {
            progressBar.remove();
        }
        
        // 退出批量生成模式
        if (batchGenerateMode) {
            toggleBatchGenerateMode();
        }
        
        renderChapterList();
        console.log('✋ 用户主动取消批量生成');
    }
    
    async function generateChapterContent(b, v, chapter, chapterIndex, wordGoal, modelId) {
        return new Promise((resolve, reject) => {
            console.log(`开始生成章节: ${chapter.title}`);
            
            // 如果已经取消，立即返回
            if (generateCancelled) {
                console.log('⚠️ 检测到取消标志，跳过生成');
                resolve();
                return;
            }
            
            // 设置超时（5分钟）
            const timeout = setTimeout(() => {
                console.log(`⏰ 章节 ${chapter.title} 总超时（5分钟），强制继续`);
                clearInterval(checkInterval);
                resolve();
            }, 300000);
            
            // 获取前3章内容作为上下文
            let prevContext = '';
            for (let i = Math.max(0, chapterIndex - 3); i < chapterIndex; i++) {
                const prevChapter = v.chapters[i];
                if (prevChapter.content && prevChapter.content.length > 0) {
                    prevContext += `【${prevChapter.title}片段】${prevChapter.content.slice(-800)}\n\n`;
                }
            }
            
            const currentWords = chapter.content ? chapter.content.length : 0;
            const remainingWords = Math.max(wordGoal - currentWords, 500);
            
            const sys = `你是专业网文作家，续写小说正文。

【作品信息】
书名：${b.title}
类型：${b.genre}
金手指：${b.cheat}
主角：${b.charInfo}
风格：${b.systemPrompt}
本卷大纲：${v.outline}
本章大纲：${chapter.outline}

【字数控制 - 严格遵守】
当前章节已有${currentWords}字，目标总字数${wordGoal}字。
本次续写${remainingWords}字（严格控制在${Math.floor(remainingWords * 0.9)}-${Math.ceil(remainingWords * 1.1)}字之间）。
写到${remainingWords}字左右必须找个合适的停顿点结束，不要超出范围。

【写作要求】
1. 直接续写，禁止开场白、解释、总结、markdown
2. 保持人物名称一致，不要改前文已有的人名绰号
3. 细腻描写，对话、心理、动作、环境结合
4. 控制节奏，不要为了凑字数而啰嗦
5. 严格控制字数，写到目标字数附近立即结束，不要继续写下去`;
            
            let usr = '';
            if (prevContext) {
                usr += `前文回顾：\n${prevContext}\n`;
            }
            const currentText = chapter.content || '';
            usr += `当前章节正文：\n${currentText.slice(-500)}\n\n（直接续写，不要重复，保持人物名称一致）`;
            
            let generatedContent = '';
            let lastUpdateTime = Date.now();
            let resolved = false;
            
            const doResolve = (content, reason) => {
                if (resolved) {
                    console.log(`⚠️ 章节 ${chapter.title} 已经 resolved，忽略重复调用`);
                    return;
                }
                resolved = true;
                clearTimeout(timeout);
                clearInterval(checkInterval);
                
                if (content && !generateCancelled) {
                    chapter.content = (chapter.content || '') + content.replace(/\n/g, '<br>');
                }
                console.log(`✅ 章节 ${chapter.title} ${reason}，字数: ${chapter.content.length}`);
                resolve();
            };
            
            streamAI(usr, sys, modelId, (chunk) => {
                // 检查是否取消
                if (generateCancelled) {
                    console.log('⚠️ 生成过程中检测到取消');
                    doResolve(generatedContent, '用户取消');
                    return;
                }
                generatedContent += chunk;
                lastUpdateTime = Date.now();
            }, (fullText) => {
                doResolve(fullText || generatedContent, '生成完成');
            });
            
            // 检测生成是否卡住（30秒没有新内容）
            const checkInterval = setInterval(() => {
                // 检查是否取消
                if (generateCancelled) {
                    console.log('⚠️ 定时检查中检测到取消');
                    doResolve(generatedContent, '用户取消');
                    return;
                }
                
                const timeSinceLastUpdate = Date.now() - lastUpdateTime;
                if (timeSinceLastUpdate > 30000) {
                    console.log(`⏱️ 章节 ${chapter.title} 30秒无响应，当前内容: ${generatedContent.length}字`);
                    doResolve(generatedContent, '生成超时但有内容');
                }
            }, 5000);
        });
    }
    
    function renderGenres(ctx='create') { document.getElementById(`${ctx}-genre-container`).innerHTML = genres.map(g => `<label class="tag-radio-label"><input type="radio" name="${ctx}-genre" value="${g}" ${g==='玄幻'?'checked':''} class="hidden"> ${g}</label>`).join(''); }
    function initModelSelects() { ['create-title','create-cheat','create-char','create-synopsis','total','volumes','chapters','writer'].forEach(k => fillSelect(`model-select-${k}`)); fillSelect('model-select-edit-generic'); }
    function fillSelect(id) { const e=document.getElementById(id); if(!e)return; e.innerHTML=appState.models.length?'':'<option>请配置模型</option>'; appState.models.forEach(m=>{const o=document.createElement('option');o.value=m.id;o.text=m.name;e.appendChild(o)}); }
    function addVolume() { getActiveBook().volumes.push({id:Date.now(), title:'新卷', outline:'', chapters:[]}); saveState(); renderVolumeList(); }
    function addChapter() { getActiveBook().volumes.find(v=>v.id===appState.activeVolumeId).chapters.push({id:Date.now(), title:'新章', outline:'', content:''}); saveState(); renderChapterList(); }
    function saveAndExitEditor() { autoSaveContent(); switchPage('view-volume'); }
    function autoSaveContent() { getActiveBook().volumes.find(v=>v.id===appState.activeVolumeId).chapters.find(c=>c.id===appState.currentChapterId).content = document.getElementById('editor-content').innerHTML; saveState(); }
    function saveCurrentOutline() { getActiveBook().volumes.find(v=>v.id===appState.activeVolumeId).chapters.find(c=>c.id===appState.currentChapterId).outline = document.getElementById('editor-outline-view').value; saveState(); showToast("大纲已更新", "success"); }
    function onEditorInput() { autoSaveContent(); document.getElementById('editor-word-count').innerText = countWords(document.getElementById('editor-content').innerText); }
    function copyContent() { navigator.clipboard.writeText(document.getElementById('editor-content').innerText).then(()=>showToast("已复制到剪贴板", "success")); }
    function cancelJson() { document.getElementById('json-preview-modal').classList.add('hidden'); }
    function openSettings() { document.getElementById('modal-settings').classList.remove('hidden'); renderModelList(); }
    function closeSettings() { document.getElementById('modal-settings').classList.add('hidden'); initModelSelects(); }
    function renderModelList() { document.getElementById('model-list').innerHTML = appState.models.map(m=>`<div class="bg-white p-3 rounded-lg border border-gray-200 mb-2"><div class="flex justify-between items-center mb-2"><span class="font-bold text-sm">${m.name}</span><div class="flex gap-2"><button onclick="copyModel('${m.id}')" class="text-xs text-orange-500 hover:text-orange-700">复制</button><button onclick="deleteModel('${m.id}')" class="text-xs text-red-500 hover:text-red-700">删除</button></div></div><div class="grid grid-cols-2 gap-2 text-xs"><input class="border p-1.5 rounded col-span-2" value="${m.name}" onchange="updateModel('${m.id}','name',this.value)" placeholder="名称"><input type="password" class="border p-1.5 rounded col-span-2" value="${m.key}" onchange="updateModel('${m.id}','key',this.value)" placeholder="API Key"><input class="border p-1.5 rounded" value="${m.url}" onchange="updateModel('${m.id}','url',this.value)" placeholder="API地址"><input class="border p-1.5 rounded" value="${m.modelName}" onchange="updateModel('${m.id}','modelName',this.value)" placeholder="模型ID"></div></div>`).join(''); }
    function updateModel(id, field, value) { const m = appState.models.find(x=>x.id===id); if(m) { m[field] = value; saveState(); } }
    function copyModel(id) { const m = appState.models.find(x=>x.id===id); if(m) { appState.models.push({id:'m_'+Date.now(), name:m.name+'_copy', key:m.key, url:m.url, modelName:m.modelName}); saveState(); renderModelList(); } }
    function saveModelConfig() { const n=document.getElementById('setting-name').value, k=document.getElementById('setting-key').value, u=document.getElementById('setting-url').value, m=document.getElementById('setting-model').value; if(n&&k){ appState.models.push({id:'m_'+Date.now(), name:n, key:k, url:u||'https://api.openai.com/v1', modelName:m||'gpt-4o-mini'}); saveState(); renderModelList(); document.getElementById('setting-name').value=''; document.getElementById('setting-key').value=''; document.getElementById('setting-url').value=''; document.getElementById('setting-model').value=''; showToast("模型已添加", "success"); } else { showToast("请填写名称和API Key", "warning"); } }
    function deleteModel(id) { if(confirm("删除模型？")) { appState.models=appState.models.filter(m=>m.id!==id); saveState(); renderModelList(); } }
    function exportData() { const blob = new Blob([JSON.stringify(appState)], {type: "application/json"}); const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `novel_pc_backup_${Date.now()}.json`; a.click(); }
    function triggerImport() { document.getElementById('import-file').click(); }
    function handleFileImport(e) { const r = new FileReader(); r.onload = (ev) => { try { appState = JSON.parse(ev.target.result); saveState(); location.reload(); } catch(err){showToast("导入失败", "error");} }; r.readAsText(e.target.files[0]); }
    function submitCreation() { const title=document.getElementById('create-title').value.trim(); const cheat=document.getElementById('create-cheat').value.trim(); const charInfo=document.getElementById('create-char').value.trim(); const synopsis=document.getElementById('create-synopsis').value.trim(); const sysPrompt=document.getElementById('create-system-prompt').value.trim(); const volCount=document.getElementById('create-total-volumes').value||5; const chPerVol=document.getElementById('create-chapters-per-vol').value||20; if(!title||!synopsis) return showToast("请填写书名和简介", "warning"); const newBook={id:Date.now(), title, cheat, charInfo, synopsis, systemPrompt:sysPrompt, totalVolCount:volCount, chaptersPerVol:chPerVol, genre:document.querySelector('input[name="create-audience"]:checked').value+" "+(document.querySelector('input[name="create-genre"]:checked')?.value||""), audience:document.querySelector('input[name="create-audience"]:checked').value, totalOutline:'', volumes:[]}; appState.books.push(newBook); appState.activeBookId=newBook.id; saveState(); switchPage('view-overview'); }
    function startNewBook() { ['create-title','create-cheat','create-char','create-synopsis','create-system-prompt'].forEach(id=>document.getElementById(id).value=''); switchPage('view-create'); }
