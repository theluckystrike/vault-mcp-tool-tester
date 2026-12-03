import { Modal, Notice, Plugin, normalizePath } from 'obsidian';
import type { SponsorsManager } from './license/index';
import { WHAT_PRO_TITLE, createGitHubSponsors } from './license/github-obsidian';
import { setupHello, type HelloController } from './hello/index';
import {
	buildTeamStandupReport,
	generateStandupNoteTemplate,
	type StandupSourceNote,
	type TeamStandupReport,
} from './engine';
import { BasesTeamStandupModal, renderTeamStandupBoard } from './modal';
import {
	bindPro,
	bindWhatPro,
	DIGEST_EXPORT_PRO_LEAD,
	isPro,
	openUpgradePage,
	proNotice,
	resetPro,
	SPONSORS,
	UPGRADE_COMMAND_ID,
	UPGRADE_COMMAND_NAME,
} from './pro';
import {
	BasesTeamStandupSettingTab,
	DEFAULT_SETTINGS,
	normalizeSettings,
	type BasesTeamStandupSettings,
} from './settings';
import { openWhatPro } from './what-pro';
import whatsNew from './whats-new.json';

const PRO_TICK_MS = 60 * 60 * 1000;

export default class BasesTeamStandupPlugin extends Plugin {
	settings: BasesTeamStandupSettings = { ...DEFAULT_SETTINGS };
	pro: SponsorsManager | null = null;
	hello: HelloController | null = null;
	private settingTab: BasesTeamStandupSettingTab | null = null;
	readonly openModals = new Set<Modal>();

	async onload(): Promise<void> {
		this.hello = setupHello(this, whatsNew);
		await this.loadSettings();

		const pro = createGitHubSponsors(this.app, this.manifest.id, SPONSORS, this);
		pro.init();
		this.pro = pro;
		bindPro(pro);
		bindWhatPro(() => this.openWhatPro());
		this.register(
			pro.onChange(() => {
				this.settingTab?.update();
			}),
		);

		this.settingTab = new BasesTeamStandupSettingTab(this.app, this);
		this.addSettingTab(this.settingTab);

		this.addRibbonIcon('users', 'Open team standup board', () => {
			this.openStandupModal();
		});

		this.addCommand({
			id: 'open-team-standup',
			name: 'Open team standup board',
			callback: () => {
				this.openStandupModal();
			},
		});

		this.addCommand({
			id: 'create-daily-standup-note',
			name: 'Create today standup note from template',
			callback: () => {
				void this.createTodayStandupNote();
			},
		});

		this.addCommand({
			id: 'copy-standup-summary',
			name: 'Copy team standup Markdown summary',
			callback: () => {
				void this.copyCurrentStandupMarkdown();
			},
		});

		this.addCommand({
			id: 'export-weekly-standup-digest',
			name: 'Export weekly standup digest Markdown and CSV to vault',
			callback: () => {
				void this.exportWeeklyDigestToVault();
			},
		});

		this.addCommand({
			id: UPGRADE_COMMAND_ID,
			name: UPGRADE_COMMAND_NAME,
			callback: () => {
				openUpgradePage('command');
			},
		});

		this.addCommand({
			id: 'what-pro-adds',
			name: WHAT_PRO_TITLE,
			callback: () => {
				this.openWhatPro();
			},
		});

		this.registerMarkdownCodeBlockProcessor('vault-mcp-tool-tester', async (source, el) => {
			const report = await this.evaluateCurrentVault(source.trim() || undefined);
			renderTeamStandupBoard(el, report);
		});

		this.registerInterval(
			window.setInterval(() => {
				void this.pro?.refresh();
			}, PRO_TICK_MS),
		);
	}

	onunload(): void {
		for (const modal of [...this.openModals]) {
			modal.close();
		}
		this.openModals.clear();
		resetPro();
		this.pro = null;
		this.hello = null;
		this.settingTab = null;
	}

