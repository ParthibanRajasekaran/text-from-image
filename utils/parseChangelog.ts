export interface ChangelogSection {
  title: string;
  items: string[];
}

export interface ChangelogEntry {
  version: string;
  date?: string;
  sections: ChangelogSection[];
}

/**
 * Parses a Keep a Changelog file: `## [version] - date`, `### Section`, `- item` (an item may continue on
 * indented lines). Releases with no content, such as an empty Unreleased section, are left out. The order
 * of the file is kept, newest first. Item text is returned as written, with its inline Markdown.
 */
export function parseChangelog(markdown: string): ChangelogEntry[] {
  const entries: ChangelogEntry[] = [];
  let entry: ChangelogEntry | undefined;
  let section: ChangelogSection | undefined;
  let open = false; // the last line belonged to an item, so an indented line continues it

  for (const raw of markdown.split('\n')) {
    const line = raw.replace(/\s+$/, '');
    const release = /^## \[([^\]]+)\](?:\s*-\s*(\d{4}-\d{2}-\d{2}))?/.exec(line);
    if (release) {
      entry = { version: release[1], date: release[2], sections: [] };
      entries.push(entry);
      section = undefined;
      open = false;
      continue;
    }
    if (!entry) continue;
    const heading = /^### (.+)/.exec(line);
    if (heading) {
      section = { title: heading[1].trim(), items: [] };
      entry.sections.push(section);
      open = false;
      continue;
    }
    const bullet = /^- (.*)/.exec(line);
    if (bullet && section) {
      section.items.push(bullet[1]);
      open = true;
      continue;
    }
    if (open && section && /^\s+\S/.test(line)) {
      section.items[section.items.length - 1] += ' ' + line.trim();
      continue;
    }
    if (line === '') open = false;
  }
  return entries.filter((e) => e.sections.some((s) => s.items.length > 0));
}
