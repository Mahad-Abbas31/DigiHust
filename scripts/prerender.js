import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const distDir = path.resolve(__dirname, '../dist');

if (!fs.existsSync(distDir)) {
  console.error('Dist directory does not exist. Run vite build first.');
  process.exit(1);
}

const templatePath = path.join(distDir, 'index.html');
const templateHtml = fs.readFileSync(templatePath, 'utf-8');

const routes = [
  {
    path: '/',
    title: 'DigiHust | Digital Solutions, Built Around Your Business',
    description: 'DigiHust brings developers, designers, and digital specialists together to solve business problems through technology and creative work.',
    h1: 'Your Digital Work. Handled by One Team.',
    summary: 'From websites and software to design, AI automation, and cybersecurity, we bring the right people together to plan, build, and deliver your project.',
  },
  {
    path: '/services',
    title: 'Our Services | DigiHust',
    description: 'See how DigiHust can help with web development, UI/UX design, AI automation, digital marketing, cybersecurity, and data analytics.',
    h1: 'The Skills Your Project Needs. One Team.',
    summary: 'We bring together six areas of expertise to take digital projects from the first idea to a finished solution.',
  },
  {
    path: '/services/saas-mvp-development',
    title: 'SaaS & Web Application Development | DigiHust',
    description: 'Build your SaaS product or web application with a coordinated development team. From frontend and backend development to testing and deployment, we manage the work from start to finish.',
    h1: 'Turn Your Product Idea Into a Working Platform.',
    summary: 'We handle the full development process, including frontend, backend, databases, integrations, testing, and deployment.',
  },
  {
    path: '/services/ai-workflow-automation',
    title: 'AI Integration & Workflow Automation | DigiHust',
    description: 'Make everyday operations easier with custom AI tools, LLM integrations, intelligent agents, and automated workflows built around the way your business works.',
    h1: 'Put Repetitive Work on Autopilot.',
    summary: 'We build practical AI tools and workflows that connect your apps, handle routine tasks, and help your team work more efficiently.',
  },
  {
    path: '/services/brand-identity-design-system',
    title: 'Brand Identity & UI/UX Design | DigiHust',
    description: 'Build a consistent brand and a better digital experience with logo design, visual identity, UI/UX design, Figma prototypes, and reusable design systems.',
    h1: 'Give Your Brand a Clear, Consistent Identity.',
    summary: 'From the first visual concept to the final interface, we create design systems that make your brand recognisable and your products easier to use.',
  },
  {
    path: '/services/digital-marketing-seo',
    title: 'Digital Marketing & SEO | DigiHust',
    description: 'Improve your online visibility with technical SEO, content strategy, search optimisation, and digital marketing campaigns designed around your business goals.',
    h1: 'Help the Right People Find Your Business.',
    summary: 'We work on the parts that support sustainable growth: search visibility, website performance, useful content, and targeted campaigns.',
  },
  {
    path: '/services/cybersecurity-audit',
    title: 'Cybersecurity Audits & Penetration Testing | DigiHust',
    description: 'Identify security weaknesses in your web applications, APIs, and infrastructure through security reviews, vulnerability assessments, and penetration testing.',
    h1: 'Find Security Gaps Before They Become Problems.',
    summary: 'We assess applications and infrastructure, investigate vulnerabilities, and provide clear findings with practical recommendations for fixing them.',
  },
  {
    path: '/services/data-intelligence-analytics',
    title: 'Data Analytics & Business Intelligence | DigiHust',
    description: 'Make better use of your business data with Python automation, data processing, SQL databases, and interactive Power BI and Tableau dashboards.',
    h1: 'Make Your Business Data More Useful.',
    summary: 'We organise data from different sources and turn it into reports and dashboards that make important information easier to understand.',
  },
  {
    path: '/portfolio',
    title: 'Our Work & Projects | DigiHust',
    description: 'Take a look at selected DigiHust projects covering web development, branding, data analytics, AI automation, and digital products.',
    h1: 'A Look at What We Build.',
    summary: 'Explore selected projects, the problems behind them, and the digital solutions developed to address those needs.',
  },
  {
    path: '/how-it-works',
    title: 'Our Process | How DigiHust Works',
    description: 'See how DigiHust takes a project from initial discussion and planning through team selection, development, review, and final delivery.',
    h1: 'A Clear Process From Start to Finish.',
    summary: 'We first understand what you need, bring together the right specialists, work through agreed milestones, and review the result before handover.',
  },
  {
    path: '/careers',
    title: 'Careers & Opportunities | DigiHust',
    description: 'Explore opportunities to learn, contribute, and work on real digital projects with the DigiHust team.',
    h1: 'Learn, Build, and Grow With Us.',
    summary: 'We bring together people interested in technology, design, and digital work, giving them opportunities to develop their skills through practical experience.',
  },
  {
    path: '/about',
    title: 'About DigiHust | Our Mission & Team',
    description: 'Learn about DigiHust, our approach to digital problem-solving, and our work connecting skilled Pakistani talent with business opportunities.',
    h1: 'Bringing Skills and Opportunities Together.',
    summary: 'DigiHust grew from the DigiSkills community with a simple idea: help businesses find practical digital solutions while giving skilled people a chance to work on meaningful projects.',
  },
  {
    path: '/contact',
    title: 'Discuss Your Project | Contact DigiHust',
    description: 'Have a project in mind or a business problem to solve? Tell us what you need and the DigiHust team will help you work out the next steps.',
    h1: 'Tell Us What You’re Working On.',
    summary: 'Share your goals, requirements, and challenges. We’ll review your project and discuss a suitable approach, scope, and timeline.',
  },
  {
    path: '/blog',
    title: 'Articles & Insights | DigiHust',
    description: 'Read practical articles from DigiHust on web development, software, AI automation, cybersecurity, digital marketing, and data.',
    h1: 'Ideas, Knowledge, and Practical Insights.',
    summary: 'Our articles cover the tools, techniques, and decisions behind building and managing digital products and services.',
  },
  {
    path: '/privacy',
    title: 'Privacy Policy | DigiHust',
    description: 'Learn how DigiHust collects, uses, stores, and protects information shared through our website and business communications.',
    h1: 'Privacy Policy',
    summary: 'This policy explains what information we collect, why we need it, and how we handle and protect it.',
  },
  {
    path: '/terms',
    title: 'Terms of Service | DigiHust',
    description: 'Review the terms that apply to DigiHust services, including project agreements, payments, deliverables, intellectual property, and support.',
    h1: 'Terms of Service',
    summary: 'These terms set out the responsibilities and expectations involved in working with DigiHust.',
  },
  {
    path: '/editorial-policy',
    title: 'Editorial Policy | DigiHust',
    description: 'Learn how DigiHust prepares, reviews, and updates articles and technical content published on our website.',
    h1: 'Editorial Policy',
    summary: 'We aim to publish useful, accurate, and clearly written content, with appropriate attribution and corrections when needed.',
  },

  // Case Studies

  {
    path: '/portfolio/real-estate-marketplace-portal',
    title: 'Real Estate Marketplace & Agent CRM | Case Study | DigiHust',
    description: 'A property marketplace and agent management platform built for Estates Direct UK, combining property listings, location-based search, and lead management.',
    h1: 'A Property Marketplace Built Around the Agent Experience.',
    summary: 'Built with Next.js, Node.js, PostgreSQL, and PostGIS, the platform delivered an average page load time of 780ms and a reported 140% increase in leads.',
  },
  {
    path: '/portfolio/automotive-brand-identity',
    title: 'Automotive Brand Identity & Motion Design | Case Study | DigiHust',
    description: 'A visual identity and launch campaign for Veloce Motors, bringing together brand guidelines, a digital design system, and 3D motion content.',
    h1: 'Building a Distinct Identity for an EV Brand.',
    summary: 'The project covered brand guidelines, a Figma design system, and motion advertisements produced using Cinema 4D and After Effects.',
  },
  {
    path: '/portfolio/hospital-bi-dashboard',
    title: 'Hospital BI Dashboard & Revenue Analytics | Case Study | DigiHust',
    description: 'A business intelligence solution for Titan Healthcare, bringing clinical and financial data together through automated pipelines and Power BI dashboards.',
    h1: 'Making Hospital Data Easier to Understand.',
    summary: 'Python ETL pipelines, a centralised SQL analytics warehouse, and Power BI dashboards helped department heads access reports in one place.',
  },
  {
    path: '/portfolio/saas-fintech-trading-console',
    title: 'FinTech Trading Dashboard | Case Study | DigiHust',
    description: 'A real-time trading interface designed to handle high-frequency market updates through WebSockets and efficient React rendering.',
    h1: 'A Trading Interface Built for Real-Time Data.',
    summary: 'The React dashboard used virtualised tables and WebSocket data pipelines to process more than 2,000 price updates per second while maintaining 60 FPS.',
  },
  {
    path: '/portfolio/ai-logistics-customer-bot',
    title: 'AI Customer Support for Logistics | Case Study | DigiHust',
    description: 'A WhatsApp-based AI support assistant built for LogiXpress, connecting customer conversations with shipment information and internal systems.',
    h1: 'Helping Customers Get Answers Faster.',
    summary: 'An OpenAI-powered assistant connected to the WhatsApp Business API and an ERP tracking database, resolving a reported 78% of customer enquiries automatically.',
  },
  {
    path: '/portfolio/ecommerce-luxury-brand',
    title: 'Luxury Brand Identity & Shopify Store | Case Study | DigiHust',
    description: 'A complete visual identity and custom Shopify storefront for a luxury goods brand, designed to create a consistent shopping experience across devices.',
    h1: 'Bringing a Luxury Brand Online.',
    summary: 'The work included brand identity, a Shopify storefront, and mobile design mockups. The project reported $280K in revenue during its first 30 days.',
  },

  // Blog Posts

  {
    path: '/blog/how-to-architect-nextjs-for-ai-crawlers',
    title: 'Making Next.js Websites Easier for Search Engines and AI Crawlers | DigiHust',
    description: 'A practical look at how server rendering and static pre-rendering help search engines and AI crawlers understand content on modern web applications.',
    h1: 'Preparing Next.js Websites for Search and AI Crawlers.',
    summary: 'Learn how pre-rendering, structured data, and llms.txt can make website content easier for search engines and AI-powered tools to discover.',
  },
  {
    path: '/blog/demystifying-ai-automations-n8n-vs-custom-python',
    title: 'n8n or Custom Python? Choosing the Right Tool for Automation | DigiHust',
    description: 'A practical comparison of n8n workflows and custom Python services, including when each approach makes sense for business automation.',
    h1: 'Choosing Between n8n and Custom Python Automation.',
    summary: 'Explore the strengths and limitations of visual workflow tools and custom code, and how to choose an approach based on your requirements.',
  },
  {
    path: '/blog/owasp-top-10-web-security-checklist-for-startups',
    title: 'A Web Application Security Checklist for Startups | DigiHust',
    description: 'A developer-focused checklist for reviewing common web application security risks, from access control and injection to authentication and data exposure.',
    h1: 'The Web Security Checks Every Startup Should Make.',
    summary: 'A practical guide to reviewing authentication, access control, input handling, security headers, databases, and cloud configuration before launch.',
  },
];

