import { describe, expect, it } from 'vitest';
import {
	buildStandupCsv,
	buildTeamStandupReport,
	classifyStandupBadge,
	computeMemberStreak,
	FREE_MAX_ENTRIES,
	FREE_MAX_MEMBERS,
	generateStandupNoteTemplate,
	normalizeBlockerSeverity,
	parseBaseStandupConfig,
	parseStandupSections,
	type StandupSourceNote,
} from '../src/engine';

function makeStandup(
	member: string,
	date: string,
	body: string,
	props: Record<string, unknown> = {},
	folder = 'Standups',
	tags: string[] = ['standup'],
): StandupSourceNote {
	return {
		path: `${folder}/${date}-${member}.md`,
		title: `${date} ${member}`,
		folder,
		tags,
		properties: { type: 'standup', member, team: 'Platform', date, ...props },
		body,
	};
}

describe('parseBaseStandupConfig', () => {
	it('returns default standup config for empty yaml', () => {
		const cfg = parseBaseStandupConfig('');
		expect(cfg.viewName).toBe('Team Standup Board');
		expect(cfg.team).toBe('');
	});

	it('extracts view name, folder, tag, team, and member from .base yaml', () => {
		const cfg = parseBaseStandupConfig(`
views:
  - name: "Platform Async Standup"
    filters:
      and:
        - file.inFolder("Standups/Platform")
        - file.hasTag("standup")
        - team == "Platform"
        - member == "Elena"
`);
		expect(cfg.viewName).toBe('Platform Async Standup');
		expect(cfg.folder).toBe('Standups/Platform');
		expect(cfg.tag).toBe('standup');
		expect(cfg.team).toBe('Platform');
		expect(cfg.member).toBe('Elena');
	});
});

describe('section parsing, blocker severity, and streak helpers', () => {
	it('parses Yesterday, Today, and Blockers sections and ignores None blockers', () => {
		const sections = parseStandupSections(`## Yesterday
- Shipped OAuth fix
## Today
- Benchmark sync worker
## Blockers
- None`);
		expect(sections.yesterday).toEqual(['Shipped OAuth fix']);
		expect(sections.today).toEqual(['Benchmark sync worker']);
		expect(sections.blockers).toEqual([]);
	});

	it('normalizes blocker severities and badge classes', () => {
		expect(normalizeBlockerSeverity('p0', true)).toBe('critical');
		expect(normalizeBlockerSeverity('p1', true)).toBe('high');
		expect(normalizeBlockerSeverity('low', true)).toBe('low');
		expect(classifyStandupBadge(false, 'none')).toEqual({ status: 'clear', badge: 'Clear' });
		expect(classifyStandupBadge(true, 'high')).toEqual({ status: 'critical', badge: 'Critical blocker' });
		expect(classifyStandupBadge(true, 'medium')).toEqual({ status: 'blocked', badge: 'Blocked' });
	});

	it('computes consecutive weekday streaks across weekend gaps', () => {
		const res = computeMemberStreak(['2026-11-27', '2026-11-30', '2026-12-01', '2026-12-02'], '2026-12-03');
		expect(res.currentStreakDays).toBe(4);
		expect(res.longestStreakDays).toBe(4);
		expect(res.lastCheckInDate).toBe('2026-12-02');
	});

	it('resets current streak when last check-in is more than 3 days old', () => {
		const res = computeMemberStreak(['2026-11-10', '2026-11-11'], '2026-12-03');
		expect(res.currentStreakDays).toBe(0);
		expect(res.longestStreakDays).toBe(2);
	});

	it('generates standup note template carrying over previous Today items', () => {
		const md = generateStandupNoteTemplate({
			member: 'Elena',
			team: 'Platform',
			date: '2026-12-03',
			previousToday: ['Deploy cache worker'],
		});
		expect(md).toContain('member: Elena');
		expect(md).toContain('## Yesterday');
		expect(md).toContain('- Deploy cache worker');
		expect(md).toContain('## Blockers');
	});
});

