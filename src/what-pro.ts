import type { App } from 'obsidian';
import type { SponsorsManager } from './license/index';
import {
	showWhatProAdds,
	type WhatProDemoFeature,
	type WhatProModal,
} from './license/github-obsidian';
import { buildTeamStandupReport, type StandupSourceNote } from './engine';
import { PRO_UI, SPONSORS } from './pro';
import { PRO_FEATURES } from './pro-features';

const SAMPLE_NOTES: StandupSourceNote[] = [
	{
		path: 'Standups/2026-12-03-Elena.md',
		title: '2026-12-03 Elena',
		folder: 'Standups',
		tags: ['standup'],
		properties: {
			type: 'standup',
			member: 'Elena',
			team: 'Platform',
			date: '2026-12-03',
			blocker_severity: 'high',
		},
		body: `## Yesterday
- Merged cache invalidation patch

## Today
- Benchmark worker pool throughput

## Blockers
- Waiting on staging Redis credentials`,
	},
	{
		path: 'Standups/2026-12-02-Elena.md',
		title: '2026-12-02 Elena',
		folder: 'Standups',
		tags: ['standup'],
		properties: {
			type: 'standup',
			member: 'Elena',
			team: 'Platform',
			date: '2026-12-02',
			blocker_severity: 'none',
		},
		body: `## Yesterday
- Reviewed schema migration PR

## Today
- Merge cache invalidation patch

## Blockers
- None`,
	},
];

function demoText(el: HTMLElement, label: string, body: string): void {
	el.createEl('p', { text: label, cls: 'setting-item-description' });
	el.createEl('pre', { text: body });
}

const DEMOS: Record<string, WhatProDemoFeature['demo']> = {
	'team-scale': (el) => {
		demoText(
			el,
			'Track up to 150 team members and 2,000 async standup entries across your vault.',
			'Free cap: 5 members / 30 entries | Pro cap: 150 members / 2,000 entries',
		);
	},
	'blocker-csv': (el) => {
		const report = buildTeamStandupReport({
			notes: SAMPLE_NOTES,
			referenceDate: '2026-12-03',
			isPro: true,
		});
		demoText(el, 'RFC-4180 standup and blocker log CSV.', report.standupCsv);
	},
	'weekly-digest': (el) => {
		const report = buildTeamStandupReport({
			notes: SAMPLE_NOTES,
			referenceDate: '2026-12-03',
			isPro: true,
		});
		demoText(
			el,
			'Weekly async team digest Markdown written straight into your vault.',
			report.weeklyDigestMarkdown.slice(0, 420),
		);
	},
};

export function whatProFeatures(): WhatProDemoFeature[] {
	return PRO_FEATURES.map((f) => ({
		...f,
		demo: DEMOS[f.id] ?? ((el: HTMLElement) => void el.createEl('p', { text: f.line })),
	}));
}

export function openWhatPro(
	app: App,
	pro: SponsorsManager | null,
	pluginId: string,
	pluginName: string,
): WhatProModal {
	return showWhatProAdds(
		app,
		pro,
		{
			pluginId,
			pluginName,
			features: whatProFeatures(),
			priceText: PRO_UI.priceText,
		},
		SPONSORS,
	);
}