console.log('Generating pre-rendered static HTML for AI crawlers & SEO...');

routes.forEach((route) => {
  let html = templateHtml;

  // Replace Title
  html = html.replace(/<title>.*?<\/title>/, `<title>${route.title}</title>`);

  // Replace Meta Description
  html = html.replace(
    /<meta name="description" content=".*?" \/>/,
    `<meta name="description" content="${route.description}" />`
  );

  // Add Canonical link & OpenGraph tags in head
  const baseUrl = process.env.VITE_SITE_URL || 'https://digihust.vercel.app';
  const canonicalUrl = `${baseUrl}${route.path === '/' ? '/' : route.path}`;
  const headInjection = `
    <link rel="canonical" href="${canonicalUrl}" />
    <meta property="og:title" content="${route.title}" />
    <meta property="og:description" content="${route.description}" />
    <meta property="og:url" content="${canonicalUrl}" />
    <meta property="og:type" content="${route.ogType || 'website'}" />
    <meta property="og:site_name" content="DigiHust" />
    <meta property="og:image" content="${baseUrl}/og-image.jpg?v=2" />
    <meta property="og:image:type" content="image/jpeg" />
    <meta property="og:image:width" content="1733" />
    <meta property="og:image:height" content="907" />
    <meta property="og:image:alt" content="DigiHust | Hustle. Create. Deliver." />
    <meta name="twitter:image" content="${baseUrl}/og-image.jpg?v=2" />
    <meta name="twitter:image:alt" content="DigiHust | Hustle. Create. Deliver." />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="${route.title}" />
    
    <meta name="twitter:description" content="${route.description}" />
    <script type="application/ld+json">${JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'ProfessionalService',
    name: 'DigiHust',
    url: baseUrl,
    logo: `${baseUrl}/logo.png`,
    image: `${baseUrl}/og-image.jpg`,
    description: route.description,
    address: {
      '@type': 'PostalAddress',
      addressCountry: 'PK'
    },
    founder: [
      {
        '@type': 'Person',
        name: 'Mahad Abbas',
        jobTitle: 'Founder & CEO'
      },
      {
        '@type': 'Person',
        name: 'Muhammad Haseeb',
        jobTitle: 'Co-Founder'
      }
    ]
  })}</script>${route.path === '/' ? `\n    <script type="application/ld+json">{"@context": "https://schema.org", "@type": "FAQPage", "mainEntity": [{"@type": "Question", "name": "What does DigiHust do?", "acceptedAnswer": {"@type": "Answer", "text": "DigiHust is a managed digital services company delivering end-to-end solutions across five core disciplines: Web Engineering, Creative & UI/UX Design, AI & Workflow Automation, Growth Marketing & SEO, and Cybersecurity. Instead of leaving clients to coordinate disconnected contractors, we assemble dedicated specialist squads under unified technical leadership."}}, {"@type": "Question", "name": "How does DigiHust differ from hiring independent freelancers?", "acceptedAnswer": {"@type": "Answer", "text": "Managing separate freelancers means multiple negotiations, misaligned schedules, blame-shifting, and unpredictable quality. DigiHust operates as a single accountable agency partner. You receive a dedicated point of contact, synchronized sprint milestones, unified delivery, and strict service-level agreements (SLAs) for the entire project lifecycle."}}, {"@type": "Question", "name": "How fast does a project proposal arrive?", "acceptedAnswer": {"@type": "Answer", "text": "We review your project requirements and deliver a calibrated scope breakdown, architectural recommendation, and transparent milestone quote within 24 hours of your intake submission."}}, {"@type": "Question", "name": "Who does the work on client projects?", "acceptedAnswer": {"@type": "Answer", "text": "All work is completed by verified domain specialists trained and vetted through Pakistan's Digiskill ecosystem and DigiHust's internal technical benchmarks. Each squad member is matched specifically to your technical stack, whether React, Next.js, Python AI pipelines, Figma design systems, or security auditing."}}, {"@type": "Question", "name": "How does DigiHust handle quality assurance?", "acceptedAnswer": {"@type": "Answer", "text": "Every deliverable undergoes multi-stage internal review before reaching your team. Senior technical architects verify code quality, performance metrics, and security compliance to ensure all work meets production standards prior to milestone sign-off."}}, {"@type": "Question", "name": "What does the Quality & Milestone Guarantee cover?", "acceptedAnswer": {"@type": "Answer", "text": "We provide a 100% Quality & Milestone Guarantee. Projects are divided into transparent staging sprints with agreed-upon acceptance criteria. Client feedback is integrated into each review, and you maintain complete visibility over deliverables before milestones are accepted."}}, {"@type": "Question", "name": "How do contracts, communication, and invoicing work?", "acceptedAnswer": {"@type": "Answer", "text": "You work under a single legal contract and receive a single consolidated invoice, regardless of how many disciplines are involved in your build. One dedicated project manager handles communication, timeline tracking, and squad coordination from kickoff to final handover."}}]}</script>` : ''}
  `;

  html = html.replace('</head>', `${headInjection}\n  </head>`);

  // Ensure 3D isometric boxes loader splash per Uiverse.io by Nawsome
  // templateHtml from Vite build already contains #app-boot-splash outside #root. Only inject if missing.
  if (!html.includes('id="app-boot-splash"')) {
    const rootContent = `
    <!-- Seamless Full-Bleed Boot Splash Overlay -->
    <div id="app-boot-splash" role="status" aria-label="Loading DigiHust">
      <div class="boxes-loader-wrapper">
        <!-- Ambient Lighting Stage -->
        <div class="boxes-ambient-stage" aria-hidden="true"></div>

        <!-- From Uiverse.io by Nawsome -->
        <div class="boxes" style="position:relative;z-index:10;">
          <div class="box">
            <div></div>
            <div></div>
            <div></div>
            <div></div>
          </div>
          <div class="box">
            <div></div>
            <div></div>
            <div></div>
            <div></div>
          </div>
          <div class="box">
            <div></div>
            <div></div>
            <div></div>
            <div></div>
          </div>
          <div class="box">
            <div></div>
            <div></div>
            <div></div>
            <div></div>
          </div>
        </div>

        <!-- Brand Title -->
        <div style="margin-top:48px;display:flex;flex-direction:column;align-items:center;text-align:center;position:relative;z-index:10;">
          <span style="font-family:'Outfit',system-ui,sans-serif;font-weight:800;font-size:22px;letter-spacing:-0.02em;color:var(--loader-text);">
            Digi<span style="color:var(--loader-accent);">Hust</span>
          </span>
          <p style="font-family:'Plus Jakarta Sans',system-ui,sans-serif;font-size:11px;font-weight:700;color:var(--loader-accent);letter-spacing:0.25em;text-transform:uppercase;margin-top:4px;">
            Loading Experience
          </p>
        </div>

        <!-- Progress Track -->
        <div class="loader-progress-track" aria-hidden="true" style="position:relative;z-index:10;">
          <div class="loader-progress-bar"></div>
        </div>

        <span style="position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0;">Loading DigiHust...</span>
      </div>
    </div>
    <div id="root"></div>`;
    html = html.replace(/<div id="root">\s*<\/div>/, rootContent.trim());
  }

  // Save to dist/
  if (route.path === '/') {
    fs.writeFileSync(path.join(distDir, 'index.html'), html, 'utf-8');
  } else {
    const routeClean = route.path.replace(/^\//, '');
    const targetDir = path.join(distDir, routeClean);
    fs.mkdirSync(targetDir, { recursive: true });
    fs.writeFileSync(path.join(targetDir, 'index.html'), html, 'utf-8');
    // Also save flat .html for servers that serve clean paths
    fs.writeFileSync(path.join(distDir, `${routeClean}.html`), html, 'utf-8');
  }
});

console.log(`Successfully pre-rendered ${routes.length} static HTML pages in dist/!`);

// ── JSON-LD XSS escape helper (S6) ────────────────────────────────────────────
// Escapes </script> sequences that could break out of <script> tags
function safeJsonLd(obj) {
  return JSON.stringify(obj).replace(/<\/script>/gi, '<\\/script>').replace(/</g, '\\u003c');
}

// ── Fix JSON-LD in already-written HTML files ─────────────────────────────────
// Walk dist/ and escape any existing JSON-LD blocks for safety
const allHtmlFiles = [];
function walkDir(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) walkDir(fullPath);
    else if (entry.name.endsWith('.html')) allHtmlFiles.push(fullPath);
  }
}
walkDir(distDir);
for (const f of allHtmlFiles) {
  let content = fs.readFileSync(f, 'utf-8');
  // Escape </script> inside ld+json blocks
  content = content.replace(
    /(<script type="application\/ld\+json">)([\s\S]*?)(<\/script>)/gi,
    (_, open, body, close) => open + body.replace(/<\/script>/gi, '<\\/script>') + close
  );
  fs.writeFileSync(f, content, 'utf-8');
}