describe('buildTeamStandupReport golden spec vectors', () => {
	it('Vector 1: parses standup sections and flags active and critical blockers', () => {
		const report = buildTeamStandupReport({
			notes: [
				makeStandup(
					'Elena',
					'2026-12-03',
					`## Yesterday
- Merged PR
## Today
- Ship release
## Blockers
- Waiting on prod token`,
					{ blocker_severity: 'critical' },
				),
				makeStandup(
					'Marcus',
					'2026-12-03',
					`## Yesterday
- Wrote tests
## Today
- Review docs
## Blockers
- None`,
				),
			],
			referenceDate: '2026-12-03',
		});
		expect(report.entryCount).toBe(2);
		expect(report.activeBlockerCount).toBe(1);
		expect(report.entries[0]?.badge).toBe('Critical blocker');
		expect(report.entries[1]?.badge).toBe('Clear');
	});

	it('Vector 2: computes per-member streak rollups and team averages', () => {
		const report = buildTeamStandupReport({
			notes: [
				makeStandup('Elena', '2026-12-01', '## Today\n- A'),
				makeStandup('Elena', '2026-12-02', '## Today\n- B'),
				makeStandup('Elena', '2026-12-03', '## Today\n- C'),
				makeStandup('Marcus', '2026-12-03', '## Today\n- D'),
			],
			referenceDate: '2026-12-03',
		});
		const elena = report.memberRollups.find((m) => m.member === 'Elena');
		expect(elena?.currentStreakDays).toBe(3);
		expect(report.avgStreakDays).toBe(2);
	});

	it('Vector 3: scopes standup notes via .base YAML folder, tag, and team filters', () => {
		const report = buildTeamStandupReport({
			notes: [
				makeStandup('Elena', '2026-12-03', '## Today\n- A', { team: 'Platform' }, 'Standups/Platform', ['standup']),
				makeStandup('Sam', '2026-12-03', '## Today\n- B', { team: 'Design' }, 'Standups/Platform', ['standup']),
				makeStandup('Old', '2026-12-03', '## Today\n- C', { team: 'Platform' }, 'Archive', ['standup']),
			],
			baseYaml: `
views:
  - name: "Platform Standup"
    filters:
      and:
        - file.inFolder("Standups/Platform")
        - file.hasTag("standup")
        - team == "Platform"
`,
			referenceDate: '2026-12-03',
		});
		expect(report.viewName).toBe('Platform Standup');
		expect(report.entryCount).toBe(1);
		expect(report.entries[0]?.member).toBe('Elena');
	});

	it('Vector 4: enforces Free cap (5 members / 30 entries) and keeps Pro digest and CSV empty', () => {
		const notes: StandupSourceNote[] = [];
		for (let i = 1; i <= 35; i++) {
			notes.push(
				makeStandup(`Member-${(i % 7) + 1}`, '2026-12-03', `## Today
- Task ${i}`),
			);
		}
		const report = buildTeamStandupReport({
			notes,
			referenceDate: '2026-12-03',
			isPro: false,
		});
		expect(report.truncated).toBe(true);
		expect(report.memberCount).toBeLessThanOrEqual(FREE_MAX_MEMBERS);
		expect(report.entryCount).toBeLessThanOrEqual(FREE_MAX_ENTRIES);
		expect(report.weeklyDigestMarkdown).toBe('');
		expect(report.standupCsv).toBe('');
	});

	it('Vector 5: produces weekly digest Markdown and RFC-4180 blocker CSV for Pro users', () => {
		const report = buildTeamStandupReport({
			notes: [
				makeStandup(
					'Elena',
					'2026-12-03',
					`## Yesterday
- Patched API
## Today
- Deploy worker
## Blockers
- Need "staging, key"`,
					{ blocker_severity: 'high' },
				),
			],
			referenceDate: '2026-12-03',
			isPro: true,
		});
		expect(report.weeklyDigestMarkdown).toContain('weekly digest');
		expect(report.weeklyDigestMarkdown).toContain('Active blockers');
		expect(report.weeklyDigestMarkdown).toContain('Streak leaderboard');
		expect(report.standupCsv).toContain('"Need ""staging, key""' + '"');
		expect(buildStandupCsv(report.entries)).toContain('Elena,Platform,critical,high');
	});

	it('falls back to frontmatter fields when markdown body is empty', () => {
		const report = buildTeamStandupReport({
			notes: [
				makeStandup('Alex', '2026-12-03', '', {
					yesterday: ['Reviewed PR'],
					today: ['Write migration'],
					blockers: ['CI queue stalled'],
				}),
			],
			referenceDate: '2026-12-03',
		});
		expect(report.entries[0]?.today).toEqual(['Write migration']);
		expect(report.entries[0]?.hasBlocker).toBe(true);
	});
});

describe('extra standup edge cases', () => {
	it('extracts date from note title when frontmatter date is absent', () => {
		const report = buildTeamStandupReport({
			notes: [
				{
					path: 'Standups/2026-12-03-Priya.md',
					title: '2026-12-03 Priya',
					folder: 'Standups',
					tags: ['standup'],
					properties: { type: 'standup', member: 'Priya', team: 'Platform' },
					body: '## Today\n- Write docs\n## Blockers\n- None',
				},
			],
			referenceDate: '2026-12-03',
		});
		expect(report.entries[0]?.date).toBe('2026-12-03');
	});

	it('skips non-standup notes when no scope folder or tag is supplied', () => {
		const report = buildTeamStandupReport({
			notes: [{ path: 'Notes/Random.md', title: 'Random', properties: { topic: 'misc' }, body: 'Hello' }],
			referenceDate: '2026-12-03',
		});
		expect(report.entryCount).toBe(0);
	});
});
