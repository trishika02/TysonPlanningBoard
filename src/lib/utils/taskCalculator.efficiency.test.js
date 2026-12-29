import { describe, expect, it } from 'vitest';
import { generateTimeline, transformStripToTask } from './taskCalculator.js';

const strip = {
    id: 'STRIP-123',
    operationBulletin: 'OB-456',
    targetEfficiency: 65,
    learningCurveTable: [],
    sewingStartDate: '2026-11-12 08:00:00',
    quantity: 50,
    totalManpower: 1,
    smv: 10
};
const workHours = [
    { Date: '12-11-2026', WorkHour: 8 },
    { Date: '13-11-2026', WorkHour: 0 },
    { Date: '14-11-2026', WorkHour: 8 },
    { Date: '15-11-2026', WorkHour: 8 }
];
const shift = { startTime: '08:00:00' };

describe('planning board strip efficiency', () => {
    it('uses the bulletin target on working dates when there is no curve', () => {
        const task = transformStripToTask(strip);
        expect(task.targetEfficiency).toBe(65);

        const { timeline, planned_qty } = generateTimeline(strip, workHours, shift);
        expect(timeline.map(row => row.efficiency)).toEqual([65, 0, 65, 65]);
        expect(timeline.map(row => row.planned_production_qty)).toEqual([18, 0, 18, 14]);
        expect(planned_qty).toBe(50);
    });

    it('preserves the existing board preview for a linked curve across a day off', () => {
        const { timeline } = generateTimeline({
            ...strip,
            learningCurve: 'LC-01',
            learningCurveTable: [{ efficiency: 30 }, { efficiency: 50 }, { efficiency: 70 }]
        }, workHours, shift);
        expect(timeline.map(row => row.efficiency)).toEqual([30, 50, 70, 70]);
        expect(timeline[2].planned_production_qty).toBe(30);
    });

    it('reports the strip and bulletin when the target is missing or invalid', () => {
        for (const targetEfficiency of [null, 0, 101]) {
            const result = generateTimeline({ ...strip, targetEfficiency }, workHours, shift);
            expect(result.error).toMatch(/STRIP-123.*Target Eff.*OB-456/);
            expect(result.timeline).toEqual([]);
        }
        expect(generateTimeline({ ...strip, operationBulletin: null }, workHours, shift).error)
            .toMatch(/STRIP-123.*Select an Operation Bulletin/);
    });
});
