
let tooltipState = $state({
    visible: false,
    x: 0,
    y: 0,
    content: ''
});
let hideTimer;

export const tooltipStore = {
    get state() { return tooltipState; },
    show(x, y, content) {
        clearTimeout(hideTimer);
        tooltipState.visible = true;
        tooltipState.x = x;
        tooltipState.y = y;
        tooltipState.content = content;
    },
    hide() {
        clearTimeout(hideTimer);
        tooltipState.visible = false;
    },
    hideSoon() {
        clearTimeout(hideTimer);
        hideTimer = setTimeout(() => { tooltipState.visible = false; }, 150);
    },
    cancelHide() {
        clearTimeout(hideTimer);
    },
    move(x, y) {
        tooltipState.x = x;
        tooltipState.y = y;
    }
};
