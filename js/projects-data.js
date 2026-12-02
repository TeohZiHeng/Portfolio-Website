/* =========================================================
   Project list, shared by index.html (filing cabinet) and archive.html.
   Add new projects here; both pages pick them up.
   category: 'applied-work' | 'dashboard' | 'arcade'
   status:   'live' | 'in-progress' | 'coming-soon'
========================================================= */
window.PROJECTS = [
  {
    id: 'llm-recruitment-screening',
    category: 'applied-work',
    status: 'live',
    title: 'Large Language Model–Powered Recruitment Screening Automation',
    description: 'An end-to-end n8n workflow for resume processing, LLM-based candidate evaluation, structured data handling, and automated recruitment operations.',
    tags: ['LLMs', 'Workflow', 'n8n'],
    image: 'project-thumbnails/llm-recruitment-screening.png',
    github: 'https://github.com/TeohZiHeng/Large-Language-Model-Powered-Recruitment-Screening-Automation',
    demo: 'https://www.youtube.com/watch?v=-lDgSbSYgcY'
  },
  {
    id: 'LLM-Powered-Document-Data-Extraction-System',
    category: 'applied-work',
    status: 'live',
    title: 'Large-Language-Model-Powered-Document-Data-Extraction-System',
    description: 'A local AI-powered document extraction platform that converts invoices, receipts, etc. into structured data with up to 99.7% accuracy. The system combines Qwen3-VL for multimodal understanding, RapidOCR for text grounding, and rule-based validation and recovery to improve extraction reliability',
    tags: ['PyQt', 'Ollama', 'RAPIDOCR', 'Pydantic','SQLite'],
    image: 'project-thumbnails/vision-llm-document-extraction.png',
    github: 'https://github.com/TeohZiHeng/Large-Language-Model-Powered-Document-Data-Extraction-System/tree/main',
    demo: 'https://www.youtube.com/watch?v=ndw33Gpt8bU'
  },
  // {
  //   id: 'inquiry-resolution-platform',
  //   category: 'applied-work',
  //   status: 'live',
  //   title: 'Automated Inquiry Resolution Platform',
  //   description: 'A practical automation build focused on routing and resolving repetitive business inquiries through a connected workflow.',
  //   tags: ['Automation', 'Workflow', 'Python'],
  //   image: 'project-thumbnails/inquiry-resolution-platform.jpg',
  //   github: '',
  //   demo: ''
  // },
  {
    id: 'tzh-visualized-dashboard',
    category: 'dashboard',
    status: 'live',
    title: 'TZH Sales Performance Analytics',
    description: 'An interactive executive sales dashboard built to track top-line revenue, gross margins, and distribution performance across regional markets and sales channels. It transforms raw transactional data into actionable insights for strategic decision-making and YoY growth tracking.',
    tags: ['Power BI', 'Modelling', 'DAX'],
    image: 'project-thumbnails/tzh-visualized-dashboard.png',
    github: 'https://github.com/TeohZiHeng/TZH-Sales-Performance-Analytics',
    demo: ''
  },
  // {
  //   id: 'qs-university-dashboard',
  //   category: 'dashboard',
  //   status: 'live',
  //   title: 'QS University Analytics Dashboard',
  //   description: 'Competition analysis exploring international student distribution, research output, and institutional performance using global QS data.',
  //   tags: ['Data Analysis', 'Dashboard', 'Storytelling'],
  //   image: 'project-thumbnails/qs-university-dashboard.jpg',
  //   github: '',
  //   demo: ''
  // },
  // {
  //   id: 'dashboard-next',
  //   category: 'dashboard',
  //   status: 'in-progress',
  //   title: 'Next Dashboard Build',
  //   description: 'A new analytics project is being prepared for the archive. This slot stays visible so the three-column shelf remains complete.',
  //   tags: ['In Progress'],
  //   image: '',
  //   github: '',
  //   demo: ''
  // },
  {
    id: 'arcade-01',
    category: 'arcade',
    status: 'coming-soon',
    title: 'Arcade Project 01',
    description: 'Experimental build slot reserved for a playful prototype, interaction study, or small project made to learn by doing.',
    tags: ['Coming Soon'],
    image: '',
    github: '',
    demo: ''
  }
];
