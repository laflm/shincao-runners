import { CONTENT } from '../config/content';
import { applyContent, type ContentReport } from './apply';

/** Reads the content pack (if any) and applies it. Never throws: the game starts anyway. */
export async function loadContent(param: string | null): Promise<ContentReport> {
  const url = param ?? CONTENT.url;
  const empty: ContentReport = { applied: [], added: [], warnings: [] };
  if (url === 'none') return empty;
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), CONTENT.timeoutMs);
    const response = await fetch(url, { signal: controller.signal, cache: 'no-cache' });
    clearTimeout(timer);
    if (!response.ok) return empty; // no content pack: normal
    const report = applyContent(await response.json());
    for (const warning of report.warnings) console.warn(`[content] ${warning}`);
    return report;
  } catch (error) {
    if (param) console.warn(`[content] ${url}: ${String(error)}`);
    return empty;
  }
}
