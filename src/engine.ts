export type BlockerSeverity = 'none' | 'low' | 'medium' | 'high' | 'critical';
export type StandupStatus = 'clear' | 'blocked' | 'critical';

export const FREE_MAX_MEMBERS = 5;
export const FREE_MAX_ENTRIES = 30;
export const PRO_MAX_MEMBERS = 150;
export const PRO_MAX_ENTRIES = 2000;

export interface StandupSourceNote {
	path: string;
	title: string;
	folder?: string;
	tags?: string[];
	properties: Record<string, unknown>;
	body?: string;
}

export interface BaseStandupConfig {
	viewName: string;
	folder: string;
	tag: string;
	team: string;
	member: string;
}

export interface StandupSections {
	yesterday: string[];
	today: string[];
	blockers: string[];
}

export interface StandupEntry {
	path: string;
	title: string;
	member: string;
	team: string;
	date: string;
	yesterday: string[];
	today: string[];
	blockers: string[];
	hasBlocker: boolean;
	blockerSeverity: BlockerSeverity;
	status: StandupStatus;
	badge: string;
}

export interface MemberStreakRollup {
	member: string;
	team: string;
	entryCount: number;
	currentStreakDays: number;
	longestStreakDays: number;
	activeBlockers: number;
	lastCheckInDate: string;
}

export interface TeamStandupReport {
	viewName: string;
	referenceDate: string;
	isPro: boolean;
	truncated: boolean;
	totalMatched: number;
	entryCount: number;
	memberCount: number;
	activeBlockerCount: number;
	avgStreakDays: number;
	entries: StandupEntry[];
	memberRollups: MemberStreakRollup[];
	summaryMarkdown: string;
	weeklyDigestMarkdown: string;
	standupCsv: string;
}

export interface BuildStandupOptions {
	notes: StandupSourceNote[];
	baseYaml?: string;
	scopeFolder?: string;
	scopeTag?: string;
	teamFilter?: string;
	memberFilter?: string;
	referenceDate?: string;
	isPro?: boolean;
}

export interface StandupTemplateOptions {
	member: string;
	team: string;
	date: string;
	previousToday?: string[];
}

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const NO_BLOCKER_RE = /^(none|n\/a|na|no blockers?|nothing|clear|-)$/i;

export function parseBaseStandupConfig(baseYaml: string): BaseStandupConfig {
	const cfg: BaseStandupConfig = {
		viewName: 'Team Standup Board',
		folder: '',
		tag: '',
		team: '',
		member: '',
	};
	if (!baseYaml || !baseYaml.trim()) return cfg;

	const nameMatch = /name:\s*["']?([^"'\n]+)["']?/i.exec(baseYaml);
	if (nameMatch?.[1]) cfg.viewName = nameMatch[1].trim();

	const folderMatch = /file\.inFolder\(\s*["']([^"']+)["']\s*\)/i.exec(baseYaml);
	if (folderMatch?.[1]) cfg.folder = folderMatch[1].trim();

	const tagMatch = /file\.hasTag\(\s*["']#?([^"']+)["']\s*\)/i.exec(baseYaml);
	if (tagMatch?.[1]) cfg.tag = tagMatch[1].trim();

	const teamMatch = /team\s*==\s*["']([^"']+)["']/i.exec(baseYaml);
	if (teamMatch?.[1]) cfg.team = teamMatch[1].trim();

	const memberMatch = /member\s*==\s*["']([^"']+)["']/i.exec(baseYaml);
	if (memberMatch?.[1]) cfg.member = memberMatch[1].trim();

	return cfg;
}

export function normalizeBlockerSeverity(raw: unknown, hasBlocker: boolean): BlockerSeverity {
	const s = typeof raw === 'string' ? raw.trim().toLowerCase() : '';
	if (s === 'critical' || s === 'p0' || s === 'urgent') return 'critical';
	if (s === 'high' || s === 'p1') return 'high';
	if (s === 'medium' || s === 'med' || s === 'p2') return 'medium';
	if (s === 'low' || s === 'p3') return 'low';
	if (s === 'none' || s === 'clear') return hasBlocker ? 'medium' : 'none';
	return hasBlocker ? 'medium' : 'none';
}

export function classifyStandupBadge(
	hasBlocker: boolean,
	severity: BlockerSeverity,
): { status: StandupStatus; badge: string } {
	if (!hasBlocker || severity === 'none') {
		return { status: 'clear', badge: 'Clear' };
	}
	if (severity === 'critical' || severity === 'high') {
		return { status: 'critical', badge: 'Critical blocker' };
	}
	return { status: 'blocked', badge: 'Blocked' };
}

