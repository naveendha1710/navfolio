import React from 'react';
import project1Img from '../assets/projects_image/project_1.webp';
import project2Img from '../assets/projects_image/project_2.webp';
import project3Img from '../assets/projects_image/project_3.webp';

export interface SocialLink {
  label: string;
  url: string;
  username: string;
}

export interface ProfileData {
  personalInfo: {
    name: string;
    shortName: string;
    nickname: string;
    title: string;
    description: string;
    email: string;
    resumeDownloadName?: string;
    resumeUrl?: string;
  };
  socialLinks: {
    github: SocialLink;
    linkedin: SocialLink;
    instagram: SocialLink;
    discord: {
      label: string;
      username: string;
    };
  };
}

export const profile: ProfileData = {
  personalInfo: {
    name: "Naveen Kumar S",
    shortName: "Naveen",
    nickname: "Nav",
    title: "AI/ML | AI Developer | PC Hardware & Tech Enthusiast",
    description: "Portfolio of Naveen Kumar S — AI/ML student and developer.",
    email: "nav.cs@outlook.com",
    resumeDownloadName: "Resume.pdf",
    resumeUrl: "/resume.pdf",
  },
  socialLinks: {
    github: {
      label: "GitHub / naveendha1710",
      url: "https://github.com/naveendha1710",
      username: "naveendha1710",
    },
    linkedin: {
      label: "LinkedIn / nav-cs",
      url: "https://www.linkedin.com/in/nav-cs/",
      username: "nav-cs",
    },
    instagram: {
      label: "Instagram / @_nav_en._",
      url: "https://www.instagram.com/_nav_en._/?utm_source=ig_web_button_share_sheet",
      username: "@_nav_en._",
    },
    discord: {
      label: "Discord: ray7905",
      username: "ray7905",
    },
  },
};

export const sampleBookPages = [
  {
    pageNumber: 1,
    title: "The Spark",
    content: (
      <div className="space-y-3 pt-1 text-neutral-800 font-serif leading-relaxed text-xs sm:text-sm select-none">
        <p>
          It all started when he was a pretty lazy 13-year-old. He was handed an old, rundown laptop that he ignored for days.
        </p>
        <p>
          One afternoon, purely out of boredom, he finally booted it up and found a copy of <i>Far Cry 3</i>. He played through the whole game and was totally hooked. Excited, he tried to install a bunch of other games, but they kept crashing or simply wouldn't run.
        </p>
      </div>
    ),
    backContent: (
      <div className="space-y-3 pt-1 text-neutral-800 font-serif leading-relaxed text-xs sm:text-sm select-none">
        <h3 className="text-lg font-medium text-center mb-4 text-neutral-900 tracking-tight font-serif">
          The Bottleneck
        </h3>
        <p>
          He wanted to know why, which led him down a massive rabbit hole. He quickly realized his hardware was the bottleneck.
        </p>
        <p>
          Instead of giving up, he started tweaking everything he could. He figured out how to allocate virtual RAM just to keep heavier programs running. When the laptop started overheating from the strain, he grabbed a screwdriver, opened it up, and learned how to apply fresh thermal paste to the CPU.
        </p>
      </div>
    ),
  },
  {
    pageNumber: 2,
    title: "Under the Hood",
    content: (
      <div className="space-y-3 pt-1 text-neutral-800 font-serif leading-relaxed text-xs sm:text-sm select-none">
        <p>
          That old laptop became his testing ground. He dug deeply into the OS registry to optimize performance, explored cloud computing to bypass his local limits, and picked up basic coding to script his own improvements.
        </p>
        <p>
          Before long, he wasn't just playing games; he was actively involved in tech communities, obsessed with PC building, hardware specs, and squeezing out every drop of performance.
        </p>
      </div>
    ),
    backContent: (
      <div className="space-y-3 pt-1 text-neutral-800 font-serif leading-relaxed text-xs sm:text-sm select-none">
        <h3 className="text-lg font-medium text-center mb-4 text-neutral-900 tracking-tight font-serif">
          The Next Level
        </h3>
        <p>
          Then, one day, he was reading about Artificial Intelligence. What caught his attention wasn't just the smart software—it was how incredibly hardware-hungry it was.
        </p>
        <p>
          Training neural networks requires massive compute power and optimized architecture. He had spent... figuring out how to push a weak laptop to its absolute limits, so naturally... Curious... he opened a new tab... ready to see exactly how it worked!.
        </p>
      </div>
    ),
  },
];

