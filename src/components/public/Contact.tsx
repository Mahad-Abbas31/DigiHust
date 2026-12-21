import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import {
  User,
  Mail,
  Building2,
  FileText,
  Paperclip,
  UploadCloud,
  ChevronDown,
  ArrowRight,
  ArrowLeft,
  CheckCircle2,
  Phone,
  MapPin,
  X,
  AlertCircle,
  ExternalLink,
  Loader2,
  Check,
  Copy,
} from 'lucide-react';
import './Contact.css';
import { SEOHead } from '../seo/SEOHead';
import { useApp } from '../../context/AppContext';
import { useLanguage } from '../../context/LanguageContext';
import { GroupId } from '../../types';
import { notificationService } from '../../lib/notificationService';
import { dbService } from '../../lib/dbService';
import { getContactInfo, getGmailComposeUrl } from '../../lib/contactInfo';
import {
  CountryCode,
  DEFAULT_PHONE_COUNTRY,
  getPhoneCountries,
  getPhonePlaceholder,
  parseAndValidatePhone,
  sanitizePhoneInput,
} from '../../lib/phoneValidation';
import {
  checkCustomBudgetMinimum,
  filterBudgetRangesByMinimum,
  formatBudgetMinimum,
  getBudgetMinimum,
} from '../../config/budgetMinimums';
import {
  validateEmailFormat,
  verifyEmailDomainDns,
  verifyEmailExistence,
  DISPOSABLE_EMAIL_DOMAINS,
} from '../../lib/emailVerification';
export { validateEmailFormat, verifyEmailDomainDns, verifyEmailExistence, DISPOSABLE_EMAIL_DOMAINS };

const CUSTOM_SCOPE_SERVICE_ID = 'other_custom_scope' as const;

interface ServiceOption {
  id: string;
  label: string;
}

const SERVICE_OPTIONS: readonly ServiceOption[] = [
  { id: 'website_fullstack', label: 'Website / Full-Stack App' },
  { id: 'ui_ux_design', label: 'UI/UX Design & Wireframing' },
  { id: 'graphic_brand', label: 'Graphic Design & Brand Identity' },
  { id: 'ai_automation', label: 'AI & Workflow Automation' },
  { id: 'lead_gen_funnel', label: 'Lead Generation & Funnel Building' },
  { id: 'video_motion', label: 'Video Editing & Motion Graphics' },
  { id: 'digital_marketing_seo', label: 'Digital Marketing & SEO' },
  { id: 'cybersecurity_audit', label: 'Cybersecurity Audit' },
  { id: 'bi_data_intelligence', label: 'BI & Data Intelligence' },
  { id: CUSTOM_SCOPE_SERVICE_ID, label: 'Other Custom Scope' },
];

const CUSTOM_SCOPE_SERVICE_LABEL =
  SERVICE_OPTIONS.find((opt) => opt.id === CUSTOM_SCOPE_SERVICE_ID)?.label || 'Other Custom Scope';

const SERVICES = SERVICE_OPTIONS.map((opt) => opt.label);

const STEP_HEADERS: Record<number, { title: string; subtitle: string }> = {
  1: {
    title: 'Tell us about yourself',
    subtitle: "We'll get back to you with the right team and next steps  usually within 24 hours.",
  },
  2: {
    title: 'Select Squad Capabilities',
    subtitle: 'Choose the specialized disciplines and engineering services your solution needs.',
  },
  3: {
    title: 'Execution & Delivery Stage',
    subtitle: 'Specify your current product milestone and operational preferences.',
  },
  4: {
    title: 'Review Your Request',
    subtitle: 'Verify your requirements before dispatching to our engineering leads.',
  },
};

export interface CurrencyConfig {
  code: string;
  symbol: string;
  name: string;
  ranges: string[];
  approxUsdMultiplier: number;
}

export const CURRENCY_CONFIGS: Record<string, CurrencyConfig> = {
  USD: {
    code: 'USD',
    symbol: '$',
    name: 'USD ($)',
    ranges: [
      'Select a range',
      'Under $1,000',
      '$1,000 – $3,000',
      '$3,000 – $7,500',
      '$7,500 – $15,000',
      '$15,000+',
      'Flexible / Undecided',
    ],
    approxUsdMultiplier: 1,
  },
  PKR: {
    code: 'PKR',
    symbol: 'PKR',
    name: 'PKR (Rs)',
    ranges: [
      'Select a range',
      'Under PKR 150,000',
      'PKR 150,000 – PKR 500,000',
      'PKR 500,000 – PKR 1,500,000',
      'PKR 1,500,000 – PKR 3,000,000',
      'PKR 3,000,000+',
      'Flexible / Undecided',
    ],
    approxUsdMultiplier: 0.0036,
  },
  EUR: {
    code: 'EUR',
    symbol: '€',
    name: 'EUR (€)',
    ranges: [
      'Select a range',
      'Under €1,000',
      '€1,000 – €3,000',
      '€3,000 – €7,500',
      '€7,500 – €15,000',
      '€15,000+',
      'Flexible / Undecided',
    ],
    approxUsdMultiplier: 1.08,
  },
  GBP: {
    code: 'GBP',
    symbol: '£',
    name: 'GBP (£)',
    ranges: [
      'Select a range',
      'Under £800',
      '£800 – £2,500',
      '£2,500 – £6,000',
      '£6,000 – £12,000',
      '£12,000+',
      'Flexible / Undecided',
    ],
    approxUsdMultiplier: 1.28,
  },
  AED: {
    code: 'AED',
    symbol: 'AED',
    name: 'AED (AED)',
    ranges: [
      'Select a range',
      'Under AED 3,500',
      'AED 3,500 – AED 10,000',
      'AED 10,000 – AED 25,000',
      'AED 25,000 – AED 50,000',
      'AED 50,000+',
      'Flexible / Undecided',
    ],
    approxUsdMultiplier: 0.27,
  },
  SAR: {
    code: 'SAR',
    symbol: 'SAR',
    name: 'SAR (SAR)',
    ranges: [
      'Select a range',
      'Under SAR 3,500',
      'SAR 3,500 – SAR 10,000',
      'SAR 10,000 – SAR 25,000',
      'SAR 25,000 – SAR 50,000',
      'SAR 50,000+',
      'Flexible / Undecided',
    ],
    approxUsdMultiplier: 0.27,
  },
  CAD: {
    code: 'CAD',
    symbol: 'C$',
    name: 'CAD (C$)',
    ranges: [
      'Select a range',
      'Under C$1,500',
      'C$1,500 – C$4,000',
      'C$4,000 – C$10,000',
      'C$10,000 – C$20,000',
      'C$20,000+',
      'Flexible / Undecided',
    ],
    approxUsdMultiplier: 0.73,
  },
  AUD: {
    code: 'AUD',
    symbol: 'A$',
    name: 'AUD (A$)',
    ranges: [
      'Select a range',
      'Under A$1,500',
      'A$1,500 – A$4,500',
      'A$4,500 – A$11,000',
      'A$11,000 – A$22,000',
      'A$22,000+',
      'Flexible / Undecided',
    ],
    approxUsdMultiplier: 0.65,
  },
};

const TIMELINE_OPTIONS = [
  'Select a timeframe',
  'Urgent (Under 2 weeks)',
  '1 Month',
  '1 – 3 Months',
  '3 – 6 Months',
  'Flexible',
];

const STAGE_OPTIONS = [
  'New Idea / Exploration',
  'Wireframes / Specs Ready',
  'Existing MVP Needing Scale',
  'Enterprise System Migration',
];

export const validateFullName = (name: string): { isValid: boolean; error?: string } => {
  const trimmed = name.trim();
  if (!trimmed) {
    return { isValid: false, error: 'Please enter your full name' };
  }
  if (/\d/.test(trimmed)) {
    return { isValid: false, error: 'Name cannot contain numbers. Only letters are allowed.' };
  }
  // Strictly letters (English and accented Latin) and spaces  no symbols like '_-+= or punctuation
  if (!/^[a-zA-Z\u00C0-\u024F\s]+$/.test(trimmed)) {
    return { isValid: false, error: 'Name cannot contain symbols or special characters. Only letters and spaces are allowed.' };
  }
  if (trimmed.length < 2) {
    return { isValid: false, error: 'Name must be at least 2 letters' };
  }
  if (trimmed.length > 60) {
    return { isValid: false, error: 'Name cannot exceed 60 characters' };
  }
  return { isValid: true };
};

export const validatePhoneNumber = (
  phone: string,
  country: CountryCode = DEFAULT_PHONE_COUNTRY
): { isValid: boolean; error?: string } => {
  const result = parseAndValidatePhone(phone, country);
  if (!result.isValid) {
    return { isValid: false, error: `Enter a valid phone number for ${country}.` };
  }
  return { isValid: true };
};

type FieldCheck = { isValid: boolean; error?: string };

const DESCRIPTION_MIN = 20;
const DESCRIPTION_MAX = 500;
const CUSTOM_SCOPE_MIN = 10;
const CUSTOM_SCOPE_MAX = 300;
const ATTACHMENT_MAX_MB = 15;
const ATTACHMENT_EXTENSIONS = ['pdf', 'zip', 'png', 'jpg', 'jpeg', 'docx'];
const ATTACHMENT_MIME_TYPES = [
  'application/pdf',
  'application/zip',
  'application/x-zip',
  'application/x-zip-compressed',
  'multipart/x-zip',
  'image/png',
  'image/jpeg',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
];

// Optional field: only validated when the user typed something.
const validateCompany = (company: string): FieldCheck => {
  const trimmed = company.trim();
  if (!trimmed) return { isValid: true };
  if (trimmed.length < 2) {
    return { isValid: false, error: 'Company name must be at least 2 characters' };
  }
  if (trimmed.length > 100) {
    return { isValid: false, error: 'Company name cannot exceed 100 characters' };
  }
  if (!/\p{L}/u.test(trimmed)) {
    return { isValid: false, error: 'Company name must contain at least one letter' };
  }
  return { isValid: true };
};