function toStringList(raw: unknown): string[] {
	if (Array.isArray(raw)) {
		return raw.map((x) => String(x).trim()).filter(Boolean);
	}
	if (typeof raw === 'string' && raw.trim()) {
		return [raw.trim()];
	}
	return [];
}

export function parseStandupSections(
	body: string | undefined,
	properties: Record<string, unknown> = {},
): StandupSections {
	const yesterday: string[] = [];
	const today: string[] = [];
	const blockers: string[] = [];

	const cleaned = (body ?? '').replace(/^---[\s\S]*?---\s*/, '');
	let active: 'yesterday' | 'today' | 'blockers' | null = null;

	for (const rawLine of cleaned.split(/\r?\n/)) {
		const line = rawLine.trim();
		if (!line) continue;

		if (/^#{1,3}\s*yesterday/i.test(line)) {
			active = 'yesterday';
			continue;
		}
		if (/^#{1,3}\s*today/i.test(line)) {
			active = 'today';
			continue;
		}
		if (/^#{1,3}\s*blockers?/i.test(line)) {
			active = 'blockers';
			continue;
		}
		if (/^#{1,3}\s+/.test(line)) {
			active = null;
			continue;
		}

		const item = line.replace(/^[-*+]\s*(\[[ xX]\]\s*)?/, '').trim();
		if (!item || !active) continue;

		if (active === 'yesterday') yesterday.push(item);
		else if (active === 'today') today.push(item);
		else if (active === 'blockers' && !NO_BLOCKER_RE.test(item)) blockers.push(item);
	}

	if (yesterday.length === 0) yesterday.push(...toStringList(properties.yesterday));
	if (today.length === 0) today.push(...toStringList(properties.today));
	if (blockers.length === 0) {
		for (const b of toStringList(properties.blockers ?? properties.blocker)) {
			if (!NO_BLOCKER_RE.test(b)) blockers.push(b);
		}
	}

	return { yesterday, today, blockers };
}

function isoToEpochDay(isoDate: string): number | null {
	if (!ISO_DATE_RE.test(isoDate)) return null;
	const ms = Date.parse(`${isoDate}T00:00:00Z`);
	if (Number.isNaN(ms)) return null;
	return Math.floor(ms / 86_400_000);
}

export function computeMemberStreak(
	dates: string[],
	referenceDate: string,
): { currentStreakDays: number; longestStreakDays: number; lastCheckInDate: string } {
	const uniqueDays = [...new Set(dates.filter((d) => ISO_DATE_RE.test(d)))].sort();
	if (uniqueDays.length === 0) {
		return { currentStreakDays: 0, longestStreakDays: 0, lastCheckInDate: '' };
	}

	const epochDays = uniqueDays
		.map((d) => isoToEpochDay(d))
		.filter((n): n is number => n !== null);
	if (epochDays.length === 0) {
		return { currentStreakDays: 0, longestStreakDays: 0, lastCheckInDate: '' };
	}

	let longest = 1;
	let run = 1;
	for (let i = 1; i < epochDays.length; i++) {
		const diff = epochDays[i]! - epochDays[i - 1]!;
		// Allow weekend gap (Fri -> Mon is 3 days) or consecutive day (1 day)
		if (diff === 1 || diff === 3) {
			run += 1;
			if (run > longest) longest = run;
		} else {
			run = 1;
		}
	}

	const refDay = isoToEpochDay(referenceDate) ?? epochDays[epochDays.length - 1]!;
	const lastDay = epochDays[epochDays.length - 1]!;
	let current = 0;
	if (refDay - lastDay <= 3 && refDay >= lastDay) {
		current = 1;
		for (let i = epochDays.length - 2; i >= 0; i--) {
			const diff = epochDays[i + 1]! - epochDays[i]!;
			if (diff === 1 || diff === 3) {
				current += 1;
			} else {
				break;
			}
		}
	}

	return {
		currentStreakDays: current,
		longestStreakDays: longest,
		lastCheckInDate: uniqueDays[uniqueDays.length - 1] ?? '',
	};
}

export function generateStandupNoteTemplate(opts: StandupTemplateOptions): string {
	const yesterdayBullets =
		opts.previousToday && opts.previousToday.length > 0
			? opts.previousToday.map((item) => `- ${item}`).join('\n')
			: '- ';
	return [
		'---',
		'type: standup',
		`member: ${opts.member || 'Team Member'}`,
		`team: ${opts.team || 'Core'}`,
		`date: ${opts.date}`,
		'blocker_severity: none',
		'---',
		'',
		'## Yesterday',
		'',
		yesterdayBullets,
		'',
		'## Today',
		'',
		'- ',
		'',
		'## Blockers',
		'',
		'- None',
		'',
	].join('\n');
}

