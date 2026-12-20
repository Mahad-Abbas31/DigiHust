import {
  CountryCode,
  getCountries,
  getCountryCallingCode,
  parsePhoneNumberFromString,
} from 'libphonenumber-js/min';

export type { CountryCode };

export interface PhoneCountryOption {
  iso: CountryCode;
  dialCode: string;
  name: string;
}

export interface PhoneValidationResult {
  isValid: boolean;
  e164: string;
  formattedInternational: string;
}

export const DEFAULT_PHONE_COUNTRY: CountryCode = 'PK';

export const PRIORITY_PHONE_COUNTRIES: readonly CountryCode[] = [
  'PK',
  'US',
  'GB',
  'AE',
  'SA',
  'CA',
  'AU',
  'DE',
];

const MAX_PHONE_DIGITS = 15;

export function getCountryDisplayName(iso: CountryCode, locale = 'en'): string {
  try {
    if (typeof Intl !== 'undefined' && typeof Intl.DisplayNames === 'function') {
      const displayNames = new Intl.DisplayNames([locale, 'en'], { type: 'region' });
      const resolved = displayNames.of(iso);
      if (resolved) return resolved;
    }
  } catch {
    // Fall back to English/ISO below if locale is unsupported.
  }

  try {
    if (typeof Intl !== 'undefined' && typeof Intl.DisplayNames === 'function') {
      const fallbackNames = new Intl.DisplayNames(['en'], { type: 'region' });
      const resolved = fallbackNames.of(iso);
      if (resolved) return resolved;
    }
  } catch {
    // Ignore and return ISO code.
  }

  return iso;
}

export function getPhoneCountries(locale = 'en'): PhoneCountryOption[] {
  const allCountries = getCountries();
  const byIso = new Map<CountryCode, PhoneCountryOption>();

  for (const iso of allCountries) {
    byIso.set(iso, {
      iso,
      dialCode: getCountryCallingCode(iso),
      name: getCountryDisplayName(iso, locale),
    });
  }

  const prioritySet = new Set<CountryCode>(PRIORITY_PHONE_COUNTRIES);
  const priorityList: PhoneCountryOption[] = [];
  for (const iso of PRIORITY_PHONE_COUNTRIES) {
    const entry = byIso.get(iso);
    if (entry) priorityList.push(entry);
  }

  const rest = Array.from(byIso.values())
    .filter((entry) => !prioritySet.has(entry.iso))
    .sort((a, b) => a.name.localeCompare(b.name, locale || 'en'));

  return [...priorityList, ...rest];
}

export function sanitizePhoneInput(raw: string): string {
  let result = '';
  let digitCount = 0;

  for (const ch of raw) {
    if (ch >= '0' && ch <= '9') {
      if (digitCount < MAX_PHONE_DIGITS) {
        result += ch;
        digitCount += 1;
      }
    } else if (ch === ' ' || ch === '-' || ch === '(' || ch === ')') {
      result += ch;
    }
  }

  return result;
}

export function getPhonePlaceholder(country: CountryCode): string {
  return country === 'PK' ? '300 1234567' : '';
}

export function parseAndValidatePhone(
  raw: string,
  country: CountryCode
): PhoneValidationResult {
  const sanitized = sanitizePhoneInput(raw).trim();
  const digits = sanitized.replace(/[^0-9]/g, '');

  if (!digits) {
    return { isValid: false, e164: '', formattedInternational: '' };
  }

  const parsed = parsePhoneNumberFromString(sanitized, country);
  if (!parsed || !parsed.isValid() || parsed.countryCallingCode !== getCountryCallingCode(country)) {
    return { isValid: false, e164: '', formattedInternational: '' };
  }

  return {
    isValid: true,
    e164: parsed.number,
    formattedInternational: parsed.formatInternational(),
  };
}
