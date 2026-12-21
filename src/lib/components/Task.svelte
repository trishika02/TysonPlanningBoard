
<script>
    import { tooltipStore } from '$lib/stores/tooltipStore.svelte.js';

    let { 
        task, 
        style, 
        onDragStart, 
        onDragEnd, 
        onContextMenu, 
        formatDate,
        getDateAtPixel = null,
        onClick = null,
        isMergeCandidate = false,
        isDimmed = false,
        isLocked = false
    } = $props();

    function handleDragStart(e) {
        if (isDimmed || isLocked) {
            e.preventDefault();
            return;
        }
        tooltipStore.hide();
        // Invoke parent handler to set up dataTransfer
        onDragStart(e);
        
        // Visual feedback
        setTimeout(() => {
             e.target.classList.add('dragging');
        }, 0);
    }
    
    function handleClick(e) {
        if (onClick) {
            e.stopPropagation();
            onClick(e, task);
        }
    }

    function handleDragEnd(e) {
        e.target.classList.remove('dragging');
        onDragEnd(e);
    }


    let lastHoverDate = null;

    function fmtNum(v) {
        if (v === null || v === undefined || v === '' || isNaN(v)) return '—';
        return Math.round(Number(v) * 100) / 100;
    }

    function fmtExact(v) {
        if (v === null || v === undefined || v === '') return '—';
        return String(v);
    }

    // Date of the day column under the mouse (null if it can't be resolved)
    function getHoverDate(e) {
        if (!getDateAtPixel) return null;
        const rect = e.currentTarget.getBoundingClientRect();
        const left = parseFloat((style || '').match(/left:\s*(-?[\d.]+)px/)?.[1]);
        if (isNaN(left)) return null;
        return getDateAtPixel(left + (e.clientX - rect.left));
    }

    // Day-wise targets (Strip Timeline Table) + strip-level OB values
    function buildTargetsHtml(hoverDate) {
        try {
            const row = hoverDate ? (task.timeline || []).find((r) => r.date === hoverDate) : null;
            return `
                <div class="border-t border-white/20 pt-1 mt-1">
                    ${hoverDate ? `<div class="text-xs opacity-70">${hoverDate}</div>` : ''}
                    <div><strong>Target Eff %:</strong> ${fmtNum(row?.efficiency)}</div>
                    <div><strong>Target Per Day:</strong> ${fmtNum(row?.day_capacity)}</div>
                    <div><strong>Target Per Hour:</strong> ${fmtNum(row?.per_hour_qty)}</div>
                    <div><strong>SMV:</strong> ${fmtNum(task.obSmv)}</div>
                    <div><strong>CM:</strong> ${fmtNum(task.obCm)}</div>
                    <div><strong>Required M/C:</strong> ${fmtNum(task.obManpower)}</div>
                    <div><strong>FOB:</strong> ${fmtExact(task.fobRate)}</div>
                </div>
            `;
        } catch (err) {
            console.error('[Task tooltip] failed to build targets', err);
            return '';
        }
    }

    function handleRemainingEnter(e) {
        let hoverDate = null;
        try { hoverDate = getHoverDate(e); } catch { hoverDate = null; }
        lastHoverDate = hoverDate;

        const startStr = formatDate(new Date(task.start), 'YYYY-MM-DD HH:mm');
        const endStr = formatDate(new Date(task.end), 'YYYY-MM-DD HH:mm');
        const producedQty = task.completed_quantity || 0;
        const statusStr = isLocked ? '<span class="text-green-400 font-bold">Started</span>' : '<span class="text-blue-400">Not Started</span>';
        
        const content = `
            <div class="space-y-1">
                <div class="flex justify-between gap-4 border-b border-white/20 pb-1 mb-1">
                    <span class="font-extrabold uppercase tracking-wider">${task.style}</span>
                    <span>${statusStr}</span>
                </div>
                <div><strong>Buyer:</strong> ${task.customer || 'N/A'}</div>
                <div><strong>Sales Order:</strong> ${task.orderId}</div>
                <div><strong>Quantity:</strong> ${producedQty} / ${task.quantity} <span class="text-xs opacity-70">(${Math.round((producedQty/task.quantity)*100)}%)</span></div>
                <div><strong>Start:</strong> ${startStr}</div>
                <div><strong>End:</strong> ${endStr}</div>
                ${buildTargetsHtml(hoverDate)}
            </div>
        `;
        tooltipStore.show(e.pageX, e.pageY, content);
    }

    function handleMouseMove(e) {
        // Rebuild content only when the mouse crosses into a different day
        let hoverDate = null;
        try { hoverDate = getHoverDate(e); } catch { hoverDate = null; }
        if (hoverDate !== lastHoverDate) {
            handleRemainingEnter(e);
            return;
        }
        tooltipStore.move(e.pageX, e.pageY);
    }

    function handleMouseLeave() {
        tooltipStore.hideSoon();
    }

    // === Visual Logic ===
    
    // 1. Quantity Progress
    let quantityPercent = $derived.by(() => {
        if (task.quantity > 0 && typeof task.completed_quantity === 'number') {
            return Math.min(100, Math.max(0, (task.completed_quantity / task.quantity) * 100));
        }
        return null;
    });

    
    function handleContextMenu(e) {
        e.preventDefault(); // Prevent default browser context menu
        e.stopPropagation();
        
        if (onContextMenu) {
            onContextMenu(e, task);
        }
    }

    // 3. Production Lag (Danger/Warning)
    let isBehindSchedule = $derived.by(() => {
        if (!task.timeline || task.timeline.length === 0) return false;
        
        // Check all days until today (or all days if finished)
        const todayStr = new Date().toISOString().split('T')[0];
        
        for (const day of task.timeline) {
            // Only check days that should have some production by now
            if (day.date <= todayStr) {
                if ((day.completed_qty || 0) < (day.planned_production_qty || 0)) {
                    return true;
                }
            }
        }
        return false;
    });

    // 2. Time Progress (Background Gradient)
    function getBackgroundStyle() {
        // Colors
        const COLOR_COMPLETED = isBehindSchedule ? '#b91c1c' : '#1d4ed8'; // red-700 if behind, else blue-700
        const COLOR_REMAINING = isBehindSchedule ? '#f87171' : '#60a5fa'; // red-400 if behind, else blue-400
        
        // Fallback default
        let background = `background-color: ${COLOR_REMAINING};`;

        if (task.total_days > 0 && typeof task.completed_days === 'number') {
            const percent = Math.min(100, Math.max(0, (task.completed_days / task.total_days) * 100));
            // Linear gradient hard stop
            background = `background: linear-gradient(to right, ${COLOR_COMPLETED} 0%, ${COLOR_COMPLETED} ${percent}%, ${COLOR_REMAINING} ${percent}%, ${COLOR_REMAINING} 100%);`;
        }
        
        return background;
    }
