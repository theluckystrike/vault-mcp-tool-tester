import type { WhatProFeature } from './license/github-obsidian';

export const PRO_FEATURES: WhatProFeature[] = [
	{
		id: 'team-scale',
		line: 'Track up to 150 team members and 2,000 standup entries instead of the 5-member / 30-entry free cap.',
		gate: {
			file: 'src/modal.ts',
			text: 'if (report.truncated && !isPro()) { proNotice(TEAM_SCALE_PRO_LEAD); }',
		},
	},
	{
		id: 'blocker-csv',
		line: 'Preview and export RFC-4180 standup and blocker logs with severity badges and streaks.',
		gate: {
			file: 'src/modal.ts',
			text: 'if (this.showCsvPreview && !isPro()) { proNotice(CSV_EXPORT_PRO_LEAD); }',
		},
	},
	{
		id: 'weekly-digest',
		line: 'Write weekly async team digest Markdown reports and blocker CSV files directly into your vault.',
		gate: {
			file: 'src/main.ts',
			text: 'if (!isPro()) { proNotice(DIGEST_EXPORT_PRO_LEAD); return; }',
		},
	},
];