// `prefill` is the auto-generated header added from URL params; it doesn't count toward the minimum.
const validateDescription = (description: string, prefill: string): FieldCheck => {
  const ownText = prefill && description.startsWith(prefill) ? description.slice(prefill.length) : description;
  const length = ownText.trim().length;
  if (length === 0) {
    return { isValid: false, error: 'Please describe your project' };
  }
  if (length < DESCRIPTION_MIN) {
    return { isValid: false, error: `Please describe your project in at least ${DESCRIPTION_MIN} characters` };
  }
  if (description.length > DESCRIPTION_MAX) {
    return { isValid: false, error: `Description cannot exceed ${DESCRIPTION_MAX} characters` };
  }
  return { isValid: true };
};

const validateCustomBudget = (
  amount: string,
  currency = 'USD',
  belowMinTemplate = 'Minimum budget is {currency} {amount}.'
): FieldCheck => {
  const check = checkCustomBudgetMinimum(amount, currency);
  if (check.isValid) return { isValid: true };
  if (check.reason === 'empty') {
    return { isValid: false, error: 'Please specify your target budget amount' };
  }
  if (check.reason === 'invalid_number') {
    return { isValid: false, error: 'Budget must be a number greater than 0' };
  }
  return {
    isValid: false,
    error: belowMinTemplate
      .replace('{currency}', currency)
      .replace('{amount}', formatBudgetMinimum(check.minimum)),
  };
};

const validateCustomScope = (
  value: string,
  selected: boolean,
  minError = 'Please describe your custom scope (at least 10 characters).'
): FieldCheck => {
  if (!selected) return { isValid: true };
  const trimmedLength = value.trim().length;
  if (trimmedLength < CUSTOM_SCOPE_MIN) {
    return { isValid: false, error: minError };
  }
  if (trimmedLength > CUSTOM_SCOPE_MAX) {
    return { isValid: false, error: `Custom scope cannot exceed ${CUSTOM_SCOPE_MAX} characters` };
  }
  return { isValid: true };
};

const validateAttachment = (file: File | null): FieldCheck => {
  if (!file) return { isValid: true };
  const ext = file.name.includes('.') ? file.name.split('.').pop()!.toLowerCase() : '';
  // Some OSes report an empty MIME type, so only reject when one is present and not allowed.
  if (!ATTACHMENT_EXTENSIONS.includes(ext) || (file.type && !ATTACHMENT_MIME_TYPES.includes(file.type))) {
    return { isValid: false, error: 'Only PDF, ZIP, PNG, JPG or DOCX files are allowed' };
  }
  if (file.size === 0) {
    return { isValid: false, error: 'The selected file is empty' };
  }
  if (file.size > ATTACHMENT_MAX_MB * 1024 * 1024) {
    return { isValid: false, error: `File size exceeds ${ATTACHMENT_MAX_MB}MB limit` };
  }
  return { isValid: true };
};