</script>

<!-- svelte-ignore a11y_no_static_element_interactions -->
<div
    id="{task.id}-task"
    class="task absolute border border-blue-900/10 rounded text-white shadow-sm overflow-hidden z-10 pointer-events-auto flex items-center justify-center px-2 transition-all duration-300
    {isLocked ? 'cursor-not-allowed opacity-90 grayscale-[0.3]' : 'cursor-grab active:cursor-grabbing hover:ring-2 hover:ring-blue-400'}
    {isMergeCandidate ? 'ring-4 ring-green-400 ring-offset-2 z-50 scale-105 cursor-pointer !bg-green-500' : ''} 
    {isDimmed ? 'opacity-20 grayscale pointer-events-none' : ''}"
    style="{style} {getBackgroundStyle()}"
    draggable={!isDimmed && !isMergeCandidate && !isLocked}
    role="button"
    tabindex="0"
    ondragstart={handleDragStart}
    ondragend={handleDragEnd}
    onclick={handleClick}
    onkeydown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
            handleClick(e);
        }
    }}
    oncontextmenu={handleContextMenu}
    onmouseenter={handleRemainingEnter}
    onmousemove={handleMouseMove}
    onmouseleave={handleMouseLeave}
    data-task-id={task.id}
>
    <!-- Lock Icon for started strips -->
    {#if isLocked}
        <div class="absolute top-1 right-1 z-20 opacity-70">
            <svg class="w-3 h-3 text-white" fill="currentColor" viewBox="0 0 20 20">
                <path fill-rule="evenodd" d="M5 9V7a5 5 0 0110 0v2a2 2 0 012 2v5a2 2 0 01-2 2H5a2 2 0 01-2-2v-5a2 2 0 012-2zm8-2v2H7V7a3 3 0 016 0z" clip-rule="evenodd"></path>
            </svg>
        </div>
    {/if}
    <!-- Background Progress Segments (Full Height) -->
    {#if task.completed_segments && task.completed_segments.length > 0}
        <div class="absolute inset-0 w-full h-full flex overflow-hidden pointer-events-none">
            {#each task.completed_segments as segment}
                <div 
                    class="{segment.color} h-full opacity-90 border-r border-white/10 hover:opacity-100 transition-opacity pointer-events-none"
                    style="width: {(segment.qty / task.quantity) * 100}%;"
                ></div>
            {/each}
        </div>
    {:else if quantityPercent !== null}
        <!-- Fallback for single segment if no segments defined -->
        <div 
            class="absolute inset-0 h-full bg-green-500/80 hover:bg-green-500 transition-colors pointer-events-none"
            style="width: {quantityPercent}%;"
        ></div>
    {/if}

    <!-- Content: Stats Row (Layered on top) -->
    <div class="relative z-10 font-bold text-[11px] leading-tight flex items-center gap-1.5 whitespace-nowrap drop-shadow-lg select-none px-1.5 w-full pointer-events-none">
        <span class="text-white uppercase font-extrabold tracking-tight">{task.style} {task.completed_quantity || 0}/{task.quantity}</span>
        <span class="text-white/30 font-normal">|</span>
        <span class="text-white">{task.total_days}D</span>
        <span class="text-white/30 font-normal">|</span>
        <span class="flex items-center gap-0.5 text-white">
            <svg class="w-2.5 h-2.5 text-white" fill="currentColor" viewBox="0 0 20 20"><path fill-rule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l5-5z" clip-rule="evenodd"></path></svg>
            {quantityPercent ? Math.round(quantityPercent) : 0}%
        </span>
        <span class="text-white/30 font-normal">|</span>
        <span class="text-white">
            {task.total_days - (task.completed_days || 0)}D REM
        </span>
    </div>
</div>

<style>
    :global(.task.dragging) {
        opacity: 0.5;
    }
</style>