function isStandupNote(note: StandupSourceNote, scopeFolder: string, scopeTag: string): boolean {
	const p = note.properties;
	const typeVal = typeof p.type === 'string' ? p.type.trim().toLowerCase() : '';
	const hasStandupProps =
		typeVal === 'standup' ||
		typeVal === 'daily-standup' ||
		typeof p.member === 'string' ||
		typeof p.blocker_severity === 'string';

	if (!hasStandupProps && !scopeFolder && !scopeTag) return false;

	if (scopeFolder) {
		const folder = (note.folder ?? '').toLowerCase();
		const pathLower = note.path.toLowerCase();
		const target = scopeFolder.toLowerCase().replace(/^\/+|\/+$/g, '');
		if (!folder.startsWith(target) && !pathLower.startsWith(`${target}/`)) {
			return false;
		}
	}

	if (scopeTag) {
		const cleanTag = scopeTag.replace(/^#/, '').toLowerCase();
		const noteTags = (note.tags ?? []).map((t) => t.replace(/^#/, '').toLowerCase());
		if (!noteTags.includes(cleanTag)) return false;
	}

	return true;
}

function csvEscape(value: string | number | boolean): string {
	const text = String(value);
	if (/[",\r\n]/.test(text)) {
		return `"${text.replace(/"/g, '""')}"`;
	}
	return text;
}

export function buildStandupCsv(entries: StandupEntry[]): string {
	const header = [
		'date',
		'member',
		'team',
		'status',
		'blocker_severity',
		'yesterday',
		'today',
		'blockers',
		'path',
	].join(',');
	const rows = entries.map((e) =>
		[
			e.date,
			e.member,
			e.team,
			e.status,
			e.blockerSeverity,
			e.yesterday.join(' ; '),
			e.today.join(' ; '),
			e.blockers.join(' ; '),
			e.path,
		]
			.map(csvEscape)
			.join(','),
	);
	return [header, ...rows].join('\r\n');
}

export function buildWeeklyDigestMarkdown(
	viewName: string,
	referenceDate: string,
	entries: StandupEntry[],
	memberRollups: MemberStreakRollup[],
): string {
	const blockedEntries = entries.filter((e) => e.hasBlocker);
	const lines: string[] = [
		`# ${viewName} weekly digest`,
		'',
		`Generated on ${referenceDate}. Entries: ${entries.length}. Members: ${memberRollups.length}. Active blockers: ${blockedEntries.length}.`,
		'',
		'## Active blockers',
		'',
	];

	if (blockedEntries.length === 0) {
		lines.push('- No active blockers reported.');
	} else {
		for (const e of blockedEntries) {
			lines.push(`- ${e.member} (${e.date}, ${e.blockerSeverity}): ${e.blockers.join('; ')}`);
		}
	}

	lines.push('', '## Streak leaderboard', '');
	for (const m of memberRollups) {
		lines.push(
			`- ${m.member} (${m.team}): ${m.currentStreakDays}-day current streak, ${m.longestStreakDays}-day best, ${m.entryCount} check-ins`,
		);
	}

	lines.push('', '## Recent check-ins', '');
	for (const e of entries.slice(0, 20)) {
		const todayText = e.today.length > 0 ? e.today.join('; ') : 'No today items listed';
		lines.push(`- ${e.date} | ${e.member} [${e.badge}]: ${todayText}`);
	}

	return lines.join('\n');
}

export function buildTeamStandupReport(options: BuildStandupOptions): TeamStandupReport {
	const baseCfg = parseBaseStandupConfig(options.baseYaml ?? '');
	const scopeFolder = baseCfg.folder || options.scopeFolder || '';
	const scopeTag = baseCfg.tag || options.scopeTag || '';
	const teamFilter = (baseCfg.team || options.teamFilter || '').trim().toLowerCase();
	const memberFilter = (baseCfg.member || options.memberFilter || '').trim().toLowerCase();
	const referenceDate =
		options.referenceDate && ISO_DATE_RE.test(options.referenceDate)
			? options.referenceDate
			: new Date().toISOString().slice(0, 10);
	const pro = Boolean(options.isPro);

	const maxMembers = pro ? PRO_MAX_MEMBERS : FREE_MAX_MEMBERS;
	const maxEntries = pro ? PRO_MAX_ENTRIES : FREE_MAX_ENTRIES;

	const allEntries: StandupEntry[] = [];
	for (const note of options.notes) {
		if (!isStandupNote(note, scopeFolder, scopeTag)) continue;
		const p = note.properties;
		const member = typeof p.member === 'string' && p.member.trim() ? p.member.trim() : 'Unassigned';
		const team = typeof p.team === 'string' && p.team.trim() ? p.team.trim() : 'Core';
		if (teamFilter && team.toLowerCase() !== teamFilter) continue;
		if (memberFilter && member.toLowerCase() !== memberFilter) continue;

		const rawDate = typeof p.date === 'string' ? p.date.trim() : '';
		const dateFromTitle = /(\d{4}-\d{2}-\d{2})/.exec(note.title)?.[1] ?? '';
		const date = ISO_DATE_RE.test(rawDate) ? rawDate : dateFromTitle;

		const sections = parseStandupSections(note.body, p);
		const hasBlocker = sections.blockers.length > 0;
		const blockerSeverity = normalizeBlockerSeverity(p.blocker_severity ?? p.severity, hasBlocker);
		const { status, badge } = classifyStandupBadge(hasBlocker, blockerSeverity);

		allEntries.push({
			path: note.path,
			title: note.title,
			member,
			team,
			date,
			yesterday: sections.yesterday,
			today: sections.today,
			blockers: sections.blockers,
			hasBlocker,
			blockerSeverity,
			status,
			badge,
		});
	}

	allEntries.sort((a, b) => {
		if (a.date !== b.date) return b.date.localeCompare(a.date);
		if (a.hasBlocker !== b.hasBlocker) return a.hasBlocker ? -1 : 1;
		return a.member.localeCompare(b.member);
	});

	const totalMatched = allEntries.length;
	const allowedMembers = new Set<string>();
	const entries: StandupEntry[] = [];
	let truncated = false;

	for (const entry of allEntries) {
		if (!allowedMembers.has(entry.member)) {
			if (allowedMembers.size >= maxMembers) {
				truncated = true;
				continue;
			}
			allowedMembers.add(entry.member);
		}
		if (entries.length >= maxEntries) {
			truncated = true;
			continue;
		}
		entries.push(entry);
	}

	const memberMap = new Map<string, StandupEntry[]>();
	for (const e of entries) {
		const list = memberMap.get(e.member) ?? [];
		list.push(e);
		memberMap.set(e.member, list);
	}

	const memberRollups: MemberStreakRollup[] = [...memberMap.entries()]
		.map(([member, list]) => {
			const streak = computeMemberStreak(
				list.map((x) => x.date),
				referenceDate,
			);
			return {
				member,
				team: list[0]?.team ?? 'Core',
				entryCount: list.length,
				currentStreakDays: streak.currentStreakDays,
				longestStreakDays: streak.longestStreakDays,
				activeBlockers: list.filter((x) => x.hasBlocker).length,
				lastCheckInDate: streak.lastCheckInDate,
			};
		})
		.sort((a, b) => b.currentStreakDays - a.currentStreakDays || a.member.localeCompare(b.member));

	const activeBlockerCount = entries.filter((e) => e.hasBlocker).length;
	const avgStreakDays = memberRollups.length
		? Math.round(
				(memberRollups.reduce((sum, m) => sum + m.currentStreakDays, 0) / memberRollups.length) *
					10,
			) / 10
		: 0;

	const summaryLines: string[] = [
		`# ${baseCfg.viewName}`,
		'',
		`Snapshot date: ${referenceDate} | Entries: ${entries.length} | Members: ${memberRollups.length} | Active blockers: ${activeBlockerCount} | Avg streak: ${avgStreakDays}d`,
		'',
		'## Member streaks',
		'',
		...memberRollups.map(
			(m) =>
				`- ${m.member} (${m.team}): ${m.currentStreakDays}d streak (best ${m.longestStreakDays}d), ${m.activeBlockers} blockers`,
		),
	];

	return {
		viewName: baseCfg.viewName,
		referenceDate,
		isPro: pro,
		truncated,
		totalMatched,
		entryCount: entries.length,
		memberCount: memberRollups.length,
		activeBlockerCount,
		avgStreakDays,
		entries,
		memberRollups,
		summaryMarkdown: summaryLines.join('\n'),
		weeklyDigestMarkdown: pro
			? buildWeeklyDigestMarkdown(baseCfg.viewName, referenceDate, entries, memberRollups)
			: '',
		standupCsv: pro ? buildStandupCsv(entries) : '',
	};
}
