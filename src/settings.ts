import { PluginSettingTab, type App, type Setting, type SettingDefinitionItem } from 'obsidian';
import { helloSettingItems } from './hello/settings';
import {
	proNoticeKind,
	renderProValueCard,
	sponsorsSettingItemsWithWhatPro,
} from './license/github-obsidian';
import type BasesTeamStandupPlugin from './main';
import { PLUGIN_ID, PRO_UI } from './pro';

export interface BasesTeamStandupSettings {
	scopeFolder: string;
	scopeTag: string;
	defaultTeam: string;
	defaultMember: string;
	exportFolder: string;
}

export const DEFAULT_SETTINGS: BasesTeamStandupSettings = {
	scopeFolder: '',
	scopeTag: '',
	defaultTeam: 'Core',
	defaultMember: '',
	exportFolder: 'Standup-Digests',
};

export function normalizeSettings(
	raw: Partial<BasesTeamStandupSettings> | null | undefined,
): BasesTeamStandupSettings {
	return {
		scopeFolder: typeof raw?.scopeFolder === 'string' ? raw.scopeFolder.trim() : '',
		scopeTag: typeof raw?.scopeTag === 'string' ? raw.scopeTag.trim().replace(/^#/, '') : '',
		defaultTeam:
			typeof raw?.defaultTeam === 'string' && raw.defaultTeam.trim()
				? raw.defaultTeam.trim()
				: DEFAULT_SETTINGS.defaultTeam,
		defaultMember: typeof raw?.defaultMember === 'string' ? raw.defaultMember.trim() : '',
		exportFolder:
			typeof raw?.exportFolder === 'string' && raw.exportFolder.trim()
				? raw.exportFolder.trim()
				: DEFAULT_SETTINGS.exportFolder,
	};
}

export class BasesTeamStandupSettingTab extends PluginSettingTab {
	private plugin: BasesTeamStandupPlugin;

	constructor(app: App, plugin: BasesTeamStandupPlugin) {
		super(app, plugin);
		this.plugin = plugin;
	}

	getSettingDefinitions(): SettingDefinitionItem[] {
		return [
			...(this.plugin.hello ? helloSettingItems(this.plugin.hello) : []),
			{
				name: 'Standup board defaults',
				items: [
					{
						name: 'Scope folder',
						desc: 'Optional folder path to scan when no .base snippet is supplied.',
						control: { type: 'text', key: 'scopeFolder', placeholder: 'Standups' },
					},
					{
						name: 'Scope tag',
						desc: 'Optional tag filter without the leading hash.',
						control: { type: 'text', key: 'scopeTag', placeholder: 'standup' },
					},
					{
						name: 'Default team',
						desc: 'Team name prefilled in generated daily standup templates.',
						control: { type: 'text', key: 'defaultTeam', placeholder: 'Core' },
					},
					{
						name: 'Default member',
						desc: 'Your name prefilled when creating a new daily standup note.',
						control: { type: 'text', key: 'defaultMember', placeholder: 'Alex' },
					},
					{
						name: 'Export folder',
						desc: 'Vault folder where Pro writes weekly digest Markdown and blocker CSV files.',
						control: { type: 'text', key: 'exportFolder', placeholder: 'Standup-Digests' },
					},
				],
			},
			{
				name: 'Pro catalog value',
				visible: () => !this.plugin.pro || proNoticeKind(this.plugin.pro) === 'pitch',
				render: (setting: Setting) => {
					setting.settingEl.empty();
					renderProValueCard(setting.settingEl, {
						pluginId: PLUGIN_ID,
						surface: 'settings',
						detail: PRO_UI.proSummary,
					});
				},
			},
			...(this.plugin.pro
				? sponsorsSettingItemsWithWhatPro(this.plugin.pro, PRO_UI, () => this.plugin.openWhatPro())
				: []),
		];
	}

	getControlValue(key: string): unknown {
		return (this.plugin.settings as unknown as Record<string, unknown>)[key];
	}

	async setControlValue(key: string, value: unknown): Promise<void> {
		const next: Record<string, unknown> = { ...this.plugin.settings, [key]: value };
		this.plugin.settings = normalizeSettings(next);
		await this.plugin.saveSettings();
	}
}
