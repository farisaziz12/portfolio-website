import type { APIRoute } from 'astro';
import { getProjects, orderProjects } from '../lib/secondary-content';
import { getHomePage } from '../lib/sanity/v3';
import { mdResponse } from '../lib/markdown';
import { SITE } from '../lib/seo';

export const GET: APIRoute = async () => {
  const [all, home] = await Promise.all([getProjects(), getHomePage()]);
  const { selected, rest } = orderProjects(all, home.selectedWorkIds);
  const projects = [...selected, ...rest];

  const body = [
    `# Work: projects by Faris Aziz`,
    ``,
    `> Conference software, payment systems and open source: what each one needed, what Faris did, and what changed.${projects.length ? ` ${projects.length} published.` : ''}`,
    ``,
    ...(projects.length
      ? projects.map((p) =>
          [
            `- [${p.title}](${SITE}/projects/${p.slug})`,
            p.category && ` (${p.category})`,
            p.description ? `: ${p.description.replace(/\s+/g, ' ')}` : '',
            p.challenges ? ` Problem: ${p.challenges.replace(/\s+/g, ' ')}` : '',
            p.decision ? ` Decision: ${p.decision.replace(/\s+/g, ' ')}` : '',
            p.outcomes.length ? ` Result: ${p.outcomes.join(' ')}` : '',
            p.technologies.length ? ` Built with ${p.technologies.join(', ')}.` : '',
            p.links.liveUrl ? ` Live: ${p.links.liveUrl}` : '',
            p.links.githubUrl ? ` Source: ${p.links.githubUrl}` : '',
          ].filter(Boolean).join('')
        )
      : ['No project write-ups are published yet. Code: https://github.com/farisaziz12']),
    ``,
    `Work together: ${SITE}/services`,
  ].join('\n');

  return mdResponse(body);
};