// ── Sitemap (E1) ──────────────────────────────────────────────────────────────
console.log('Generating sitemap.xml...');
const sitemapUrl = process.env.VITE_SITE_URL || 'https://digihust.vercel.app';

// Assign realistic lastmod dates by content type (not "today" for everything)
// Blog posts and portfolio pages get a specific date; structural pages get a recent date
const BUILD_DATE = new Date().toISOString().split('T')[0]; // today for structural pages

// Only index public, non-private routes
const SITEMAP_EXCLUSIONS = new Set([
  '/verify', '/cert', '/verify/cert',
  '/project/track',
  '/portal', '/portal/login', '/portal/dashboard', '/portal/assignments',
  '/portal/roster', '/portal/people', '/portal/directory', '/portal/announcements',
  '/portal/certificates', '/portal/cms',
  '/dashboard', '/ledger', '/roster', '/admin',
  '/404', '/500', '/403', '/401', '/maintenance', '/offline',
  '/apply', // thank-you / utility
]);

function isExcluded(routePath) {
  for (const excl of SITEMAP_EXCLUSIONS) {
    if (routePath === excl || routePath.startsWith(excl + '/')) return true;
  }
  return false;
}

function getLastmod(routePath) {
  // Blog posts  set a specific publish date
  if (routePath === '/blog/how-to-architect-nextjs-for-ai-crawlers') return '2026-09-15';
  if (routePath === '/blog/demystifying-ai-automations-n8n-vs-custom-python') return '2026-09-22';
  if (routePath === '/blog/owasp-top-10-web-security-checklist-for-startups') return '2026-10-01';
  // Portfolio case studies  relatively stable content
  if (routePath.startsWith('/portfolio/')) return '2026-09-01';
  // Service pages update occasionally
  if (routePath.startsWith('/services/')) return '2026-10-10';
  // Core marketing pages
  return BUILD_DATE;
}

