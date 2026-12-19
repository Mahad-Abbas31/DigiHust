import { TRANSLATIONS, type LanguageCode } from './i18n';
import type { SiteContent, SiteHomeFaqItem } from '../types';

export const FAQ_LIMITS = {
  question: 140,
  answer: 507, // longest built-in (362) + 40% = 507
  maxItems: 12,
} as const;

export interface FaqDisplayItem {
  id?: string;
  question: string;
  answer: string;
}

export const HOME_FAQ_ITEMS: ReadonlyArray<{ question: string; answer: string }> = [
  {
    question: 'What does DigiHust do?',
    answer:
      'DigiHust is a managed digital services company delivering end-to-end solutions across five core disciplines: Web Engineering, Creative & UI/UX Design, AI & Workflow Automation, Growth Marketing & SEO, and Cybersecurity. Instead of leaving clients to coordinate disconnected contractors, we assemble dedicated specialist squads under unified technical leadership.',
  },
  {
    question: 'How does DigiHust differ from hiring independent freelancers?',
    answer:
      'Managing separate freelancers means multiple negotiations, misaligned schedules, blame-shifting, and unpredictable quality. DigiHust operates as a single accountable agency partner. You receive a dedicated point of contact, synchronized sprint milestones, unified delivery, and strict service-level agreements (SLAs) for the entire project lifecycle.',
  },
  {
    question: 'How fast does a project proposal arrive?',
    answer:
      'We review your project requirements and deliver a calibrated scope breakdown, architectural recommendation, and transparent milestone quote within 24 hours of your intake submission.',
  },
  {
    question: 'Who does the work on client projects?',
    answer:
      "All work is completed by verified domain specialists trained and vetted through Pakistan's Digiskill ecosystem and DigiHust's internal technical benchmarks. Each squad member is matched specifically to your technical stack, whether React, Next.js, Python AI pipelines, Figma design systems, or security auditing.",
  },
  {
    question: 'How does DigiHust handle quality assurance?',
    answer:
      'Every deliverable undergoes multi-stage internal review before reaching your team. Senior technical architects verify code quality, performance metrics, and security compliance to ensure all work meets production standards prior to milestone sign-off.',
  },
  {
    question: 'What does the Quality & Milestone Guarantee cover?',
    answer:
      'We provide a 100% Quality & Milestone Guarantee. Projects are divided into transparent staging sprints with agreed-upon acceptance criteria. Client feedback is integrated into each review, and you maintain complete visibility over deliverables before milestones are accepted.',
  },
  {
    question: 'How do contracts, communication, and invoicing work?',
    answer:
      'You work under a single legal contract and receive a single consolidated invoice, regardless of how many disciplines are involved in your build. One dedicated project manager handles communication, timeline tracking, and squad coordination from kickoff to final handover.',
  },
];

export function hasHomeFaqOwnTranslation(language: LanguageCode | string): boolean {
  const dict = TRANSLATIONS[language as LanguageCode];
  if (!dict) return false;
  return Boolean(dict.home_faq_1_question && dict.home_faq_1_answer);
}

export function getResolvedFaqs<T extends FaqDisplayItem>(
  siteContent: Pick<SiteContent, 'homeFaqs'> | null | undefined,
  language: LanguageCode | string,
  builtInItems: readonly T[],
  hasOwnTranslation?: boolean | ((lang: LanguageCode | string) => boolean)
): readonly (FaqDisplayItem | T)[] {
  const langHasOwn =
    typeof hasOwnTranslation === 'function'
      ? Boolean(hasOwnTranslation(language))
      : Boolean(hasOwnTranslation);

  if (language !== 'en' && langHasOwn) {
    return builtInItems;
  }

  const rawHomeFaqs = siteContent?.homeFaqs;
  if (!Array.isArray(rawHomeFaqs) || rawHomeFaqs.length === 0) {
    return builtInItems;
  }

  const validItems: SiteHomeFaqItem[] = rawHomeFaqs
    .filter(
      (item): item is SiteHomeFaqItem =>
        Boolean(
          item &&
            typeof item.question === 'string' &&
            typeof item.answer === 'string' &&
            item.question.trim().length > 0 &&
            item.answer.trim().length > 0
        )
    )
    .map((item, idx) => ({
      id: typeof item.id === 'string' && item.id.trim() ? item.id.trim() : `home-faq-${idx + 1}`,
      question: item.question.trim(),
      answer: item.answer.trim(),
    }));

  return validItems.length > 0 ? validItems : builtInItems;
}

export function normalizeHomeFaqsDraft(rawHomeFaqs?: SiteHomeFaqItem[] | null): SiteHomeFaqItem[] {
  if (Array.isArray(rawHomeFaqs) && rawHomeFaqs.length > 0) {
    return rawHomeFaqs.slice(0, FAQ_LIMITS.maxItems).map((item, idx) => ({
      id: typeof item?.id === 'string' && item.id.trim() ? item.id.trim() : `home-faq-${idx + 1}`,
      question: typeof item?.question === 'string' ? item.question : '',
      answer: typeof item?.answer === 'string' ? item.answer : '',
    }));
  }

  return HOME_FAQ_ITEMS.map((item, idx) => ({
    id: `builtin-faq-${idx + 1}`,
    question: item.question,
    answer: item.answer,
  }));
}
