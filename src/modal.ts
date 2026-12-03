import { Modal, type App } from 'obsidian';
import type { TeamStandupReport } from './engine';
import type BasesTeamStandupPlugin from './main';
import {
	CSV_EXPORT_PRO_LEAD,
	isPro,
	proNotice,
	TEAM_SCALE_PRO_LEAD,
} from './pro';

export function renderTeamStandupBoard(
	container: HTMLElement,
	report: TeamStandupReport,
): void {
	container.empty();
	const root = container.createDiv({ cls: 'bts-root' });

	const header = root.createDiv({ cls: 'bts-header' });
	header.createEl('h3', { text: report.viewName, cls: 'bts-title' });
	header.createSpan({
		text: `As of ${report.referenceDate}`,
		cls: 'bts-subtitle',
	});

	if (report.truncated) {
		root.createDiv({
			cls: 'bts-banner',
			text: `Showing ${report.entryCount} of ${report.totalMatched} standup entries under the Free cap (5 members / 30 entries).`,
		});
	}

	const kpiGrid = root.createDiv({ cls: 'bts-kpi-grid' });
	const kpis: Array<[string, string]> = [
		['Entries', String(report.entryCount)],
		['Members', String(report.memberCount)],
		['Active blockers', String(report.activeBlockerCount)],
		['Avg streak', `${report.avgStreakDays}d`],
	];
	for (const [label, value] of kpis) {
		const card = kpiGrid.createDiv({ cls: 'bts-kpi-card' });
		card.createDiv({ text: label, cls: 'bts-kpi-label' });
		card.createDiv({ text: value, cls: 'bts-kpi-value' });
	}

	if (report.entries.length === 0) {
		root.createDiv({
			cls: 'bts-empty',
			text: 'No standup notes matched the active scope. Create a standup note with Yesterday, Today, and Blockers sections.',
		});
		return;
	}

	const list = root.createDiv({ cls: 'bts-entry-list' });
	for (const entry of report.entries.slice(0, 15)) {
		const card = list.createDiv({ cls: 'bts-entry-card' });
		const top = card.createDiv({ cls: 'bts-card-top' });
		top.createSpan({ text: `${entry.member} · ${entry.date || entry.title}`, cls: 'bts-entry-title' });
		top.createSpan({
			text: entry.badge,
			cls: `bts-badge bts-badge-${entry.status}`,
		});
		const todayLine = entry.today[0] ?? 'No today focus listed';
		const blockerLine = entry.hasBlocker ? `Blocker: ${entry.blockers.join('; ')}` : 'No blockers';
		card.createDiv({ text: `${entry.team} · ${todayLine} · ${blockerLine}`, cls: 'bts-card-meta' });
	}

	const streakSection = root.createDiv({ cls: 'bts-member-section' });
	streakSection.createEl('h4', { text: 'Member streaks' });
	for (const m of report.memberRollups) {
		const row = streakSection.createDiv({ cls: 'bts-member-row' });
		row.createSpan({ text: `${m.member} (${m.team})` });
		row.createSpan({
			text: `${m.currentStreakDays}d streak · best ${m.longestStreakDays}d · ${m.activeBlockers} blockers`,
		});
	}
}

export class BasesTeamStandupModal extends Modal {
	private plugin: BasesTeamStandupPlugin;
	private showCsvPreview = false;

	constructor(app: App, plugin: BasesTeamStandupPlugin) {
		super(app);
		this.plugin = plugin;
	}

	onOpen(): void {
		this.plugin.openModals.add(this);
		void this.renderAsync();
	}

	onClose(): void {
		this.plugin.openModals.delete(this);
		this.contentEl.empty();
	}

	private async renderAsync(): Promise<void> {
		const { contentEl } = this;
		contentEl.empty();

		const toolbar = contentEl.createDiv({ cls: 'bts-toolbar' });
		const templateBtn = toolbar.createEl('button', { text: 'Create daily standup' });
		templateBtn.addEventListener('click', () => {
			void this.plugin.createTodayStandupNote();
		});

		const copyBtn = toolbar.createEl('button', { text: 'Copy summary' });
		copyBtn.addEventListener('click', () => {
			void this.plugin.copyCurrentStandupMarkdown();
		});

		const csvBtn = toolbar.createEl('button', { text: 'Preview blocker CSV' });
		csvBtn.addEventListener('click', () => {
			this.showCsvPreview = !this.showCsvPreview;
			if (this.showCsvPreview && !isPro()) { proNotice(CSV_EXPORT_PRO_LEAD); }
			void this.renderAsync();
		});

		const exportBtn = toolbar.createEl('button', { text: 'Export weekly digest' });
		exportBtn.addEventListener('click', () => {
			void this.plugin.exportWeeklyDigestToVault();
		});

		const host = contentEl.createDiv();
		const report = await this.plugin.evaluateCurrentVault();
		if (report.truncated && !isPro()) { proNotice(TEAM_SCALE_PRO_LEAD); }
		renderTeamStandupBoard(host, report);

		if (this.showCsvPreview && isPro() && report.standupCsv) {
			contentEl.createEl('pre', { text: report.standupCsv });
		}
	}
}