function getPriority(routePath) {
  if (routePath === '/') return '1.0';
  if (routePath.startsWith('/services/') && routePath !== '/services') return '0.9';
  if (routePath === '/services' || routePath === '/contact') return '0.9';
  if (routePath.startsWith('/portfolio/') && routePath !== '/portfolio') return '0.8';
  if (routePath.startsWith('/blog/') && routePath !== '/blog') return '0.7';
  return '0.8';
}

let sitemapContent = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n`;

routes.forEach((route) => {
  if (isExcluded(route.path)) return;
  const loc = `${sitemapUrl}${route.path === '/' ? '' : route.path}`;
  const lastmod = getLastmod(route.path);
  const priority = getPriority(route.path);
  sitemapContent += `  <url>\n    <loc>${loc}</loc>\n    <lastmod>${lastmod}</lastmod>\n    <changefreq>${route.path === '/' ? 'daily' : route.path.startsWith('/blog') ? 'monthly' : 'weekly'}</changefreq>\n    <priority>${priority}</priority>\n  </url>\n`;
});

sitemapContent += `</urlset>`;
fs.writeFileSync(path.join(distDir, 'sitemap.xml'), sitemapContent, 'utf-8');
console.log('sitemap.xml successfully generated!');

// ── Robots.txt (E2) ───────────────────────────────────────────────────────────
console.log('Generating robots.txt...');
const robotsContent = `User-agent: *
Allow: /
Disallow: /portal/
Disallow: /admin/
Disallow: /admin
Disallow: /dashboard/
Disallow: /dashboard
Disallow: /ledger/
Disallow: /ledger
Disallow: /roster/
Disallow: /roster
Disallow: /project/track/
Disallow: /api/

# AI & LLM crawlers  allowed (see /llms.txt)
User-agent: GPTBot
Allow: /

User-agent: ClaudeBot
Allow: /

User-agent: PerplexityBot
Allow: /

User-agent: Google-Extended
Allow: /

Sitemap: ${sitemapUrl}/sitemap.xml
`;
fs.writeFileSync(path.join(distDir, 'robots.txt'), robotsContent, 'utf-8');
console.log('robots.txt successfully generated!');
