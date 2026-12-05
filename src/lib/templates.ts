import { tasteCategories, type Entry, type ModuleId } from './model';

// Field names are also the stable metadata keys used in version-one backups.
export const opportunityStatuses = ['Identified', 'Contacted', 'Responded', 'Proposal Sent', 'Negotiation', 'Won', 'Lost'] as const;
export const experimentStatuses = ['Concept', 'Exploring', 'In Progress', 'Testing', 'Completed', 'Archived'] as const;
const projectStatuses = ['Planning', 'Active', 'On hold', 'Completed', 'Archived'] as const;

export interface Field {
  label: string;
  kind?: 'long' | 'date' | 'number' | 'currency';
  choices?: readonly string[];
}

const category = (...choices: string[]): Field => ({ label: 'Category', choices });
const prose = (...labels: string[]): Field[] => labels.map(label => ({ label, kind: 'long' }));

export const templates: Record<ModuleId, Field[]> = {
  'brand-xray': [
    category('Brand diagnostics', 'Positioning analysis', 'Audience research', 'Competitor intelligence', 'Messaging architecture', 'Content audits', 'Strategic frameworks', 'Case study archive'),
    ...prose('Audience', 'Positioning', 'Competitors', 'Messaging', 'Audit notes'),
  ],
  'taste-archive': [
    category(...tasteCategories),
    { label: 'Creator or studio' }, ...prose('Personal observation', 'Why it works', 'Potential creative application'),
  ],
  'culture-intelligence': [
    category('Indian contemporary culture', 'Global culture', 'Internet culture', 'Fashion and streetwear', 'Consumer behaviour', 'Subcultures', 'Cultural tensions', 'Emerging movements', 'Brand behaviour', 'Language and symbolism'),
    ...prose('Observed facts', 'Cultural context', 'Supporting evidence', 'Personal interpretation', 'Unverified hypothesis', 'Potential brand implication', 'Open questions'),
  ],
  'strategist-os': [
    category('Client onboarding', 'Research', 'Brand strategy', 'Content strategy', 'Audience personas', 'Content calendars', 'Campaign planning', 'Creative briefs', 'Framework library', 'Deliverables', 'Project retrospectives'),
    { label: 'Client' }, ...prose('Objective'), { label: 'Status', choices: projectStatuses }, ...prose('Notes'),
  ],
  'command-centre': [
    category('Client pipeline', 'Job applications', 'Proposals', 'Follow-ups', 'Active projects', 'Revenue records', 'Professional goals'),
    { label: 'Company' }, { label: 'Opportunity type' }, { label: 'Status', choices: opportunityStatuses },
    { label: 'Next action' }, { label: 'Follow-up date', kind: 'date' }, { label: 'Potential value', kind: 'number' },
    { label: 'Currency', kind: 'currency' }, ...prose('Notes'),
  ],
  worldbuilding: [
    category('Universes', 'Characters', 'Civilizations', 'Geography', 'Mythology', 'History and timelines', 'Religion and belief systems', 'Political structures', 'Technology', 'Languages', 'Creatures', 'Artifacts', 'Narrative arcs', 'Visual references'),
    { label: 'Genre' }, ...prose('Premise', 'Themes', 'Visual direction'),
  ],
  laboratory: [
    category('Creative coding', 'Typography experiments', 'AI filmmaking', 'Visual design', 'Speculative design', 'Concept development', 'Interactive experiences', 'Prompt engineering', 'Experimental storytelling', 'Prototypes'),
    ...prose('Hypothesis', 'Creative objective', 'References', 'Process', 'Outcome', 'Learnings'), { label: 'Status', choices: experimentStatuses },
  ],
  cortex: [],
};

export interface Project { kind: 'project'; client: string; objective: string; status: string; notes: string }
export interface Opportunity { kind: 'opportunity'; company: string; type: string; status: string; nextAction: string; followUp: string; potentialValue: string; currency: string; notes: string }
export interface Universe { kind: 'universe'; genre: string; premise: string; themes: string; visualDirection: string }
export interface Experiment { kind: 'experiment'; hypothesis: string; objective: string; references: string; process: string; outcome: string; learnings: string; status: string }

// These views share their entry's ID, title, content, dates and relationship list.
export function domainRecord(entry: Entry): Project | Opportunity | Universe | Experiment | undefined {
  const m = entry.metadata;
  switch (entry.primaryModule) {
    case 'strategist-os': if (entry.type !== 'experiment') return { kind: 'project', client: m.Client, objective: m.Objective, status: m.Status, notes: m.Notes }; break;
    case 'command-centre': return { kind: 'opportunity', company: m.Company, type: m['Opportunity type'], status: m.Status, nextAction: m['Next action'], followUp: m['Follow-up date'], potentialValue: m['Potential value'], currency: m.Currency, notes: m.Notes };
    case 'worldbuilding': if (m.Category === 'Universes') return { kind: 'universe', genre: m.Genre, premise: m.Premise, themes: m.Themes, visualDirection: m['Visual direction'] }; break;
  }
  if (entry.primaryModule === 'laboratory' || entry.type === 'experiment') return { kind: 'experiment', hypothesis: m.Hypothesis, objective: m['Creative objective'], references: m.References, process: m.Process, outcome: m.Outcome, learnings: m.Learnings, status: m.Status };
}

export function entrySummary(entry: Entry) {
  const record = domainRecord(entry);
  switch (record?.kind) {
    case 'project': return [record.client, record.status, record.objective].filter(Boolean).join(' · ');
    case 'opportunity': return [record.company, record.status, record.nextAction, record.followUp, [record.currency, record.potentialValue].filter(Boolean).join(' ')].filter(Boolean).join(' · ');
    case 'universe': return [record.genre, record.premise].filter(Boolean).join(' · ');
    case 'experiment': return [record.status, record.hypothesis].filter(Boolean).join(' · ');
    default: return entry.metadata['Creator or studio'] || entry.metadata['Observed facts'] || entry.content;
  }
}
