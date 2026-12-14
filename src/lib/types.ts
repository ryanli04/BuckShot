export type QType = 'mcq' | 'numeric' | 'open';

export interface Question {
  id: string | number;
  topic: string;
  subtopic?: string;
  difficulty: 1 | 2 | 3;
  type: QType;
  prompt: string;
  choices?: string[];
  /** Image filenames parallel to `choices`; a choice may be image-only, text-only, or both. */
  choiceImages?: (string | null)[];
  answerIndex?: number;
  answer?: number | string;
  /** number = relative fraction (0.05 = ±5%); "5%" = relative; "±0.1" or "abs:0.1" = absolute */
  tolerance?: number | string;
  units?: string;
  explanation: string;
  keyPoints?: string[];
  /** Short trap-to-avoid note shown after answering, under the explanation. */
  commonMistake?: string;
  image?: string;
  source?: string;
  /** Original id from an imported bank; lets re-imports keep this question's number. */
  sourceId?: string;
}

export interface Topic {
  id: string;
  name: string;
  description?: string;
  icon?: string;
  color?: string;
}

export interface CheatItem {
  label: string;
  tex?: string;
  note?: string;
}

export interface CheatSection {
  heading: string;
  items: CheatItem[];
  /** Plain one-line facts, rendered as a checklist-style list. */
  bullets?: string[];
}

export interface CheatSheet {
  topic: string;
  title: string;
  blurb?: string;
  sections: CheatSection[];
}

export interface Bank {
  questions: Question[];
  topics: Topic[];
  cheatsheets: CheatSheet[];
}

export type Mode = 'classic' | 'endless' | 'bank' | 'design';
