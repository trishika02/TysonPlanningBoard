
<script>
    import { tooltipStore } from '$lib/stores/tooltipStore.svelte.js';

    let { visible, x, y, content } = $derived(tooltipStore.state);
    let viewportWidth = $state(0);
    let viewportHeight = $state(0);
    let scrollX = $state(0);
    let scrollY = $state(0);
    let width = $state(0);
    let height = $state(0);
    let left = $derived(Math.max(8, Math.min(x - scrollX + 10, viewportWidth - width - 8)));
    let top = $derived(Math.max(8, Math.min(
        y - scrollY + 10 + height <= viewportHeight - 8 ? y - scrollY + 10 : y - scrollY - height - 10,
        viewportHeight - height - 8
    )));
</script>

<svelte:window bind:innerWidth={viewportWidth} bind:innerHeight={viewportHeight} bind:scrollX bind:scrollY />

{#if visible}
    <!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
    <div 
        id="tooltip" 
        bind:offsetWidth={width}
        bind:offsetHeight={height}
        class="fixed z-50 px-3 py-2 text-sm font-medium text-white bg-gray-900 rounded-lg shadow-sm"
        style="left: {left}px; top: {top}px; max-width: calc(100vw - 16px); max-height: calc(100dvh - 16px); overflow: auto; overflow-wrap: anywhere; visibility: {width && height ? 'visible' : 'hidden'};"
        onmouseenter={() => tooltipStore.cancelHide()}
        onmouseleave={() => tooltipStore.hide()}
        role="tooltip"
    >
        {@html content}
    </div>
{/if}
