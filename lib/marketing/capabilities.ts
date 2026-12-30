export type PracticeId = "intelligence" | "operations" | "automation" | "software" | "experiences";
export type Capability = {
  id: PracticeId;
  path: string;
  title: string;
  navTitle: string;
  headline: string;
  description: string;
  outcome: string;
  problems: string[];
  groups: { title: string; items: string[] }[];
  useCases: { title: string; description: string; control: string }[];
  integrations: string[];
  approach: string[];
  projects: string[];
  projectType: string;
  questions: { question: string; answer: string }[];
};

export const POSITIONING = "Custom Software. Business Intelligence. Intelligent Automation.";
export const BRAND_STATEMENT = "CEL3 Interactive designs and engineers connected digital systems that help organizations operate more efficiently, understand their data, and make better business decisions.";

export const capabilities: Capability[] = [
  {
    id: "intelligence", path: "/business-intelligence", title: "Business Intelligence & Analytics", navTitle: "Business Intelligence & Analytics",
    headline: "Turn your business data into business intelligence.",
    description: "CEL3 Interactive builds custom business intelligence software that connects your data, reveals what matters, and gives your team the tools to make informed decisions.",
    outcome: "Transform disconnected business data into meaningful, actionable intelligence.",
    problems: ["Reporting depends on exports and spreadsheets.", "Departments calculate the same KPI differently.", "Leadership cannot see what changed or why.", "Useful information is trapped in disconnected applications."],
    groups: [
      { title: "Executive intelligence", items: ["Executive dashboards and business health monitoring", "Revenue, profitability, and strategic KPIs", "Department and multi-location performance", "Revenue versus target and period comparisons"] },
      { title: "Operational intelligence", items: ["Workflow efficiency and resource utilization", "Bottleneck and productivity analysis", "Role-based reporting and performance alerts", "Embedded analytics inside operational software"] },
      { title: "Customer intelligence", items: ["Customer behavior and segmentation", "Retention and lifetime-value analysis", "Sales funnel visibility", "Marketing and channel performance"] },
      { title: "Financial intelligence", items: ["Revenue, expenses, and profitability reporting", "Payment visibility and overdue receivables", "Custom financial dashboards", "Consistent metric definitions and reporting periods"] },
      { title: "Connected data", items: ["Data consolidation and supported API integrations", "Custom KPI models and data visualization", "Automated reporting, exports, and configurable alerts", "AI-assisted data exploration and predictive analysis where appropriate"] },
    ],
    useCases: [
      { title: "Investigate declining sales", description: "Compare locations, products, and channels, then drill into the records behind a change.", control: "Analytical recommendation; a person decides what to do." },
      { title: "Act on low inventory", description: "Surface stock risk and route a replenishment request into an approval workflow.", control: "Human-approved action before an order is placed." },
      { title: "Follow up on overdue invoices", description: "Connect payment visibility to a reviewed follow-up queue, with ownership and delivery history.", control: "Human approval, or a specifically authorized automation." },
      { title: "Resolve an operational bottleneck", description: "Identify constrained work, assign a corrective task, and monitor the response in the same system.", control: "Authorized operational action with role-based access." },
      { title: "Find retention opportunities", description: "Identify changes in repeat activity and prepare relevant outreach for review.", control: "An insight is not automatic permission to contact a customer." },
    ],
    integrations: ["Existing databases and business applications", "Accounting and payment systems with supported access", "CRM, commerce, booking, and marketing APIs", "Authorized spreadsheets, files, and reporting sources"],
    approach: ["Agree on the decisions the system needs to support.", "Audit data sources, access, quality, and ownership.", "Define reconciled KPIs, permissions, and reporting periods.", "Build and test dashboards against underlying records.", "Connect approved operational responses and reporting workflows."],
    projects: ["meterwise", "forgeos"], projectType: "business-intelligence",
    questions: [
      { question: "Do we need a new website?", answer: "No. A BI platform can be a standalone application that connects to the systems you already use. Replacing a website is not a prerequisite." },
      { question: "Can we keep our current business software?", answer: "Often, yes. Discovery establishes which APIs, exports, database connections, and permissions are available before an integration is promised." },
      { question: "Will AI make business decisions automatically?", answer: "Not by default. Recommendations, human-approved actions, and authorized automations are separate capabilities with explicit controls." },
    ],
  },
  {
    id: "operations", path: "/business-consoles-operations-platforms", title: "Business Operations Platforms", navTitle: "Business Operations Platforms",
    headline: "One connected system for the way your business works.",
    description: "Purpose-built operating software for the people, records, and processes behind your business. Bring day-to-day work together without forcing a new public website into the project.",
    outcome: "Manage operations through connected software instead of disconnected applications and spreadsheets.",
    problems: ["Staff re-enter the same information in several tools.", "Client requests, documents, and delivery context are scattered.", "Handoffs depend on inboxes and individual memory.", "Access to business information is difficult to control."],
    groups: [
      { title: "Manage customers and delivery", items: ["Custom CRM and client management", "Client requests, notes, files, and activity timelines", "Customer and employee portals", "Internal tasks and workflow management"] },
      { title: "Run daily operations", items: ["Inventory and order management", "Scheduling, bookings, and staff coordination", "Billing and payment management", "Document management and approval paths"] },
      { title: "Keep the organization connected", items: ["Admin consoles and business operating systems", "Role-based access and staff management", "Multi-location views and operational reporting", "Shared records, integrations, and accountable handoffs"] },
    ],
    useCases: [
      { title: "A client delivery workspace", description: "Bring proposals, requests, files, status updates, and communication around a shared client record.", control: "Team and client roles see the information appropriate to them." },
      { title: "Multi-location operations", description: "Coordinate people, schedules, orders, and location-level reporting without duplicating entire systems.", control: "Location and organization permissions are designed explicitly." },
      { title: "An internal operating console", description: "Replace repeated spreadsheet handoffs with structured work, assigned responsibility, and visible progress.", control: "Approval steps remain with the people accountable for them." },
    ],
    integrations: ["Existing CRM and customer records", "Payments, calendars, and accounting APIs", "Document storage and email services", "Internal systems and supported data exports"],
    approach: ["Map the actual workflow and where it breaks down.", "Define shared records, roles, and approval boundaries.", "Design the smallest useful connected operating workflow.", "Integrate, test, and roll out with the team.", "Refine reporting and handoffs after real use."],
    projects: ["forgeos", "griotos", "magdalenas-metaphysical"], projectType: "business-operations",
    questions: [
      { question: "Can this be internal-only software?", answer: "Yes. An operations platform can serve your employees or clients independently of your public website." },
      { question: "Do we need to replace every tool at once?", answer: "No. A phased integration can start with one important workflow, preserve useful systems, and expand after validation." },
    ],
  },
  {
    id: "automation", path: "/ai-intelligent-automation", title: "AI & Intelligent Automation", navTitle: "AI & Intelligent Automation",
    headline: "Less repetitive work. More control over what happens next.",
    description: "Practical AI and workflow automation that connect to your business processes, respect permissions, and keep people in control of consequential actions.",
    outcome: "Reduce repetitive work and improve operational efficiency through practical, controlled automation.",
    problems: ["Teams spend time moving information between systems.", "Reports and follow-ups are repeatedly assembled by hand.", "Existing AI tools lack the context needed to be useful.", "Uncontrolled automation could create errors or unwanted actions."],
    groups: [
      { title: "Business assistance", items: ["AI-powered business assistants", "Natural-language interfaces", "AI-assisted customer management", "Operational insights and data exploration"] },
      { title: "Workflow automation", items: ["Trigger-based internal workflows", "Document processing and reporting", "Reviewed communications and intelligent notifications", "Human-in-the-loop approvals and exception handling"] },
      { title: "Connected applications", items: ["Custom AI-enabled applications", "API and system-to-system integrations", "Authorized knowledge and business context", "Logging, permissions, and observable outcomes"] },
    ],
    useCases: [
      { title: "Prepare a daily operating brief", description: "Summarize authorized operational data and link observations back to the underlying records.", control: "Analysis only; the assistant does not silently change records." },
      { title: "Review a customer response", description: "Draft a useful reply from relevant context and place it in a review queue.", control: "A person approves the message before sending." },
      { title: "Route a document", description: "Extract structured information, flag uncertainty, and send the result into a controlled workflow.", control: "Low-confidence or sensitive cases require human review." },
    ],
    integrations: ["Authorized business APIs and data stores", "Email, documents, and knowledge sources", "CRM, task, and workflow systems", "Supported AI providers selected for the use case"],
    approach: ["Identify a repetitive process worth improving.", "Specify data access, approval rules, and failure handling.", "Prototype with representative non-confidential examples.", "Evaluate useful outputs, errors, and exception paths.", "Deploy incrementally with monitoring and human oversight."],
    projects: ["flowforge", "griotos", "magdalenas-metaphysical"], projectType: "ai-automation",
    questions: [
      { question: "Can we automate only part of a workflow?", answer: "Yes. Automation is often most useful when it handles preparation or routing while people retain approval and exception handling." },
      { question: "Will our information be sent to an AI provider?", answer: "Provider access, data handling, retention, and permitted information are explicit design decisions made during discovery—not assumptions built into a demo." },
    ],
  },
  {
    id: "software", path: "/custom-software-development", title: "Custom Software & Application Development", navTitle: "Custom Software Development",
    headline: "Software engineered around your business.",
    description: "Custom internal applications, enterprise workflows, SaaS products, portals, and modernized software for organizations whose requirements do not fit an off-the-shelf product.",
    outcome: "Develop secure, maintainable software that solves specific organizational challenges.",
    problems: ["The business has outgrown spreadsheets.", "A legacy desktop application is difficult to maintain.", "Existing enterprise systems do not share information.", "Specialized workflows do not fit available software."],
    groups: [
      { title: "Build the right application", items: ["Enterprise and internal business applications", "Custom web applications and SaaS products", "Customer and employee portals", "Mobile applications and progressive web apps"] },
      { title: "Modernize existing software", items: ["Legacy application assessment", "Desktop-to-web migrations", "Database-driven and cloud applications", "Incremental modernization and data transition planning"] },
      { title: "Engineer the connections", items: ["API development and third-party integrations", "Software architecture and maintainable interfaces", "Permissions, validation, testing, and deployment", "Workflow applications and operational reporting"] },
    ],
    useCases: [
      { title: "Modernize a desktop workflow", description: "Document the rules and data behind an older application, then plan a web-based replacement in manageable stages.", control: "Migration is validated before existing records or workflows are replaced." },
      { title: "Create a specialized internal tool", description: "Give employees an application tailored to their roles, shared data, and operational responsibilities.", control: "Access and actions are defined by role and business requirements." },
      { title: "Develop a software product", description: "Shape a SaaS or mobile product around a clear user problem, maintainable architecture, and an achievable first release.", control: "Scope, supported platforms, and operational responsibilities are agreed before build." },
    ],
    integrations: ["C#/.NET systems and supported databases", "TypeScript and modern web applications", "Existing APIs and third-party services", "Cloud storage, payments, identity, and business systems"],
    approach: ["Understand the business and existing application behavior.", "Define requirements, architecture, and migration boundaries.", "Prototype the important workflows with intended users.", "Build, test, and deploy in reviewable increments.", "Document and support the system after launch."],
    projects: ["forgeos", "griotos", "biobox"], projectType: "internal-application",
    questions: [
      { question: "Can we hire CEL3 without buying a website?", answer: "Yes. Internal applications, integrations, BI software, modernization, and product development are standalone projects." },
      { question: "Which technologies can the project use?", answer: "The existing CEL3 codebase demonstrates TypeScript, modern web applications, C#/.NET Windows hosts, API integration, and database-driven workflows. The project architecture is chosen around its actual requirements." },
    ],
  },
  {
    id: "experiences", path: "/web-interactive-experiences", title: "Web & Interactive Experiences", navTitle: "Web & Interactive Experiences",
    headline: "A better experience between your business and its customers.",
    description: "Responsive websites, commerce platforms, and interactive digital experiences that express the brand and connect customers to useful services and business workflows.",
    outcome: "Create compelling digital experiences that connect businesses with their customers.",
    problems: ["Customers struggle to find the right information or next step.", "Public pages and operational tools feel disconnected.", "Commerce, content, and customer journeys have grown separately.", "The team needs a clearer way to maintain the experience."],
    groups: [
      { title: "Customer-facing experiences", items: ["Business websites and responsive design", "E-commerce and customer accounts", "Interactive digital and product experiences", "Membership platforms and customer-facing applications"] },
      { title: "Useful business connections", items: ["Conversion, booking, and inquiry workflows", "Content management systems", "Website modernization", "Brand-focused experiences with practical operational paths"] },
    ],
    useCases: [
      { title: "A connected commerce experience", description: "Organize discovery, product information, accounts, and checkout around the customer journey.", control: "Payments and customer information use the agreed provider and access model." },
      { title: "A service-business website", description: "Help visitors understand the offering and reach the right booking, inquiry, or account workflow.", control: "The public experience connects to useful operations rather than replacing every existing system." },
      { title: "A digital product experience", description: "Bring information and interaction together in a responsive application people can use from different devices.", control: "Usability, accessibility, and maintenance are part of delivery." },
    ],
    integrations: ["Supported commerce and payment services", "Booking, CRM, and inquiry workflows", "Content management and authorized media", "Customer accounts, analytics, and operational APIs"],
    approach: ["Clarify the customer journey and business goals.", "Organize content, accessibility, and conversion paths.", "Design within the established brand.", "Build and connect the approved workflows.", "Test across devices and support ongoing content changes."],
    projects: ["sacred-vibes-yoga", "magdalenas-metaphysical", "haus-of-anubis"], projectType: "website-commerce",
    questions: [
      { question: "Does CEL3 still build websites?", answer: "Yes. Websites and interactive customer experiences remain a core practice alongside BI, operations platforms, intelligent automation, and custom software." },
      { question: "Can the website connect to our existing tools?", answer: "Where supported, yes. Integration access, privacy, permissions, and the customer journey are reviewed before an implementation is proposed." },
    ],
  },
];

export function getCapability(id: PracticeId) { return capabilities.find(capability => capability.id === id)!; }
