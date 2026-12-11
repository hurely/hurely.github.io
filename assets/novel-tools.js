// AI 文本处理组件：生成结果先预览，确认后才替换原文。
let promptRange = null;
let promptOriginalHTML = '';
const promptTemplates = {
    polish: '润色文字，保持原意和文风，让语言更流畅。',
    expand: '扩写环境、动作和表情细节，让场景更生动。',
    simplify: '去除冗余表达，保留核心内容，精简文字。',
    dialogue: '增加人物对话，通过对话推进情节和人物关系。',
    emotion: '强化情感表达，深入刻画人物内心活动。',
    action: '增加动作描写，通过动作展现人物状态和情节发展。'
};
function showCustomPromptModal() {
    if (abortController || isGenerating) return showToast('请先等待当前生成结束', 'warning');
    const editor = document.getElementById('editor-content');
    const selection = window.getSelection();
    promptRange = null;
    if (selection.rangeCount && !selection.isCollapsed) {
        const range = selection.getRangeAt(0);
        if (editor.contains(range.startContainer) && editor.contains(range.endContainer)) promptRange = range.cloneRange();
    }
    promptOriginalHTML = editor.innerHTML;
    document.getElementById('prompt-result').textContent = '';
    document.getElementById('prompt-apply').disabled = true;
    document.getElementById('prompt-scope').textContent = promptRange ? '处理范围：选中文字' : '处理范围：整章正文';
    document.getElementById('custom-prompt-modal').classList.remove('hidden');
}
function closeCustomPromptModal() {
    if (abortController) return showToast('请先停止或等待生成结束', 'warning');
    document.getElementById('custom-prompt-modal').classList.add('hidden');
}
function setPromptTemplate(type) { document.getElementById('custom-prompt-input').value = promptTemplates[type]; }
async function executeCustomPrompt() {
    if (abortController || isGenerating) return showToast('请先等待当前生成结束', 'warning');
    const instruction = document.getElementById('custom-prompt-input').value.trim();
    const editor = document.getElementById('editor-content');
    const source = promptRange ? promptRange.toString() : editor.innerText;
    if (!instruction || !source.trim()) return showToast('请填写指令和需要处理的正文', 'warning');
    const result = document.getElementById('prompt-result');
    result.textContent = '';
    document.getElementById('prompt-apply').disabled = true;
    await streamAI('【原文】\n' + source, '你是小说文字编辑。' + instruction + '\n直接输出处理后的正文，保留人物设定，不要解释或 Markdown。', document.getElementById('model-select-writer').value, (chunk, full) => { result.textContent = full; }, () => {
        document.getElementById('prompt-apply').disabled = !result.textContent.trim();
    });
}
const promptBody = document.querySelector('#custom-prompt-modal .p-4.flex-1');
promptBody.insertAdjacentHTML('beforeend', '<p id="prompt-scope" class="text-xs text-orange-600 mb-2"></p><pre id="prompt-result" class="whitespace-pre-wrap text-sm bg-gray-50 rounded p-3 max-h-60 overflow-y-auto"></pre><button type="button" id="prompt-apply" disabled class="w-full mt-3 py-3 rounded bg-orange-500 text-white disabled:opacity-40">确认替换原文</button>');
document.getElementById('prompt-apply').onclick = () => {
    const editor = document.getElementById('editor-content');
    if (editor.innerHTML !== promptOriginalHTML) return showToast('原文已变化，请重新打开处理窗口', 'warning');
    const result = document.getElementById('prompt-result').textContent;
    if (!result.trim()) return;
    const fragment = document.createDocumentFragment();
    result.split('\n').forEach((line, index) => { if (index) fragment.appendChild(document.createElement('br')); fragment.appendChild(document.createTextNode(line)); });
    if (promptRange) { promptRange.deleteContents(); promptRange.insertNode(fragment); }
    else editor.replaceChildren(fragment);
    onEditorInput();
    closeCustomPromptModal();
    showToast('正文已更新', 'success');
};
document.addEventListener('keydown', event => {
    if (event.key === 'Escape') { document.body.classList.remove('directory-open', 'tools-open'); closeCustomPromptModal(); }
});
