// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest';
import { App, type PluginManifest } from 'obsidian';
import BasesTeamStandupPlugin from '../src/main';
import { buildTeamStandupReport } from '../src/engine';
import { renderTeamStandupBoard } from '../src/modal';
import { normalizeSettings } from '../src/settings';
import { MONTHLY_SPONSOR_URL, ONE_TIME_SPONSOR_URL, PRO_UI, SPONSORS } from '../src/pro';
import { whatProFeatures } from '../src/what-pro';

const MANIFEST: PluginManifest = {
	id: 'vault-mcp-tool-tester',
	name: 'Vault MCP Tool Tester',
	version: '1.0.0',
	minAppVersion: '1.13.4',
	description: 'Vault MCP Tool Tester',
	author: 'Michael Lip',
	isDesktopOnly: false,
};

describe('BasesTeamStandupPlugin', () => {
	it('aligns Pro thresholds and native tier URLs from Day 1', () => {
		expect(SPONSORS.minMonthlyUsd).toBe(9);
		expect(SPONSORS.oneTimeUsd).toBe(29);
		expect(PRO_UI.priceText).toBe('$29 once or $9 a month');
		expect(ONE_TIME_SPONSOR_URL).toContain('tier_id=690565');
		expect(MONTHLY_SPONSOR_URL).toContain('tier_id=690564');
	});

	it('normalizes standup settings safely', () => {
		const s = normalizeSettings({
			scopeFolder: ' Standups ',
			scopeTag: '#standup',
			defaultTeam: '',
			defaultMember: ' Elena ',
			exportFolder: '',
		});
		expect(s.scopeFolder).toBe('Standups');
		expect(s.scopeTag).toBe('standup');
		expect(s.defaultTeam).toBe('Core');
		expect(s.defaultMember).toBe('Elena');
		expect(s.exportFolder).toBe('Standup-Digests');
	});

	it('loads and unloads commands and code block processor cleanly', async () => {
		const app = new App();
		const plugin = new BasesTeamStandupPlugin(app, MANIFEST);
		const cmdSpy = vi.spyOn(plugin, 'addCommand');
		const cbSpy = vi.spyOn(plugin, 'registerMarkdownCodeBlockProcessor');
		await plugin.onload();
		expect(cmdSpy).toHaveBeenCalled();
		expect(cbSpy).toHaveBeenCalledWith('vault-mcp-tool-tester', expect.any(Function));
		plugin.onunload();
		expect(plugin.pro).toBeNull();
	});

	it('renders KPI cards, blocker badges, and member streak rows into the DOM', () => {
		const report = buildTeamStandupReport({
			notes: [
				{
					path: 'Standups/2026-12-03-Elena.md',
					title: '2026-12-03 Elena',
					properties: { type: 'standup', member: 'Elena', team: 'Platform', date: '2026-12-03' },
					body: '## Yesterday\n- Shipped patch\n## Today\n- Deploy\n## Blockers\n- None',
				},
			],
			referenceDate: '2026-12-03',
		});
		const host = document.createElement('div');
		renderTeamStandupBoard(host, report);
		expect(host.querySelectorAll('.bts-kpi-card').length).toBe(4);
		expect(host.querySelectorAll('.bts-badge').length).toBe(1);
		expect(host.querySelectorAll('.bts-member-row').length).toBe(1);
	});

	it('renders empty state cleanly when no standup notes match', () => {
		const report = buildTeamStandupReport({ notes: [], referenceDate: '2026-12-03' });
		const host = document.createElement('div');
		renderTeamStandupBoard(host, report);
		expect(host.querySelector('.bts-empty')).not.toBeNull();
	});

	it('renders What Pro adds demo panels without throwing', () => {
		const features = whatProFeatures();
		expect(features.length).toBe(3);
		for (const f of features) {
			const el = document.createElement('div');
			f.demo(el);
			expect(el.textContent?.length).toBeGreaterThan(10);
		}
	});
});