	openWhatPro(): void {
		const modal = openWhatPro(this.app, this.pro, this.manifest.id, this.manifest.name);
		this.openModals.add(modal);
	}

	openStandupModal(): void {
		const modal = new BasesTeamStandupModal(this.app, this);
		modal.open();
	}

	async collectStandupNotes(): Promise<StandupSourceNote[]> {
		const files = this.app.vault.getMarkdownFiles();
		const notes: StandupSourceNote[] = [];
		for (const file of files) {
			const cache = this.app.metadataCache.getFileCache(file);
			const fm = (cache?.frontmatter ?? {}) as Record<string, unknown>;
			const fmTags = Array.isArray(fm.tags)
				? fm.tags.map((t) => String(t).replace(/^#/, ''))
				: typeof fm.tags === 'string'
					? [fm.tags.replace(/^#/, '')]
					: [];
			const inlineTags = (cache?.tags ?? []).map((t) => t.tag.replace(/^#/, ''));
			const body = await this.app.vault.cachedRead(file);
			const folder = file.path.includes('/')
				? file.path.slice(0, file.path.lastIndexOf('/'))
				: '';

			notes.push({
				path: file.path,
				title: file.basename,
				folder,
				tags: [...new Set([...fmTags, ...inlineTags])],
				properties: fm,
				body,
			});
		}
		return notes;
	}

	async evaluateCurrentVault(baseYaml?: string): Promise<TeamStandupReport> {
		const notes = await this.collectStandupNotes();
		return buildTeamStandupReport({
			notes,
			baseYaml,
			scopeFolder: this.settings.scopeFolder,
			scopeTag: this.settings.scopeTag,
			referenceDate: new Date().toISOString().slice(0, 10),
			isPro: isPro(),
		});
	}

	async createTodayStandupNote(): Promise<void> {
		const stamp = new Date().toISOString().slice(0, 10);
		const member = this.settings.defaultMember || 'Team Member';
		const team = this.settings.defaultTeam || 'Core';
		const folder = normalizePath(this.settings.scopeFolder || 'Standups');
		const adapter = this.app.vault.adapter;
		if (!(await adapter.exists(folder))) {
			await this.app.vault.createFolder(folder);
		}
		const safeMember = member.replace(/[^a-zA-Z0-9_-]+/g, '-');
		const filePath = normalizePath(`${folder}/${stamp}-${safeMember}.md`);
		const body = generateStandupNoteTemplate({ member, team, date: stamp });
		await adapter.write(filePath, body);
		new Notice(`Created daily standup note at ${filePath}.`);
	}

	async copyCurrentStandupMarkdown(): Promise<void> {
		const report = await this.evaluateCurrentVault();
		await navigator.clipboard.writeText(report.summaryMarkdown);
		new Notice(`Copied team standup summary for ${report.entryCount} entries.`);
	}

	async exportWeeklyDigestToVault(): Promise<void> {
		if (!isPro()) { proNotice(DIGEST_EXPORT_PRO_LEAD); return; }
		const report = await this.evaluateCurrentVault();
		const folder = normalizePath(this.settings.exportFolder || DEFAULT_SETTINGS.exportFolder);
		const adapter = this.app.vault.adapter;
		if (!(await adapter.exists(folder))) {
			await this.app.vault.createFolder(folder);
		}
		const stamp = new Date().toISOString().slice(0, 10);
		await adapter.write(normalizePath(`${folder}/weekly-standup-digest-${stamp}.md`), report.weeklyDigestMarkdown);
		await adapter.write(normalizePath(`${folder}/standup-blockers-${stamp}.csv`), report.standupCsv);
		new Notice(`Exported weekly standup digest Markdown and CSV files to ${folder}.`);
	}

	async loadSettings(): Promise<void> {
		const loaded = (await this.loadData()) as Partial<BasesTeamStandupSettings> | null;
		this.settings = normalizeSettings(loaded);
	}

	async saveSettings(): Promise<void> {
		await this.saveData(this.settings);
	}
}
