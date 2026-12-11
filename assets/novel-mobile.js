// 手机导航组件：页面变化时同步选中态，复用现有页面与业务状态。
const mobileNavigation = document.querySelector('.mobile-tabbar');
const mobilePageObserver = new MutationObserver(() => {
    const page = document.querySelector('.page-view.active');
    const activeTab = page?.id === 'view-create' ? 'create' : page?.id === 'view-home' ? 'home' : 'directory';
    mobileNavigation.querySelectorAll('[data-mobile-tab]').forEach(button => {
        const active = button.dataset.mobileTab === activeTab;
        button.classList.toggle('is-active', active);
        if (active) button.setAttribute('aria-current', 'page');
        else button.removeAttribute('aria-current');
    });
});
document.querySelectorAll('.page-view').forEach(page => mobilePageObserver.observe(page, { attributes: true, attributeFilter: ['class'] }));
mobileNavigation.querySelector('[data-mobile-tab="home"]').classList.add('is-active');
