// Personal details used across the site.
export const site = {
  name: 'Sai Anirudh',
  /** Shown under the name in display type, so the role registers at a glance. */
  role: 'AI/ML engineer · LLMs & agents',
  /** The hero's one line. The linked part points at a project section. */
  intro: {
    before: 'I train and evaluate models. Most recently, ',
    link: { text: 'a diffusion model that draws every frame of a game', href: '#localwm' },
    after: ' at 15 FPS on my laptop.',
  },
  /** Status, kept in the hero because it's what a recruiter checks first. */
  status: 'B.Tech AI & Data Science, class of 2027. Open to AI/ML internships.',
  /** One line of proof under the intro. */
  proof: ['Merged PRs in PyTorch and pandas', 'Top 2% of 89K teams, Amazon ML Challenge'],
  bio: 'Most of what I’ve learned came from measuring my own models and finding where they break. Next, I want to do that on a team that ships models people use.',
  about: [
    { label: 'Studying', text: 'B.Tech in AI & Data Science, KJ Somaiya School of Engineering, class of 2027 · CGPA 9.27/10' },
    { label: 'Experience', text: 'Data Science intern, Paradise Group, May to July 2026: a delay-risk classifier at 0.88 F1 and a completion-time forecast with 38% lower error than the baseline' },
    { label: 'Achievements', text: 'Amazon ML Challenge 2026, top 2% of 89K teams · Codeforces Specialist' },
    { label: 'Works in', text: 'Python, Rust, C++ and TypeScript' },
  ],
  links: {
    github: 'https://github.com/aniyow07',
    linkedin: 'https://www.linkedin.com/in/anirudh07/',
    email: 'anirudhsai2005@gmail.com',
    resume: './resume.pdf',
    source: 'https://github.com/aniyow07/aniyow07.github.io',
    // The gamified version of this portfolio: projects as planets.
    solarSystem: 'https://aniyow07.github.io/portfolio-v3/',
  },
};