export interface ProjectItem {
  id: string;
  numberLabel: string;
  title: string;
  subtitle: string;
  techStack: string[];
  bullets: string[];
  placeholderBg: string;
  placeholderTextColor: string;
  imageSrc: string;
  githubUrl?: string;
}

export const projectsData: ProjectItem[] = [
  {
    id: "project-1",
    numberLabel: "Project 1",
    title: "ERP System",
    subtitle: "Full Stack with AI",
    techStack: ["React.js", "Node.js", "TypeScript", "PostgreSQL", "Supabase", "MCP"],
    bullets: [
      "Built a production-grade ERP handling Tenant, Asset management, Helpdesk and 50,000+ tracked assets",
      "Implemented agentic AI workflows for automated task routing and management across institutional departments",
    ],
    placeholderBg: "bg-[#f3efea]",
    placeholderTextColor: "text-amber-900/70",
    imageSrc: project1Img,
  },
  {
    id: "project-2",
    numberLabel: "Project 2",
    title: "Semantic Router & LLM Caching Gateway",
    subtitle: "AI & Infrastructure Gateway",
    techStack: ["Python", "FastAPI", "Redis", "Docker"],
    bullets: [
      "Built an LLM gateway with semantic caching (vector similarity, Redis-backed) and complexity-based routing across cloud and local providers, reducing repeated API calls.",
      "Added quality-gated caching, and provider failover; benchmarking, and load testing, backed by 145 automated tests.",
    ],
    placeholderBg: "bg-[#2b41f7]",
    placeholderTextColor: "text-white",
    imageSrc: project2Img,
    githubUrl: "https://github.com/naveendha1710/LLM-Gateway_Semantic-Caching-Complexity-Based-Routing",
  },
  {
    id: "project-3",
    numberLabel: "Project 3",
    title: "LLM Quantization Pipeline",
    subtitle: "Local AI & Benchmarking Toolkit",
    techStack: ["Python", "Hugging Face", "optimum-quanto"],
    bullets: [
      "Built a pure-Python pipeline to download, quantize (INT8/INT4), benchmark, and run LLMs (Qwen2.5, Llama 3) locally on CPU, without relying on pre-quantized downloads.",
      "Designed modular CLI scripts to benchmark size, load time, and tokens/s across BF16, INT8, and INT4 quantization levels, plus an interactive chat mode.",
    ],
    placeholderBg: "bg-[#f1f1f3]",
    placeholderTextColor: "text-slate-800",
    imageSrc: project3Img,
    githubUrl: "https://github.com/naveendha1710/quantize_llm_model",
  },
];

export interface FaqItemData {
  question: string;
  answer: React.ReactNode;
}

