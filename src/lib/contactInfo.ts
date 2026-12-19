import type { SiteContent } from '../types';

export const DEFAULT_CONTACT_FALLBACKS = {
  email: 'digihust@gmail.com',
  phoneDisplay: '+92 322 6806396',
  phoneTel: '+923226806396',
  whatsappDisplay: '923001234567',
  whatsappDigits: '923001234567',
  linkedin: 'https://www.linkedin.com/company/digihust/',
  github: 'https://github.com/DigiHust-Official',
} as const;

export interface ResolvedContactInfo {
  email: string;
  phone: string;
  phoneTel: string;
  whatsapp: string;
  whatsappDigits: string;
  linkedin: string;
  github: string;
}

const SIMPLE_EMAIL_RE = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/;
const PHONE_CHARS_RE = /^[+\d\s().-]+$/;

function validateEmail(raw: unknown, fallback: string): string {
  if (typeof raw !== 'string') return fallback;
  const trimmed = raw.trim();
  if (!trimmed || !SIMPLE_EMAIL_RE.test(trimmed)) return fallback;
  return trimmed;
}

function validatePhoneLike(
  raw: unknown,
  fallbackDisplay: string,
  fallbackTel: string
): { display: string; tel: string; digits: string } {
  const fallbackDigits = fallbackTel.replace(/\D/g, '');
  if (typeof raw !== 'string') {
    return { display: fallbackDisplay, tel: fallbackTel, digits: fallbackDigits };
  }
  const trimmed = raw.trim();
  if (!trimmed || !PHONE_CHARS_RE.test(trimmed)) {
    return { display: fallbackDisplay, tel: fallbackTel, digits: fallbackDigits };
  }
  const digits = trimmed.replace(/\D/g, '');
  if (digits.length < 8 || digits.length > 15) {
    return { display: fallbackDisplay, tel: fallbackTel, digits: fallbackDigits };
  }
  const tel = trimmed.startsWith('+') ? `+${digits}` : digits;
  return { display: trimmed, tel, digits };
}

function validateHttpsUrl(raw: unknown, fallback: string): string {
  if (typeof raw !== 'string') return fallback;
  const trimmed = raw.trim();
  if (!trimmed || !/^https:\/\//i.test(trimmed)) return fallback;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' && parsed.hostname.length > 0) {
      return trimmed;
    }
  } catch {
    return fallback;
  }
  return fallback;
}

export function getGmailComposeUrl(email: string, encodedSubject?: string): string {
  const base = `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(email)}`;
  return encodedSubject ? `${base}&su=${encodedSubject}` : base;
}

export function getContactInfo(
  siteContent?: Pick<SiteContent, 'contact'> | null
): ResolvedContactInfo {
  const raw = siteContent?.contact;
  const email = validateEmail(raw?.email, DEFAULT_CONTACT_FALLBACKS.email);
  const phoneParsed = validatePhoneLike(
    raw?.phone,
    DEFAULT_CONTACT_FALLBACKS.phoneDisplay,
    DEFAULT_CONTACT_FALLBACKS.phoneTel
  );
  const whatsappParsed = validatePhoneLike(
    raw?.whatsapp,
    DEFAULT_CONTACT_FALLBACKS.whatsappDisplay,
    DEFAULT_CONTACT_FALLBACKS.whatsappDigits
  );
  const linkedin = validateHttpsUrl(raw?.linkedin, DEFAULT_CONTACT_FALLBACKS.linkedin);
  const github = validateHttpsUrl(raw?.github, DEFAULT_CONTACT_FALLBACKS.github);

  return {
    email,
    phone: phoneParsed.display,
    phoneTel: phoneParsed.tel,
    whatsapp: whatsappParsed.display,
    whatsappDigits: whatsappParsed.digits,
    linkedin,
    github,
  };
}