function useInfoSectionReveal(
  ref: React.RefObject<HTMLElement | null>,
  prefersReduced: boolean
): boolean {
  const [revealed, setRevealed] = useState<boolean>(
    () =>
      typeof window === 'undefined' ||
      typeof IntersectionObserver === 'undefined' ||
      prefersReduced
  );

  useEffect(() => {
    if (prefersReduced || revealed) {
      setRevealed(true);
      return;
    }
    const node = ref.current;
    if (!node || typeof IntersectionObserver === 'undefined') {
      setRevealed(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (entry && entry.isIntersecting) {
          setRevealed(true);
          observer.disconnect();
        }
      },
      { threshold: 0.2 }
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [ref, prefersReduced, revealed]);

  return prefersReduced || revealed;
}

const CONTACT_PROCESS_STEPS = [
  {
    num: '01',
    title: 'Requirements Review',
    description: 'A Group Leader assesses technical specifications and capacity.',
  },
  {
    num: '02',
    title: 'Scoped Proposal',
    description: 'You receive transparent milestone pricing and squad assembly plan.',
  },
  {
    num: '03',
    title: 'Kickoff Sprint',
    description: 'Work begins with live staging previews and dedicated PM check-ins.',
  },
] as const;

export const Contact: React.FC = () => {
  const [searchParams] = useSearchParams();
  const projectParam = searchParams.get('project');
  const serviceParam = searchParams.get('service');
  const servicesFlowParam = searchParams.get('services');
  const deliverablesParam = searchParams.get('deliverables');
  const stageParam = searchParams.get('stage');
  const timelineParam = searchParams.get('timeline');

  const [step, setStep] = useState<number>(1);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const customScopeTextareaRef = useRef<HTMLTextAreaElement>(null);
  const shouldFocusCustomScopeRef = useRef<boolean>(false);

  const [form, setForm] = useState({
    name: '',
    email: '',
    phone: '',
    company: '',
    description: '',
    budget: '',
    timeline: '',
    services: ['Website / Full-Stack App'],
    customScope: '',
    stage: 'New Idea / Exploration',
    ndaRequired: false,
    file: null as File | null,
    honeypot: '',
  });

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [copiedEmail, setCopiedEmail] = useState<boolean>(false);
  // Auto-generated brief header from URL params; excluded from the description length check.
  const descriptionPrefillRef = useRef<string>('');
  const prefersReducedMotion = useReducedMotion();
  const infoSectionRef = useRef<HTMLDivElement>(null);
  const infoRevealed = useInfoSectionReveal(infoSectionRef, Boolean(prefersReducedMotion));
  // Move focus to the confirmation heading when it mounts so screen readers announce it.
  const successHeadingRef = useCallback((el: HTMLHeadingElement | null) => {
    el?.focus();
  }, []);

  const [selectedCurrency, setSelectedCurrency] = useState<string>('USD');
  const [phoneCountry, setPhoneCountry] = useState<CountryCode>(DEFAULT_PHONE_COUNTRY);
  const [budgetMode, setBudgetMode] = useState<'range' | 'custom'>('range');
  const [customBudgetAmount, setCustomBudgetAmount] = useState<string>('');
  const [isValidatingEmail, setIsValidatingEmail] = useState<boolean>(false);
  const [verifiedEmail, setVerifiedEmail] = useState<string | null>(null);
  const [emailSuggestion, setEmailSuggestion] = useState<string | null>(null);

  const { submitLead, siteContent, showToast } = useApp();
  const { language, t } = useLanguage();
  const phoneCountries = useMemo(() => getPhoneCountries(language), [language]);
  const selectedPhoneCountryOption = useMemo(
    () => phoneCountries.find((c) => c.iso === phoneCountry) || phoneCountries[0],
    [phoneCountries, phoneCountry]
  );
  const eligibleBudgetRanges = useMemo(
    () =>
      filterBudgetRangesByMinimum(
        (CURRENCY_CONFIGS[selectedCurrency] || CURRENCY_CONFIGS.USD).ranges,
        selectedCurrency
      ),
    [selectedCurrency]
  );
  const currentBudgetMinimum = getBudgetMinimum(selectedCurrency);

  const validatePhoneForCountry = useCallback(
    (rawPhone: string, country: CountryCode): FieldCheck => {
      const result = parseAndValidatePhone(rawPhone, country);
      if (result.isValid) return { isValid: true };
      const countryName =
        phoneCountries.find((c) => c.iso === country)?.name || country;
      return {
        isValid: false,
        error: t('contact_phone_invalid').replace('{country}', countryName),
      };
    },
    [phoneCountries, t]
  );
  const contactInfo = getContactInfo(siteContent);
  const emailComposeUrl = getGmailComposeUrl(contactInfo.email);

  const resolvedContactIllustration = (() => {
    const custom = siteContent?.customImages?.contactFormImage;
    const cIllustration = siteContent?.contact?.illustrationUrl;
    const cFormImg = siteContent?.contact?.formImageUrl;
    const directIllustration = siteContent?.contactIllustrationUrl;

    for (const candidate of [custom, cIllustration, cFormImg, directIllustration]) {
      if (candidate && typeof candidate === 'string' && candidate.trim() !== '' && candidate !== '/contact-illustration.png') {
        return candidate;
      }
    }
    return custom || cIllustration || cFormImg || directIllustration || '/contact-illustration.png';
  })();

  const mapServiceToContactOption = useCallback((rawName: string): string => {
    const lower = rawName.toLowerCase();
    if (lower.includes('dev') || lower.includes('web') || lower.includes('app') || lower.includes('engineer')) {
      return 'Website / Full-Stack App';
    }
    if (lower.includes('ui') || lower.includes('ux') || lower.includes('creative') || lower.includes('design') || lower.includes('brand')) {
      return 'UI/UX & Brand Identity';
    }
    if (lower.includes('ai') || lower.includes('auto')) {
      return 'AI & Workflow Automation';
    }
    if (lower.includes('market') || lower.includes('seo') || lower.includes('growth')) {
      return 'Digital Marketing & SEO';
    }
    if (lower.includes('cyber') || lower.includes('sec')) {
      return 'Cybersecurity Audit';
    }
    if (lower.includes('data') || lower.includes('bi') || lower.includes('analytic')) {
      return 'BI & Data Intelligence';
    }
    return rawName;
  }, []);

  useEffect(() => {
    const incomingServicesRaw = servicesFlowParam
      ? servicesFlowParam.split(',').map((s) => s.trim()).filter(Boolean)
      : serviceParam
        ? [serviceParam]
        : [];

    const mappedServices = Array.from(
      new Set(incomingServicesRaw.map(mapServiceToContactOption))
    ).filter((s) => SERVICES.includes(s));

    const deliverablesList = deliverablesParam
      ? deliverablesParam.split(',').map((d) => d.trim()).filter(Boolean)
      : [];

    let mappedTimeline = '';
    if (timelineParam) {
      if (timelineParam.toLowerCase().includes('urgent')) mappedTimeline = 'Urgent (Under 2 weeks)';
      else if (timelineParam.includes('1 Month')) mappedTimeline = '1 Month';
      else if (timelineParam.includes('1 – 3') || timelineParam.includes('1 | 3')) mappedTimeline = '1 – 3 Months';
      else if (timelineParam.includes('3 – 6') || timelineParam.includes('3+')) mappedTimeline = '3 – 6 Months';
      else if (timelineParam.toLowerCase().includes('flexible')) mappedTimeline = 'Flexible';
    }

    if (projectParam || incomingServicesRaw.length > 0 || deliverablesList.length > 0 || stageParam) {
      setForm((prev) => {
        const summaryLines: string[] = [];
        if (projectParam) summaryLines.push(`Referenced Case Study: "${projectParam}"`);
        if (stageParam) summaryLines.push(`Project Stage: ${stageParam}`);
        if (deliverablesList.length > 0) summaryLines.push(`Selected Deliverables: ${deliverablesList.join(', ')}`);

        const autoBrief =
          summaryLines.length > 0
            ? `${summaryLines.join('\n')}\n\nProject Goals & Context:\n`
            : prev.description;
        if (!prev.description && summaryLines.length > 0) {
          descriptionPrefillRef.current = autoBrief;
        }

        return {
          ...prev,
          services: mappedServices.length > 0 ? mappedServices : prev.services,
          timeline: mappedTimeline || prev.timeline,
          description: prev.description ? prev.description : autoBrief,
        };
      });
    }
  }, [projectParam, serviceParam, servicesFlowParam, deliverablesParam, stageParam, timelineParam, mapServiceToContactOption]);

  const isCustomScopeSelected = form.services.includes(CUSTOM_SCOPE_SERVICE_LABEL);

  useEffect(() => {
    if (isCustomScopeSelected && shouldFocusCustomScopeRef.current) {
      shouldFocusCustomScopeRef.current = false;
      requestAnimationFrame(() => {
        customScopeTextareaRef.current?.focus();
      });
    }
  }, [isCustomScopeSelected]);

  const toggleService = (option: ServiceOption) => {
    const isCustomOption = option.id === CUSTOM_SCOPE_SERVICE_ID;
    const currentlySelected = form.services.includes(option.label);

    if (currentlySelected && form.services.length === 1) return;

    if (isCustomOption) {
      if (currentlySelected) {
        shouldFocusCustomScopeRef.current = false;
        setErrors((prev) => {
          if (!('customScope' in prev)) return prev;
          const copy = { ...prev };
          delete copy.customScope;
          return copy;
        });
      } else {
        shouldFocusCustomScopeRef.current = true;
      }
    }

    setForm((prev) => {
      const exists = prev.services.includes(option.label);
      if (exists && prev.services.length === 1) return prev;
      const updated = exists
        ? prev.services.filter((s) => s !== option.label)
        : [...prev.services, option.label];
      return {
        ...prev,
        services: updated,
        customScope: isCustomOption && exists ? '' : prev.customScope,
      };
    });
  };

  const handleEmailBlur = async () => {
    const trimmed = form.email.trim();
    if (!trimmed) {
      setEmailSuggestion(null);
      return;
    }

    const formatCheck = validateEmailFormat(trimmed);
    if (!formatCheck.isValid) {
      setErrors((prev) => ({ ...prev, email: formatCheck.error! }));
      setEmailSuggestion(formatCheck.suggestion || null);
      setVerifiedEmail(null);
      return;
    }

    setEmailSuggestion(null);
    if (verifiedEmail === trimmed) return;

    setIsValidatingEmail(true);
    const existenceCheck = await verifyEmailExistence(trimmed);
    setIsValidatingEmail(false);

    if (!existenceCheck.exists) {
      setErrors((prev) => ({
        ...prev,
        email: existenceCheck.message || 'This email account does not exist on the internet. Please check your spelling and retype it.',
      }));
      setVerifiedEmail(null);
    } else {
      setVerifiedEmail(trimmed);
      setErrors((prev) => {
        const copy = { ...prev };
        delete copy.email;
        return copy;
      });
    }
  };

  const applyEmailSuggestion = (suggestion: string) => {
    setForm((prev) => ({ ...prev, email: suggestion }));
    setEmailSuggestion(null);
    setErrors((prev) => {
      const copy = { ...prev };
      delete copy.email;
      return copy;
    });
    setIsValidatingEmail(true);
    verifyEmailExistence(suggestion).then((res) => {
      setIsValidatingEmail(false);
      if (res.exists) {
        setVerifiedEmail(suggestion);
      } else {
        setErrors((prev) => ({
          ...prev,
          email: res.message || 'This email account does not exist on the internet. Please retype it.',
        }));
      }
    });
  };

  const getEffectiveBudget = useCallback(() => {
    if (budgetMode === 'custom') {
      return customBudgetAmount.trim() ? `${selectedCurrency} ${customBudgetAmount.trim()}` : '';
    }
    return form.budget;
  }, [budgetMode, customBudgetAmount, selectedCurrency, form.budget]);

  const validateStep1Sync = (): { isValid: boolean; domain?: string } => {
    const errs: Record<string, string> = {};

    // 1. Strict Name Validation: Only letters and spaces (reject numbers and symbols)
    const nameCheck = validateFullName(form.name);
    if (!nameCheck.isValid) {
      errs.name = nameCheck.error!;
    }

    // 2. Strict Email Validation: RFC syntax, Gmail 6-30 char limit & symbols, typos, and disposable domains
    const emailCheck = validateEmailFormat(form.email);
    if (!emailCheck.isValid) {
      errs.email = emailCheck.error!;
      if (emailCheck.suggestion) {
        setEmailSuggestion(emailCheck.suggestion);
      }
    } else {
      setEmailSuggestion(null);
    }

    // 3. Strict Phone / WhatsApp Validation (per selected country)
    const phoneCheck = validatePhoneForCountry(form.phone, phoneCountry);
    if (!phoneCheck.isValid) {
      errs.phone = phoneCheck.error!;
    }

    const companyCheck = validateCompany(form.company);
    if (!companyCheck.isValid) {
      errs.company = companyCheck.error!;
    }

    const descriptionCheck = validateDescription(form.description, descriptionPrefillRef.current);
    if (!descriptionCheck.isValid) {
      errs.description = descriptionCheck.error!;
    }

    if (budgetMode === 'range') {
      if (!form.budget || form.budget === 'Select a range' || !eligibleBudgetRanges.includes(form.budget)) {
        errs.budget = 'Please select a target budget range';
      }
    } else {
      const budgetCheck = validateCustomBudget(
        customBudgetAmount,
        selectedCurrency,
        t('contact_budget_below_min')
      );
      if (!budgetCheck.isValid) {
        errs.budget = budgetCheck.error!;
      }
    }

    if (!form.timeline || form.timeline === 'Select a timeframe') {
      errs.timeline = 'Please select a completion window';
    }

    setErrors(errs);
    return { isValid: Object.keys(errs).length === 0, domain: emailCheck.domain };
  };

  const validateStep2Sync = (): boolean => {
    const errs: Record<string, string> = {};
    if (form.services.length === 0) {
      errs.services = 'Please select at least one capability';
    }
    const customScopeCheck = validateCustomScope(
      form.customScope,
      isCustomScopeSelected,
      t('contact_custom_scope_error')
    );
    if (!customScopeCheck.isValid) {
      errs.customScope = customScopeCheck.error!;
    }
    if (Object.keys(errs).length > 0) {
      setErrors(errs);
      if (errs.customScope) {
        requestAnimationFrame(() => customScopeTextareaRef.current?.focus());
      }
      return false;
    }
    return true;
  };

  const validateStep3Sync = (): boolean => {
    const errs: Record<string, string> = {};
    if (!STAGE_OPTIONS.includes(form.stage)) {
      errs.stage = 'Please select your current project stage';
    }
    const fileCheck = validateAttachment(form.file);
    if (!fileCheck.isValid) {
      errs.file = fileCheck.error!;
    }
    if (Object.keys(errs).length > 0) {
      setErrors(errs);
      return false;
    }
    return true;
  };

  // Sets or clears a single field's error (used by on-blur validation).
  const applyFieldCheck = (field: string, check: FieldCheck) => {
    setErrors((prev) => {
      if (!check.isValid) return { ...prev, [field]: check.error! };
      if (!(field in prev)) return prev;
      const copy = { ...prev };
      delete copy[field];
      return copy;
    });
  };

  const fieldErrorProps = (field: string) => ({
    'aria-invalid': Boolean(errors[field]),
    'aria-describedby': errors[field] ? `contact-${field}-error` : undefined,
  });

  const handleNextStep = async () => {
    if (step === 1) {
      const { isValid } = validateStep1Sync();
      if (!isValid) return;

      const trimmedEmail = form.email.trim();
      // 3. Email Existence & Mailbox Verification on the Internet
      if (verifiedEmail !== trimmedEmail) {
        setIsValidatingEmail(true);
        const existenceCheck = await verifyEmailExistence(trimmedEmail);
        setIsValidatingEmail(false);

        if (!existenceCheck.exists) {
          setErrors((prev) => ({
            ...prev,
            email: existenceCheck.message || 'This email account does not exist on the internet. Please check your spelling and retype it.',
          }));
          return;
        }
        setVerifiedEmail(trimmedEmail);
      }

      setErrors({});
      setStep(2);
    } else if (step === 2) {
      if (!validateStep2Sync()) return;
      setErrors({});
      setStep(3);
    } else if (step === 3) {
      if (!validateStep3Sync()) return;
      setErrors({});
      setStep(4);
    }
  };

  const handlePrevStep = () => {
    if (step > 1) {
      setErrors({});
      setStep(step - 1);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const fileCheck = validateAttachment(file);
      if (!fileCheck.isValid) {
        setErrors((prev) => ({ ...prev, file: fileCheck.error! }));
        e.target.value = '';
        return;
      }
      setErrors((prev) => {
        const copy = { ...prev };
        delete copy.file;
        return copy;
      });
      setForm((prev) => ({ ...prev, file }));
    }
  };

  const removeFile = () => {
    setForm((prev) => ({ ...prev, file: null }));
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleSubmitLead = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (form.honeypot) return;

    const { isValid } = validateStep1Sync();
    if (!isValid) {
      setStep(1);
      return;
    }
    if (!validateStep2Sync()) {
      setStep(2);
      return;
    }
    if (!validateStep3Sync()) {
      setStep(3);
      return;
    }

    const trimmedEmail = form.email.trim();
    // Verify email existence before submission if not already verified
    if (verifiedEmail !== trimmedEmail) {
      setIsSubmitting(true);
      setIsValidatingEmail(true);
      const existenceCheck = await verifyEmailExistence(trimmedEmail);
      setIsValidatingEmail(false);

      if (!existenceCheck.exists) {
        setIsSubmitting(false);
        setErrors((prev) => ({
          ...prev,
          email: existenceCheck.message || 'This email account does not exist on the internet. Please check your spelling and retype it.',
        }));
        setStep(1);
        return;
      }
      setVerifiedEmail(trimmedEmail);
    }

    setIsSubmitting(true);

    try {
      // 1. Upload attached document to Supabase Storage if present
      let uploadedAttachmentUrl = '';
      let uploadedAttachmentName = '';

      if (form.file) {
        try {
          const uploadRes = await dbService.uploadLeadAttachment(form.file);
          if (uploadRes?.url) {
            uploadedAttachmentUrl = uploadRes.url;
            uploadedAttachmentName = uploadRes.name;
          }
        } catch (uploadErr) {
          console.warn('Lead file upload warning:', uploadErr);
        }
      }

      const effectiveBudget = getEffectiveBudget();

      const groupMap: Record<string, GroupId> = {
        'Website / Full-Stack App': 'tech',
        'UI/UX Design & Wireframing': 'creative',
        'Graphic Design & Brand Identity': 'creative',
        'AI & Workflow Automation': 'data',
        'Lead Generation & Funnel Building': 'growth',
        'Video Editing & Motion Graphics': 'creative',
        'Digital Marketing & SEO': 'growth',
        'Cybersecurity Audit': 'tech',
        'BI & Data Intelligence': 'data',
        'Other Custom Scope': 'tech',
      };

      const targetGroupId: GroupId = groupMap[form.services[0]] || 'tech';
      const currConfig = CURRENCY_CONFIGS[selectedCurrency] || CURRENCY_CONFIGS.USD;
      let rawBudget = 3000;
      if (budgetMode === 'custom') {
        const parsed = parseFloat(customBudgetAmount.replace(/[^0-9.]/g, '')) || 3000;
        rawBudget = Math.round(parsed * currConfig.approxUsdMultiplier);
      } else {
        const budgetMap: Record<string, number> = {
          'Under $1,000': 1000,
          '$1,000 – $3,000': 3000,
          '$3,000 – $7,500': 7500,
          '$7,500 – $15,000': 15000,
          '$15,000+': 25000,
          'Flexible / Undecided': 5000,
        };
        rawBudget = budgetMap[form.budget] || 3000;
      }

      const parsedPhone = parseAndValidatePhone(form.phone, phoneCountry);
      const cleanPhone = parsedPhone.isValid ? parsedPhone.e164 : form.phone.trim();
      const trimmedCustomScope = isCustomScopeSelected ? form.customScope.trim() : '';
      const submittedScopeDescription = trimmedCustomScope
        ? `${form.description}\nCustom scope: ${trimmedCustomScope}`
        : form.description;

      const newLeadData = {
        title: `${form.company || form.name} | ${form.services[0]}`,
        clientName: form.name,
        clientCompany: form.company || undefined,
        clientEmail: form.email,
        clientPhone: cleanPhone,
        phone: cleanPhone,
        brief: `${projectParam ? `[Referenced Case Study: ${projectParam}]\n\n` : ''}${submittedScopeDescription}\n\nClient Phone / WhatsApp: ${cleanPhone}\nServices: ${form.services.join(', ')}\nTimeline: ${form.timeline}\nBudget: ${effectiveBudget} (${selectedCurrency})\nStage: ${form.stage}\nNDA Requested: ${form.ndaRequired ? 'Yes' : 'No'}${uploadedAttachmentUrl ? `\nAttached Document: ${uploadedAttachmentName} (${uploadedAttachmentUrl})` : form.file ? `\nAttached: ${form.file.name}` : ''}`,
        budgetEstimate: rawBudget,
        budgetRange: effectiveBudget,
        timeline: form.timeline,
        currency: selectedCurrency,
        attachmentUrl: uploadedAttachmentUrl,
        attachmentName: uploadedAttachmentName || form.file?.name,
        status: 'new_lead' as const,
        suggestedGroupId: targetGroupId,
        targetGroupId: targetGroupId,
        groupId: targetGroupId,
        scopeDescription: submittedScopeDescription,
        assignedSpecialistIds: [],
        rating: 5.0,
      };

      // 1. Submit lead to AppContext & Supabase (management portal)
      const saveResult = await submitLead(newLeadData);
      if (!saveResult.success) {
        // LOGIC-002: not saved — keep the form and the user's input
        showToast(saveResult.error || 'We could not send your request. Please try again.', 'error', 'Not Sent');
        setIsSubmitting(false);
        return;
      }

      // 2. Dispatch detailed lead alert to management email (digihust@gmail.com)
      try {
        await notificationService.dispatchLeadEmail({
          name: form.name,
          email: form.email,
          clientPhone: cleanPhone,
          phone: cleanPhone,
          company: form.company,
          services: form.services,
          currency: selectedCurrency,
          budget: effectiveBudget,
          timeline: form.timeline,
          description: `${projectParam ? `[Referenced Case Study: ${projectParam}]\n\n` : ''}${submittedScopeDescription}\nStage: ${form.stage}`,
          attachmentName: uploadedAttachmentName || form.file?.name,
          attachmentUrl: uploadedAttachmentUrl,
        });
      } catch (emailErr) {
        console.warn('Contact Form EmailJS dispatch warning:', emailErr);
      }

      // 3. Dispatch confirmation email directly to client's inbox
      try {
        await notificationService.dispatchClientConfirmationEmail({
          name: form.name,
          email: form.email,
          clientPhone: cleanPhone,
          phone: cleanPhone,
          company: form.company,
          services: form.services,
          currency: selectedCurrency,
          budget: effectiveBudget,
          timeline: form.timeline,
          description: submittedScopeDescription,
          attachmentName: uploadedAttachmentName || form.file?.name,
          attachmentUrl: uploadedAttachmentUrl,
        });
      } catch (clientEmailErr) {
        console.warn('Client confirmation email dispatch warning:', clientEmailErr);
      }

      // 4. Automated background WhatsApp dispatch to DigiHust Leadership (internal, never shown to the user)
      try {
        await notificationService.dispatchLeadWhatsApp({
          name: form.name,
          email: form.email,
          clientPhone: cleanPhone,
          phone: cleanPhone,
          company: form.company,
          services: form.services,
          currency: selectedCurrency,
          budget: effectiveBudget,
          timeline: form.timeline,
          description: `${projectParam ? `[Referenced Case Study: ${projectParam}]\n\n` : ''}${submittedScopeDescription}\nStage: ${form.stage}`,
          attachmentName: uploadedAttachmentName || form.file?.name,
          attachmentUrl: uploadedAttachmentUrl,
        });
      } catch (waErr) {
        console.warn('Background WhatsApp automated dispatch warning:', waErr);
      }
    } catch (err) {
      console.warn('Lead submission warning:', err);
      // LOGIC-002: an unexpected failure is not a success
      showToast('We could not send your request. Please try again.', 'error', 'Not Sent');
      setIsSubmitting(false);
      return;
    }

    setIsSubmitting(false);
    setSubmitted(true);
  };

  return (
    <div data-hero="true" className="min-h-screen bg-[#F4F8FA] dark:bg-[var(--bg-page)] text-[var(--text-body)] pt-24 sm:pt-28 pb-16 px-4 sm:px-6 lg:px-8 relative overflow-hidden">
      <SEOHead
        title="Get a Quote & Start a Project | DigiHust"
        description="Submit your digital project scope for web development, UI/UX, AI automation, or cybersecurity. Receive a clear structured proposal within 24 hours."
      />

      {/* Decorative soft wave backdrop in bottom-right corner */}
      <div className="absolute -bottom-16 -right-16 w-96 h-96 pointer-events-none opacity-40 dark:opacity-10 z-0">
        <svg viewBox="0 0 400 400" fill="none" xmlns="http://www.w3.org/2000/svg">
          <path d="M400,200 Q300,150 250,250 T100,300 T0,400 L400,400 Z" fill="#D0EBF0" />
          <path d="M400,120 Q280,180 200,280 T40,380 L400,400 Z" fill="#E2F4F7" opacity="0.6" />
        </svg>
      </div>

      <div className="max-w-5xl mx-auto relative z-10">
        {/* ── HEADING BEFORE THE FORM ── */}
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4 }}
          className="mb-8 sm:mb-10 text-center"
        >
          <h1 className="font-display font-extrabold text-3xl sm:text-4xl lg:text-5xl text-[#022B3A] dark:text-white tracking-tight mb-3 max-w-[860px] mx-auto [text-wrap:balance]">
            Let&apos;s Build Something Great.
          </h1>
          <p className="text-sm sm:text-base text-[#64748B] dark:text-[var(--text-muted)] max-w-[680px] mx-auto leading-relaxed">
            Share your goals, timeline, and requirements. Our engineering and creative leads review every intake and provide a transparent milestone proposal within 24 hours.
          </p>
        </motion.div>

        <AnimatePresence mode="wait">
          {submitted ? (
            /* ── SUCCESS STATE ── */
            <motion.section
              key="success"
              aria-labelledby="contact-success-heading"
              initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, ease: 'easeOut' }}
              className="max-w-md mx-auto text-center rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-6 py-10 sm:px-10 sm:py-12 mb-6"
            >
              <span className="mx-auto mb-5 flex h-12 w-12 items-center justify-center rounded-full bg-[var(--brand-teal-subtle)] text-[var(--brand-teal-text)]">
                <Check className="h-6 w-6" strokeWidth={2.5} aria-hidden="true" />
              </span>
              <h2
                id="contact-success-heading"
                ref={successHeadingRef}
                tabIndex={-1}
                className="dh-contact-success-heading font-display font-semibold leading-tight tracking-tight text-[var(--text-heading)] focus:outline-none"
              >
                Thanks, {form.name.trim().replace(/\s+/g, ' ')}.
              </h2>
              <p className="dh-contact-success-sub mt-2 text-[15px] leading-relaxed text-[var(--text-muted)]">
                We got your brief and will reply to{' '}
                <span
                  className={`dh-contact-success-email font-medium text-[var(--text-heading)]${
                    form.email.trim().length > 36 ? ' dh-contact-success-email--long' : ''
                  }`}
                >
                  {form.email.trim()}
                </span>{' '}
                within 24 hours.
              </p>

              <dl className="mt-8 rounded-2xl bg-[var(--bg-subtle)] px-4 text-left text-sm divide-y divide-[var(--border-subtle)]">
                {[
                  { label: 'Services', value: form.services.join(', ') },
                  ...(isCustomScopeSelected && form.customScope.trim()
                    ? [{ label: 'Custom Scope', value: form.customScope.trim() }]
                    : []),
                  { label: 'Timeline', value: form.timeline },
                  { label: 'Budget', value: getEffectiveBudget() },
                ].map((row) => (
                  <div key={row.label} className="flex items-start justify-between gap-4 py-3.5">
                    <dt className="shrink-0 text-[var(--text-muted)]">{row.label}</dt>
                    <dd className="min-w-0 text-right font-medium text-[var(--text-heading)]">{row.value}</dd>
                  </div>
                ))}
              </dl>

              <div className="mt-8 flex flex-col items-center gap-3 text-[15px]">
                <button
                  type="button"
                  onClick={() => {
                    setSubmitted(false);
                    setStep(1);
                    setForm({
                      name: '',
                      email: '',
                      phone: '',
                      company: '',
                      description: '',
                      budget: '',
                      timeline: '',
                      services: ['Website / Full-Stack App'],
                      customScope: '',
                      stage: 'New Idea / Exploration',
                      ndaRequired: false,
                      file: null,
                      honeypot: '',
                    });
                    setSelectedCurrency('USD');
                    setPhoneCountry(DEFAULT_PHONE_COUNTRY);
                    setBudgetMode('range');
                    setCustomBudgetAmount('');
                    setErrors({});
                    setVerifiedEmail(null);
                    setEmailSuggestion(null);
                    descriptionPrefillRef.current = '';
                  }}
                  className="font-semibold text-[var(--brand-teal-text)] hover:opacity-80 transition-opacity rounded-md px-2 py-1 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-teal)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--bg-surface)]"
                >
                  Submit another brief
                </button>
                <Link
                  to="/"
                  className="font-medium text-[var(--text-muted)] hover:text-[var(--text-heading)] transition-colors rounded-md px-2 py-1 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-teal)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--bg-surface)]"
                >
                  Back to home
                </Link>
              </div>
            </motion.section>
          ) : (
            /* ── MAIN CARD CONTAINER (2 COLUMNS) ── */
            <motion.div
              key="main-card"
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35 }}
              className="dh-contact-card rounded-[28px] sm:rounded-[32px] bg-white dark:bg-[var(--bg-surface)] border border-[#E2ECEF] dark:border-[var(--border-subtle)] shadow-[0_12px_45px_rgba(2,43,58,0.06)] relative z-10 mb-6"
            >
              {/* Anti-spam honeypot */}
              <div className="hidden" aria-hidden="true">
                <input
                  type="text"
                  name="website_hp"
                  tabIndex={-1}
                  autoComplete="off"
                  value={form.honeypot}
                  onChange={(e) => setForm({ ...form, honeypot: e.target.value })}
                />
              </div>

              <div className="dh-contact-grid grid grid-cols-1 lg:grid-cols-12 gap-0 items-stretch">
                {/* ── LEFT COLUMN: ILLUSTRATION BANNER ── */}
                <div className="dh-contact-panel-col lg:col-span-4 flex">
                  <div className="dh-contact-panel w-full overflow-hidden bg-[#E8F5F6] dark:bg-[#032533] relative">
                    <img
                      src={resolvedContactIllustration}
                      alt="Let's build something great"
                      className="dh-contact-panel__img"
                      onError={(e) => {
                        (e.target as HTMLImageElement).src = '/contact-illustration.png';
                      }}
                    />
                  </div>
                </div>

                {/* ── RIGHT COLUMN: INTERACTIVE FORM ── */}
                <div className="dh-contact-right lg:col-span-8 flex flex-col">
                  <div>
                    <h2 className="font-display font-extrabold text-2xl sm:text-3xl text-[#022B3A] dark:text-white tracking-tight">
                      {(STEP_HEADERS[step] || STEP_HEADERS[1]).title}
                    </h2>
                    <div
                      role="progressbar"
                      aria-label="Form progress"
                      aria-valuemin={1}
                      aria-valuemax={4}
                      aria-valuenow={step}
                      aria-valuetext={`Step ${step} of 4`}
                      className="dh-contact-progress"
                    >
                      {[1, 2, 3, 4].map((seg) => (
                        <span
                          key={seg}
                          aria-hidden="true"
                          className={`dh-contact-progress__seg ${
                            seg <= step ? 'dh-contact-progress__seg--active' : ''
                          }`}
                        />
                      ))}
                    </div>

                    {/* Step 1: Tell us about yourself */}
                    {step === 1 && (
                      <motion.div
                        initial={{ opacity: 0, x: 10 }}
                        animate={{ opacity: 1, x: 0 }}
                        exit={{ opacity: 0, x: -10 }}
                        transition={{ duration: 0.2 }}
                      >
                        <div className="dh-contact-form-rows">
                          {/* Row 1: Full Name & Work Email Address */}
                          <div className="dh-contact-form-cols">
                            <div>
                              <label htmlFor="contact-name" className="dh-contact-label text-xs font-bold text-[#1E293B] dark:text-white">
                                Full Name <span className="text-rose-500">*</span>
                              </label>
                              <div className="relative">
                                <User className="dh-contact-field-icon" aria-hidden="true" />
                                <input
                                  id="contact-name"
                                  type="text"
                                  autoComplete="name"
                                  {...fieldErrorProps('name')}
                                  onBlur={() => applyFieldCheck('name', validateFullName(form.name))}
                                  value={form.name}
                                  onChange={(e) => {
                                    const val = e.target.value;
                                    setForm({ ...form, name: val });
                                    if (/\d/.test(val)) {
                                      setErrors((prev) => ({ ...prev, name: 'Name cannot contain numbers. Only letters are allowed.' }));
                                    } else if (val && !/^[a-zA-Z\u00C0-\u024F\s]*$/.test(val)) {
                                      setErrors((prev) => ({ ...prev, name: 'Name cannot contain symbols or special characters. Only letters and spaces are allowed.' }));
                                    } else if (errors.name) {
                                      setErrors((prev) => {
                                        const copy = { ...prev };
                                        delete copy.name;
                                        return copy;
                                      });
                                    }
                                  }}
                                  placeholder="e.g. Sarah Jenkins"
                                  className={`dh-contact-field dh-contact-field--with-icon ${
                                    errors.name ? 'dh-contact-field--error' : ''
                                  }`}
                                />
                              </div>
                              {errors.name && <p id="contact-name-error" className="text-[11px] text-rose-500 mt-1 font-medium">{errors.name}</p>}
                            </div>

                            <div>
                              <div className="dh-contact-label-row">
                                <label htmlFor="contact-email" className="block whitespace-nowrap text-xs font-bold text-[#1E293B] dark:text-white">
                                  Work Email Address <span className="text-rose-500">*</span>
                                </label>
                                {isValidatingEmail ? (
                                  <span className="text-[10px] text-[#1F7A8C] dark:text-cyan-400 font-semibold flex items-center gap-1 min-w-0 truncate">
                                    <Loader2 className="w-3 h-3 animate-spin shrink-0" /> <span className="truncate">Verifying email on the internet...</span>
                                  </span>
                                ) : verifiedEmail === form.email.trim() && form.email && !errors.email ? (
                                  <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-semibold flex items-center gap-1 min-w-0 truncate">
                                    <CheckCircle2 className="w-3 h-3 shrink-0" /> <span className="truncate">Email verified & active</span>
                                  </span>
                                ) : null}
                              </div>
                              <div className="relative">
                                <Mail className="dh-contact-field-icon" aria-hidden="true" />
                                <input
                                  id="contact-email"
                                  type="email"
                                  autoComplete="email"
                                  {...fieldErrorProps('email')}
                                  value={form.email}
                                  onBlur={handleEmailBlur}
                                  onChange={(e) => {
                                    const val = e.target.value;
                                    setForm({ ...form, email: val });
                                    if (verifiedEmail && verifiedEmail !== val.trim()) {
                                      setVerifiedEmail(null);
                                    }
                                    if (errors.email) {
                                      setErrors((prev) => {
                                        const copy = { ...prev };
                                        delete copy.email;
                                        return copy;
                                      });
                                    }
                                  }}
                                  placeholder="you@company.com"
                                  className={`dh-contact-field dh-contact-field--with-icon ${
                                    errors.email
                                      ? 'dh-contact-field--error'
                                      : verifiedEmail === form.email.trim() && form.email
                                        ? 'dh-contact-field--verified'
                                        : ''
                                  }`}
                                />
                              </div>
                              {errors.email && (
                                <p id="contact-email-error" className="text-[11px] text-rose-500 mt-1 font-medium flex items-center gap-1.5">
                                  <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                                  {errors.email}
                                </p>
                              )}
                              {emailSuggestion && (
                                <div className="mt-1.5">
                                  <button
                                    type="button"
                                    onClick={() => applyEmailSuggestion(emailSuggestion)}
                                    className="text-[11px] text-[#1F7A8C] dark:text-cyan-400 hover:underline flex items-center gap-1 bg-[#1F7A8C]/10 dark:bg-cyan-950/40 px-2 py-0.5 rounded-md font-medium"
                                  >
                                    Did you mean <span className="font-bold underline">{emailSuggestion}</span>? Click to apply
                                  </button>
                                </div>
                              )}
                            </div>
                          </div>

                          {/* Row 2: Company / Organization Name & Phone / WhatsApp Number */}
                          <div className="dh-contact-form-cols">
                            <div>
                              <label htmlFor="contact-company" className="dh-contact-label text-xs font-bold text-[#1E293B] dark:text-white">
                                Company / Organization Name <span className="text-[#94A3B8] font-normal">(optional)</span>
                              </label>
                              <div className="relative">
                                <Building2 className="dh-contact-field-icon" aria-hidden="true" />
                                <input
                                  id="contact-company"
                                  type="text"
                                  autoComplete="organization"
                                  maxLength={100}
                                  {...fieldErrorProps('company')}
                                  value={form.company}
                                  onChange={(e) => {
                                    setForm({ ...form, company: e.target.value });
                                    if (errors.company) applyFieldCheck('company', { isValid: true });
                                  }}
                                  onBlur={() => applyFieldCheck('company', validateCompany(form.company))}
                                  placeholder="e.g. Acme Innovations Ltd."
                                  className={`dh-contact-field dh-contact-field--with-icon ${
                                    errors.company ? 'dh-contact-field--error' : ''
                                  }`}
                                />
                              </div>
                              {errors.company && <p id="contact-company-error" className="text-[11px] text-rose-500 mt-1 font-medium">{errors.company}</p>}
                            </div>

                            <div>
                              <label htmlFor="contact-phone" className="dh-contact-label text-xs font-bold text-[#1E293B] dark:text-white">
                                Phone / WhatsApp Number <span className="text-rose-500">*</span>
                              </label>
                              <div className={`dh-contact-phone-group ${errors.phone ? 'dh-contact-phone-group--error' : ''}`}>
                                <div className="dh-contact-phone-country">
                                  <span aria-hidden="true" className="dh-contact-phone-country__display">
                                    <span>{phoneCountry} +{selectedPhoneCountryOption?.dialCode}</span>
                                    <ChevronDown className="w-3.5 h-3.5 text-[#94A3B8] shrink-0" />
                                  </span>
                                  <select
                                    aria-label="Country calling code"
                                    value={phoneCountry}
                                    onChange={(e) => {
                                      const nextCountry = e.target.value as CountryCode;
                                      setPhoneCountry(nextCountry);
                                      if (errors.phone) {
                                        applyFieldCheck('phone', validatePhoneForCountry(form.phone, nextCountry));
                                      }
                                    }}
                                    className="dh-contact-phone-country__select"
                                  >
                                    {phoneCountries.map((c) => (
                                      <option key={c.iso} value={c.iso}>
                                        {c.name} (+{c.dialCode})
                                      </option>
                                    ))}
                                  </select>
                                </div>
                                <input
                                  id="contact-phone"
                                  type="tel"
                                  inputMode="tel"
                                  autoComplete="tel-national"
                                  {...fieldErrorProps('phone')}
                                  onBlur={() => applyFieldCheck('phone', validatePhoneForCountry(form.phone, phoneCountry))}
                                  value={form.phone}
                                  onChange={(e) => {
                                    const val = sanitizePhoneInput(e.target.value);
                                    setForm({ ...form, phone: val });
                                    if (errors.phone) {
                                      const check = validatePhoneForCountry(val, phoneCountry);
                                      if (check.isValid) {
                                        setErrors((prev) => {
                                          const copy = { ...prev };
                                          delete copy.phone;
                                          return copy;
                                        });
                                      }
                                    }
                                  }}
                                  placeholder={getPhonePlaceholder(phoneCountry)}
                                  className="dh-contact-phone-input"
                                />
                              </div>
                              {errors.phone && <p id="contact-phone-error" className="text-[11px] text-rose-500 mt-1 font-medium">{errors.phone}</p>}
                            </div>
                          </div>

                          {/* Row 3: Project Overview */}
                          <div>
                            <label htmlFor="contact-description" className="dh-contact-label text-xs font-bold text-[#1E293B] dark:text-white">
                              Project Overview <span className="text-rose-500">*</span>
                            </label>
                            <div className="relative">
                              <FileText className="dh-contact-textarea-icon" aria-hidden="true" />
                              <textarea
                                id="contact-description"
                                rows={3}
                                maxLength={DESCRIPTION_MAX}
                                {...fieldErrorProps('description')}
                                value={form.description}
                                onChange={(e) => {
                                  setForm({ ...form, description: e.target.value });
                                  if (errors.description) applyFieldCheck('description', { isValid: true });
                                }}
                                onBlur={() => applyFieldCheck('description', validateDescription(form.description, descriptionPrefillRef.current))}
                                placeholder="Tell us what you are looking to build or solve. Include target audience, desired features, deadlines, or existing tech stack..."
                                className={`dh-contact-textarea ${
                                  errors.description ? 'dh-contact-field--error' : ''
                                }`}
                              />
                            </div>
                            <div className="dh-contact-counter-row">
                              {errors.description ? (
                                <p id="contact-description-error" className="text-[11px] text-rose-500 font-medium">{errors.description}</p>
                              ) : <span />}
                              <span className="text-[11px] text-[#94A3B8] font-medium">
                                {form.description.length}/{DESCRIPTION_MAX}
                              </span>
                            </div>
                          </div>

                          {/* Row 4: Budget & Timeline Dropdowns */}
                          <div className="dh-contact-form-cols">
                            <div>
                              <div className="dh-contact-label-row">
                                <label htmlFor="contact-budget" className="block text-xs font-bold text-[#1E293B] dark:text-white">
                                  Target Budget <span className="text-rose-500">*</span>
                                </label>
                                <div className="inline-flex rounded-lg bg-[#EAEFF2] dark:bg-black/40 p-0.5 text-[10px] font-bold">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setBudgetMode('range');
                                      if (errors.budget) setErrors((prev) => { const copy = { ...prev }; delete copy.budget; return copy; });
                                    }}
                                    className={`dh-contact-toggle__btn ${budgetMode === 'range'
                                        ? 'bg-white dark:bg-[#024959] text-[#022B3A] dark:text-white shadow-xs'
                                        : 'text-[#64748B] hover:text-[#022B3A] dark:hover:text-white'
                                      }`}
                                  >
                                    Range
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setBudgetMode('custom');
                                      if (errors.budget) setErrors((prev) => { const copy = { ...prev }; delete copy.budget; return copy; });
                                    }}
                                    className={`dh-contact-toggle__btn ${budgetMode === 'custom'
                                        ? 'bg-white dark:bg-[#024959] text-[#022B3A] dark:text-white shadow-xs'
                                        : 'text-[#64748B] hover:text-[#022B3A] dark:hover:text-white'
                                      }`}
                                  >
                                    Custom
                                  </button>
                                </div>
                              </div>

                              <div className="flex gap-2">
                                {/* Currency Selector */}
                                <div className="relative w-28 sm:w-32 shrink-0">
                                  <select
                                    aria-label="Budget currency"
                                    value={selectedCurrency}
                                    onChange={(e) => {
                                      const newCurr = e.target.value;
                                      const nextRanges = filterBudgetRangesByMinimum(
                                        (CURRENCY_CONFIGS[newCurr] || CURRENCY_CONFIGS.USD).ranges,
                                        newCurr
                                      );
                                      setSelectedCurrency(newCurr);
                                      if (budgetMode === 'range') {
                                        setForm((prev) => ({
                                          ...prev,
                                          budget: nextRanges.includes(prev.budget) ? prev.budget : '',
                                        }));
                                        if (errors.budget) setErrors((prev) => { const copy = { ...prev }; delete copy.budget; return copy; });
                                      } else {
                                        setForm((prev) => ({
                                          ...prev,
                                          budget: customBudgetAmount.trim() ? `${newCurr} ${customBudgetAmount.trim()}` : '',
                                        }));
                                        if (customBudgetAmount.trim() || errors.budget) {
                                          applyFieldCheck(
                                            'budget',
                                            validateCustomBudget(customBudgetAmount, newCurr, t('contact_budget_below_min'))
                                          );
                                        }
                                      }
                                    }}
                                    className="dh-contact-field dh-contact-field--currency appearance-none"
                                  >
                                    {Object.values(CURRENCY_CONFIGS).map((c) => (
                                      <option key={c.code} value={c.code}>
                                        {c.name}
                                      </option>
                                    ))}
                                  </select>
                                  <ChevronDown className="w-3.5 h-3.5 text-[#94A3B8] absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" />
                                </div>

                                {/* Range Select OR Custom Budget Input */}
                                <div className="relative flex-1 min-w-0">
                                  {budgetMode === 'range' ? (
                                    <>
                                      <select
                                        id="contact-budget"
                                        {...fieldErrorProps('budget')}
                                        value={form.budget}
                                        onChange={(e) => {
                                          setForm({ ...form, budget: e.target.value });
                                          if (errors.budget) setErrors((prev) => { const copy = { ...prev }; delete copy.budget; return copy; });
                                        }}
                                        className={`dh-contact-field dh-contact-field--select appearance-none truncate ${
                                          errors.budget ? 'dh-contact-field--error' : ''
                                        }`}
                                      >
                                        {eligibleBudgetRanges.map((opt) => (
                                          <option key={opt} value={opt === 'Select a range' ? '' : opt} disabled={opt === 'Select a range'}>
                                            {opt}
                                          </option>
                                        ))}
                                      </select>
                                      <ChevronDown className="w-3.5 h-3.5 text-[#94A3B8] absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                                    </>
                                  ) : (
                                    <input
                                      id="contact-budget"
                                      type="text"
                                      inputMode="decimal"
                                      {...fieldErrorProps('budget')}
                                      onBlur={() =>
                                        applyFieldCheck(
                                          'budget',
                                          validateCustomBudget(customBudgetAmount, selectedCurrency, t('contact_budget_below_min'))
                                        )
                                      }
                                      value={customBudgetAmount}
                                      onChange={(e) => {
                                        const val = e.target.value.replace(/[^0-9.,]/g, '');
                                        setCustomBudgetAmount(val);
                                        setForm((prev) => ({ ...prev, budget: val ? `${selectedCurrency} ${val}` : '' }));
                                        if (errors.budget) {
                                          const check = validateCustomBudget(val, selectedCurrency, t('contact_budget_below_min'));
                                          if (check.isValid) {
                                            setErrors((prev) => { const copy = { ...prev }; delete copy.budget; return copy; });
                                          }
                                        }
                                      }}
                                      placeholder={`e.g. ${selectedCurrency === 'PKR' ? '500,000' : selectedCurrency === 'EUR' ? '3,500' : '5,000'}`}
                                      className={`dh-contact-field ${
                                        errors.budget ? 'dh-contact-field--error' : ''
                                      }`}
                                    />
                                  )}
                                </div>
                              </div>
                              <p className="text-[11px] text-[#64748B] dark:text-[var(--text-muted)] mt-1.5">
                                {t('contact_budget_min_hint')
                                  .replace('{currency}', selectedCurrency)
                                  .replace('{amount}', formatBudgetMinimum(currentBudgetMinimum))}
                              </p>
                              {errors.budget && <p id="contact-budget-error" className="text-[11px] text-rose-500 mt-1 font-medium">{errors.budget}</p>}
                            </div>

                            <div>
                              <div className="dh-contact-label-row">
                                <label htmlFor="contact-timeline" className="block text-xs font-bold text-[#1E293B] dark:text-white">
                                  Target Completion Window <span className="text-rose-500">*</span>
                                </label>
                              </div>
                              <div className="relative">
                                <select
                                  id="contact-timeline"
                                  {...fieldErrorProps('timeline')}
                                  value={form.timeline}
                                  onChange={(e) => {
                                    setForm({ ...form, timeline: e.target.value });
                                    if (errors.timeline) setErrors((prev) => { const copy = { ...prev }; delete copy.timeline; return copy; });
                                  }}
                                  className={`dh-contact-field dh-contact-field--select appearance-none ${
                                    errors.timeline ? 'dh-contact-field--error' : ''
                                  }`}
                                >
                                  {TIMELINE_OPTIONS.map((opt) => (
                                    <option key={opt} value={opt === 'Select a timeframe' ? '' : opt} disabled={opt === 'Select a timeframe'}>
                                      {opt}
                                    </option>
                                  ))}
                                </select>
                                <ChevronDown className="w-4 h-4 text-[#94A3B8] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                              </div>
                              {errors.timeline && <p id="contact-timeline-error" className="text-[11px] text-rose-500 mt-1 font-medium">{errors.timeline}</p>}
                            </div>
                          </div>
                        </div>
                      </motion.div>
                    )}

                    {/* Step 2: Select Capabilities */}
                    {step === 2 && (
                      <motion.div
                        initial={{ opacity: 0, x: 10 }}
                        animate={{ opacity: 1, x: 0 }}
                        exit={{ opacity: 0, x: -10 }}
                        transition={{ duration: 0.2 }}
                      >
                        <div className="dh-contact-form-rows">
                          <div>
                            <div
                              role="group"
                              aria-label="Services"
                              aria-describedby={errors.services ? 'contact-services-error' : undefined}
                              className="grid grid-cols-1 sm:grid-cols-2 gap-2.5"
                            >
                              {SERVICE_OPTIONS.map((option) => {
                                const selected = form.services.includes(option.label);
                                return (
                                  <button
                                    key={option.id}
                                    type="button"
                                    aria-pressed={selected}
                                    onClick={() => toggleService(option)}
                                    className={`p-3.5 rounded-xl border text-left flex items-center justify-between transition-colors ${selected
                                        ? 'bg-[#E0F2F5] dark:bg-cyan-950/60 border-[#1F7A8C] dark:border-cyan-500 text-[#022B3A] dark:text-white shadow-xs'
                                        : 'bg-[#F8FAFC]/70 dark:bg-black/20 border-[#E2ECEF] dark:border-[var(--border-subtle)] text-[#1E293B] dark:text-white/80 hover:border-[#1F7A8C]/50'
                                      }`}
                                  >
                                    <span className="text-xs sm:text-sm font-semibold">{option.label}</span>
                                    <div
                                      className={`w-4 h-4 rounded-md border flex items-center justify-center transition-colors ${selected
                                          ? 'bg-[#1F7A8C] border-[#1F7A8C] text-white'
                                          : 'border-[#CBD5E1] dark:border-slate-600'
                                        }`}
                                    >
                                      {selected && <CheckCircle2 className="w-3.5 h-3.5" />}
                                    </div>
                                  </button>
                                );
                              })}
                            </div>
                            {errors.services && <p id="contact-services-error" role="alert" className="text-xs text-rose-500 font-medium mt-3">{errors.services}</p>}
                          </div>

                          {isCustomScopeSelected && (
                            <motion.div
                              initial={prefersReducedMotion ? false : { opacity: 0, y: -6 }}
                              animate={{ opacity: 1, y: 0 }}
                              transition={{ duration: prefersReducedMotion ? 0 : 0.2, ease: 'easeOut' }}
                            >
                              <label htmlFor="contact-custom-scope" className="dh-contact-label text-xs font-bold text-[#1E293B] dark:text-white">
                                {t('contact_custom_scope_label')} <span className="text-rose-500">*</span>
                              </label>
                              <textarea
                                id="contact-custom-scope"
                                ref={customScopeTextareaRef}
                                rows={3}
                                maxLength={CUSTOM_SCOPE_MAX}
                                {...fieldErrorProps('customScope')}
                                value={form.customScope}
                                onChange={(e) => {
                                  const val = e.target.value;
                                  setForm({ ...form, customScope: val });
                                  if (errors.customScope) {
                                    const check = validateCustomScope(val, true, t('contact_custom_scope_error'));
                                    if (check.isValid) {
                                      setErrors((prev) => {
                                        const copy = { ...prev };
                                        delete copy.customScope;
                                        return copy;
                                      });
                                    }
                                  }
                                }}
                                onBlur={() =>
                                  applyFieldCheck(
                                    'customScope',
                                    validateCustomScope(form.customScope, true, t('contact_custom_scope_error'))
                                  )
                                }
                                placeholder={t('contact_custom_scope_placeholder')}
                                className={`dh-contact-textarea dh-contact-textarea--custom-scope ${
                                  errors.customScope ? 'dh-contact-field--error' : ''
                                }`}
                              />
                              <div className="dh-contact-counter-row">
                                {errors.customScope ? (
                                  <p id="contact-customScope-error" className="text-[11px] text-rose-500 font-medium">
                                    {errors.customScope}
                                  </p>
                                ) : <span />}
                                <span className="text-[11px] text-[#94A3B8] font-medium">
                                  {form.customScope.length}/{CUSTOM_SCOPE_MAX}
                                </span>
                              </div>
                            </motion.div>
                          )}
                        </div>
                      </motion.div>
                    )}

                    {/* Step 3: Execution & Milestone Details */}
                    {step === 3 && (
                      <motion.div
                        initial={{ opacity: 0, x: 10 }}
                        animate={{ opacity: 1, x: 0 }}
                        exit={{ opacity: 0, x: -10 }}
                        transition={{ duration: 0.2 }}
                      >
                        <div className="dh-contact-form-rows">
                          <div>
                            <p id="contact-stage-label" className="dh-contact-label text-xs font-bold text-[#1E293B] dark:text-white">
                              Current Project Stage <span className="text-rose-500">*</span>
                            </p>
                            <div
                              role="group"
                              aria-labelledby="contact-stage-label"
                              aria-describedby={errors.stage ? 'contact-stage-error' : undefined}
                              className="grid grid-cols-1 sm:grid-cols-2 gap-2.5"
                            >
                              {STAGE_OPTIONS.map((stg) => (
                                <button
                                  key={stg}
                                  type="button"
                                  aria-pressed={form.stage === stg}
                                  onClick={() => {
                                    setForm({ ...form, stage: stg });
                                    if (errors.stage) applyFieldCheck('stage', { isValid: true });
                                  }}
                                  className={`p-3 rounded-xl border text-xs sm:text-sm font-medium text-left transition-colors ${form.stage === stg
                                      ? 'bg-[#E0F2F5] dark:bg-cyan-950/60 border-[#1F7A8C] dark:border-cyan-500 text-[#022B3A] dark:text-white'
                                      : 'bg-[#F8FAFC]/70 dark:bg-black/20 border-[#E2ECEF] dark:border-[var(--border-subtle)] text-[#64748B] dark:text-slate-300'
                                    }`}
                                >
                                  {stg}
                                </button>
                              ))}
                            </div>
                            {errors.stage && <p id="contact-stage-error" role="alert" className="text-xs text-rose-500 font-medium mt-2">{errors.stage}</p>}
                          </div>

                          <div>
                            <label className="flex items-center gap-3 p-3.5 rounded-xl border border-[#E2ECEF] dark:border-[var(--border-subtle)] bg-[#F8FAFC]/70 dark:bg-black/20 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={form.ndaRequired}
                                onChange={(e) => setForm({ ...form, ndaRequired: e.target.checked })}
                                className="w-4 h-4 rounded text-[#1F7A8C] focus:ring-[#1F7A8C] border-gray-300"
                              />
                              <div className="text-xs">
                                <span className="font-bold text-[#022B3A] dark:text-white">Mutual NDA Requested</span>
                                <p className="text-[#64748B] dark:text-[var(--text-muted)] mt-0.5">
                                  We provide a standard bilateral non-disclosure agreement prior to architectural discovery.
                                </p>
                              </div>
                            </label>
                          </div>

                          {/* Attach a Brief / Document */}
                          <div className="dh-contact-upload">
                            <div className="dh-contact-upload__header">
                              <div className="flex items-center gap-2">
                                <span className="w-7 h-7 rounded-full bg-[#E0F2F5] dark:bg-cyan-950 text-[#1F7A8C] dark:text-cyan-400 flex items-center justify-center shrink-0">
                                  <Paperclip className="w-3.5 h-3.5" />
                                </span>
                                <span className="text-xs font-bold text-[#1E293B] dark:text-white">
                                  Attach a Brief / Document <span className="text-[#94A3B8] font-normal">(optional)</span>
                                </span>
                              </div>
                              <p className="text-[11px] text-[#64748B] dark:text-[var(--text-muted)]">
                                Share any reference, wireframes, or files (PDF, ZIP, PNG, DOCX).
                              </p>
                            </div>

                            <input
                              id="contact-file"
                              type="file"
                              ref={fileInputRef}
                              onChange={handleFileChange}
                              accept=".pdf,.zip,.png,.jpg,.jpeg,.docx"
                              className="hidden"
                              tabIndex={-1}
                              aria-hidden="true"
                            />
                            <button
                              type="button"
                              onClick={() => fileInputRef.current?.click()}
                              {...fieldErrorProps('file')}
                              className={`dh-contact-dropzone ${errors.file ? 'dh-contact-dropzone--error' : ''}`}
                            >
                              <span className="dh-contact-dropzone__primary">
                                <UploadCloud className="dh-contact-dropzone__icon" aria-hidden="true" />
                                <span>Click to upload</span>
                              </span>
                              <span className="dh-contact-dropzone__formats">
                                PDF, ZIP, PNG, JPG, DOCX (Max {ATTACHMENT_MAX_MB}MB)
                              </span>
                            </button>

                            {form.file && (
                              <div className="dh-contact-upload__file flex items-center justify-between p-3 rounded-xl border border-[#D1E5E8] dark:border-cyan-800 bg-[#E8F5F6]/50 dark:bg-cyan-950/40">
                                <div className="flex items-center gap-2.5 min-w-0">
                                  <FileText className="w-4 h-4 text-[#1F7A8C] dark:text-cyan-400 shrink-0" />
                                  <span className="text-xs font-semibold text-[#022B3A] dark:text-white truncate">
                                    {form.file.name}
                                  </span>
                                  <span className="text-[10px] text-[#64748B] font-medium shrink-0">
                                    ({(form.file.size / 1024 / 1024).toFixed(2)} MB)
                                  </span>
                                </div>
                                <button
                                  type="button"
                                  onClick={removeFile}
                                  aria-label="Remove attached file"
                                  className="p-1 hover:bg-black/5 dark:hover:bg-white/10 rounded-md text-[#64748B] hover:text-rose-500 transition-colors"
                                >
                                  <X className="w-3.5 h-3.5" aria-hidden="true" />
                                </button>
                              </div>
                            )}
                            {errors.file && <p id="contact-file-error" className="text-[11px] text-rose-500 mt-1 font-medium">{errors.file}</p>}
                          </div>
                        </div>
                      </motion.div>
                    )}

                    {/* Step 4: Review & Confirm */}
                    {step === 4 && (
                      <motion.div
                        initial={{ opacity: 0, x: 10 }}
                        animate={{ opacity: 1, x: 0 }}
                        exit={{ opacity: 0, x: -10 }}
                        transition={{ duration: 0.2 }}
                      >
                        <div className="p-4 rounded-2xl bg-[#F8FAFC] dark:bg-black/25 border border-[#E2ECEF] dark:border-[var(--border-subtle)] space-y-3 text-xs">
                          <div className="flex justify-between py-1 border-b border-[#E2ECEF] dark:border-slate-800">
                            <span className="text-[#64748B]">Contact:</span>
                            <span className="font-bold text-[#022B3A] dark:text-white">{form.name} ({form.email})</span>
                          </div>
                          <div className="flex justify-between py-1 border-b border-[#E2ECEF] dark:border-slate-800">
                            <span className="text-[#64748B]">Phone:</span>
                            <span className="font-bold text-[#022B3A] dark:text-white">
                              {parseAndValidatePhone(form.phone, phoneCountry).formattedInternational || form.phone}
                            </span>
                          </div>
                          {form.company && (
                            <div className="flex justify-between py-1 border-b border-[#E2ECEF] dark:border-slate-800">
                              <span className="text-[#64748B]">Company:</span>
                              <span className="font-bold text-[#022B3A] dark:text-white">{form.company}</span>
                            </div>
                          )}
                          <div className="flex justify-between gap-4 py-1 border-b border-[#E2ECEF] dark:border-slate-800">
                            <span className="text-[#64748B] shrink-0">Services:</span>
                            <div className="text-right">
                              <span className="font-bold text-[#1F7A8C] dark:text-cyan-400">{form.services.join(', ')}</span>
                              {isCustomScopeSelected && form.customScope.trim() && (
                                <p className="mt-1 text-[11px] text-[#022B3A] dark:text-white font-medium break-words">
                                  Custom scope: {form.customScope.trim()}
                                </p>
                              )}
                            </div>
                          </div>
                          <div className="flex justify-between py-1 border-b border-[#E2ECEF] dark:border-slate-800">
                            <span className="text-[#64748B]">Budget / Window:</span>
                            <span className="font-bold text-[#022B3A] dark:text-white">
                              {getEffectiveBudget()} ({selectedCurrency}) · {form.timeline}
                            </span>
                          </div>
                          {form.file && (
                            <div className="flex justify-between py-1 border-b border-[#E2ECEF] dark:border-slate-800">
                              <span className="text-[#64748B]">Attachment:</span>
                              <span className="font-bold text-[#022B3A] dark:text-white">{form.file.name}</span>
                            </div>
                          )}
                          <div className="py-1">
                            <span className="text-[#64748B] block mb-1">Overview:</span>
                            <p className="text-[var(--text-body)] leading-relaxed line-clamp-3 bg-white dark:bg-black/30 p-2.5 rounded-lg border border-[#E2ECEF] dark:border-slate-800">
                              {form.description}
                            </p>
                          </div>
                        </div>
                      </motion.div>
                    )}
                  </div>

                  {/* ── ACTION FOOTER BUTTON ── */}
                  <div className="dh-contact-footer">
                    <div className="flex items-center gap-2.5 sm:gap-3">
                      {step > 1 && (
                        <button
                          type="button"
                          disabled={isValidatingEmail || isSubmitting}
                          onClick={handlePrevStep}
                          className="border border-[#CEE9ED] dark:border-[var(--border-subtle)] hover:bg-[#E0F2F5]/60 dark:hover:bg-cyan-950/40 text-[#022B3A] dark:text-white px-4 sm:px-5 py-2.5 sm:py-3 rounded-xl font-bold text-xs sm:text-sm shadow-sm transition-all inline-flex items-center space-x-1.5 cursor-pointer disabled:opacity-50"
                        >
                          <ArrowLeft className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                          <span>Back</span>
                        </button>
                      )}

                      {step < 4 ? (
                        <button
                          type="button"
                          disabled={isValidatingEmail}
                          onClick={handleNextStep}
                          className="bg-[#024959] hover:bg-[#013540] text-white px-6 py-2.5 sm:py-3 rounded-xl font-bold text-xs sm:text-sm shadow-sm transition-all inline-flex items-center space-x-2 disabled:opacity-60 cursor-pointer"
                        >
                          <span>
                            {isValidatingEmail
                              ? 'Verifying Email...'
                              : step === 1
                                ? 'Next: Project Details'
                                : step === 2
                                  ? 'Next: Delivery Stage'
                                  : 'Next: Review Scope'}
                          </span>
                          {isValidatingEmail ? (
                            <Loader2 className="w-4 h-4 animate-spin" />
                          ) : (
                            <ArrowRight className="w-4 h-4" />
                          )}
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={isSubmitting}
                          onClick={() => handleSubmitLead()}
                          className="bg-[#024959] hover:bg-[#013540] text-white px-7 py-3 rounded-xl font-bold text-xs sm:text-sm shadow-sm transition-all inline-flex items-center space-x-2 disabled:opacity-50 cursor-pointer"
                        >
                          <span>{isSubmitting ? 'Transmitting Scope...' : 'Submit Proposal Request'}</span>
                          {isSubmitting ? (
                            <Loader2 className="w-4 h-4 animate-spin" />
                          ) : (
                            <ArrowRight className="w-4 h-4" />
                          )}
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* ── BOTTOM INFO CARD (REQUIREMENTS REVIEW, SCOPED PROPOSAL, KICKOFF SPRINT, DIRECT INQUIRIES) ── */}
        <div
          ref={infoSectionRef}
          className="dh-contact-info-card rounded-[28px] sm:rounded-[32px] bg-white dark:bg-[var(--bg-surface)] border border-[#E2ECEF] dark:border-[var(--border-subtle)] shadow-[0_12px_45px_rgba(2,43,58,0.06)] relative z-10"
        >
          <div className="dh-contact-info-grid">
            {/* Left (62%): Connected 3-Step Timeline */}
            <div className="dh-contact-timeline">
              {CONTACT_PROCESS_STEPS.map((item, idx) => (
                <div
                  key={item.num}
                  data-reveal={infoRevealed ? 'visible' : 'pending'}
                  className={`dh-contact-step dh-contact-reveal${idx > 0 ? ` dh-contact-reveal--d${idx}` : ''}`}
                >
                  <span aria-hidden="true" className="dh-contact-step__num">
                    {item.num}
                  </span>
                  <div aria-hidden="true" className="dh-contact-step__node">
                    <span className="dh-contact-step__dot" />
                  </div>
                  <h3 className="dh-contact-step__title">{item.title}</h3>
                  <p className="dh-contact-step__desc">{item.description}</p>
                </div>
              ))}
            </div>

            {/* Right (38%): Direct Inquiries Dark Brand Panel */}
            <div
              data-reveal={infoRevealed ? 'visible' : 'pending'}
              className="dh-contact-info-panel dh-contact-reveal dh-contact-reveal--d3"
            >
              <div>
                <h3 className="dh-contact-info-panel__title">Direct Inquiries</h3>
                <p className="dh-contact-info-panel__sub">
                  Prefer to email directly or have an RFP document ready?
                </p>
              </div>

              <div className="dh-contact-info-rows">
                <div className="dh-contact-info-row-wrap">
                  <div className="dh-contact-info-row">
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      <Mail className="dh-contact-info-row__icon" strokeWidth={1.75} aria-hidden="true" />
                      <a
                        href={emailComposeUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        title="Open in Gmail (browser)"
                        onClick={() => {
                          if (navigator.clipboard) {
                            navigator.clipboard.writeText(contactInfo.email).catch(() => {});
                          }
                        }}
                        className="dh-contact-info-row__link"
                      >
                        {contactInfo.email}
                      </a>
                    </div>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.preventDefault();
                        if (navigator.clipboard) {
                          navigator.clipboard.writeText(contactInfo.email);
                          setCopiedEmail(true);
                          setTimeout(() => setCopiedEmail(false), 2000);
                        }
                      }}
                      title="Copy email address"
                      aria-label={copiedEmail ? 'Copied!' : 'Copy email address'}
                      className="dh-contact-info-copy"
                    >
                      {copiedEmail ? (
                        <Check className="w-4 h-4 text-white" strokeWidth={1.75} aria-hidden="true" />
                      ) : (
                        <Copy className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
                      )}
                    </button>
                  </div>
                </div>

                <div className="dh-contact-info-row-wrap">
                  <a
                    href={`tel:${contactInfo.phoneTel}`}
                    className="dh-contact-info-row dh-contact-info-row--link"
                  >
                    <Phone className="dh-contact-info-row__icon" strokeWidth={1.75} aria-hidden="true" />
                    <span className="dh-contact-info-row__value">{contactInfo.phone}</span>
                  </a>
                </div>

                <div className="dh-contact-info-row-wrap">
                  <div className="dh-contact-info-row dh-contact-info-row--link">
                    <MapPin className="dh-contact-info-row__icon" strokeWidth={1.75} aria-hidden="true" />
                    <span className="dh-contact-info-row__value">Islamabad, Pakistan</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