export const faqItemsData: FaqItemData[] = [
  {
    question: "Education & Qualifications",
    answer: (
      <div className="space-y-1.5 font-sans">
        <h4 className="font-bold text-slate-900 text-base sm:text-lg">
          B. Sc Artificial Intelligence & Machine Learning
        </h4>
        <p className="text-slate-600 text-sm">
          Rathinam global deemed to be university, Coimbatore
        </p>
        <div className="text-xs font-mono text-slate-500 mt-1">
          2024 – 2027
        </div>
      </div>
    ),
  },
  {
    question: "AI Developer — Rathinam Group of Institutions (Internship)",
    answer: (
      <div className="space-y-2 font-sans text-sm sm:text-base leading-relaxed text-slate-700">
        <div className="text-xs font-mono text-slate-500 mb-2">Sep 2025 – Aug 2026</div>
        <ul className="space-y-1.5 list-disc pl-4">
          <li>
            Developed an institution-wide ERP System as an AI developer, currently live with 100+ users and active in production use.
          </li>
          <li>
            Built modules for ticketing and asset management, enabling tracking of 50,000+ labeled assets across the institution.
          </li>
        </ul>
      </div>
    ),
  },
  {
    question: "Software Tester — SMARTMATE Systems (Internship)",
    answer: (
      <div className="space-y-2 font-sans text-sm sm:text-base leading-relaxed text-slate-700">
        <div className="text-xs font-mono text-slate-500 mb-2">Jan 2025 – Aug 2025</div>
        <ul className="space-y-1.5 list-disc pl-4">
          <li>
            Identified and reported 80+ UI/UX bugs across the application, improving user experience and software stability.
          </li>
          <li>
            Conducted cross-device testing to ensure consistent functionality and interface quality.
          </li>
        </ul>
      </div>
    ),
  },
  {
    question: "BNB Chain x YZi Labs Hack Series — Bengaluru",
    answer: (
      <div className="space-y-2 font-sans text-sm sm:text-base leading-relaxed text-slate-700">
        <div className="text-xs font-mono text-slate-500 mb-2">Feb 2026 • National Hackathon</div>
        <ul className="space-y-1.5 list-disc pl-4">
          <li>Finals (Top 50) in the Web3 Track.</li>
          <li>Finalist in the national hack series held in Bengaluru.</li>
        </ul>
      </div>
    ),
  },
  {
    question: "Certifications & Specializations",
    answer: (
      <div className="space-y-2.5 font-sans text-sm sm:text-base leading-relaxed text-slate-700">
        <div className="text-xs font-mono text-slate-500 mb-2">Verified Professional Certifications</div>
        <ul className="space-y-2 list-none p-0">
          <li className="flex items-center justify-between gap-2 border-b border-slate-200/60 pb-1.5">
            <span className="font-medium text-slate-900">Building with the Claude API</span>
            <a
              href="https://verify.skilljar.com/c/vf88223oydx7"
              target="_blank"
              rel="noopener noreferrer"
              className="text-xs font-mono text-indigo-600 hover:text-indigo-800 underline flex-shrink-0"
            >
              Verify ↗
            </a>
          </li>
          <li className="flex items-center justify-between gap-2 border-b border-slate-200/60 pb-1.5">
            <span className="font-medium text-slate-900">Claude 101</span>
            <a
              href="https://verify.skilljar.com/c/os379o7gmra2"
              target="_blank"
              rel="noopener noreferrer"
              className="text-xs font-mono text-indigo-600 hover:text-indigo-800 underline flex-shrink-0"
            >
              Verify ↗
            </a>
          </li>
          <li className="flex items-center justify-between gap-2 border-b border-slate-200/60 pb-1.5">
            <span className="font-medium text-slate-900">Introduction to Agent Skills</span>
            <a
              href="https://verify.skilljar.com/c/qe93iuagc3zy"
              target="_blank"
              rel="noopener noreferrer"
              className="text-xs font-mono text-indigo-600 hover:text-indigo-800 underline flex-shrink-0"
            >
              Verify ↗
            </a>
          </li>
          <li className="flex items-center justify-between gap-2 border-b border-slate-200/60 pb-1.5">
            <span className="font-medium text-slate-900">Introduction to Model Context Protocol (MCP)</span>
            <a
              href="https://verify.skilljar.com/c/sutmkqburgbd"
              target="_blank"
              rel="noopener noreferrer"
              className="text-xs font-mono text-indigo-600 hover:text-indigo-800 underline flex-shrink-0"
            >
              Verify ↗
            </a>
          </li>
          <li className="flex items-center justify-between gap-2 border-b border-slate-200/60 pb-1.5">
            <span className="font-medium text-slate-900">Agentic AI for Developers: Concepts and Application for Enterprises</span>
            <a
              href="https://www.linkedin.com/learning/certificates/a3df8a5f5c782b922851344e2d0057a1dd29b586ada70f57b5755e9b1ec2299a"
              target="_blank"
              rel="noopener noreferrer"
              className="text-xs font-mono text-indigo-600 hover:text-indigo-800 underline flex-shrink-0"
            >
              Verify ↗
            </a>
          </li>
          <li className="flex items-center justify-between gap-2">
            <span className="font-medium text-slate-900">Docker Foundations Professional Certificate</span>
            <a
              href="https://www.linkedin.com/learning/certificates/058d254049f204ba9297a5c20d68ccc5be0286a52070c329cc618b9c41a690c9"
              target="_blank"
              rel="noopener noreferrer"
              className="text-xs font-mono text-indigo-600 hover:text-indigo-800 underline flex-shrink-0"
            >
              Verify ↗
            </a>
          </li>
        </ul>
      </div>
    ),
  },
];
