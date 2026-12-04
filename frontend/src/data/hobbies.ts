export interface HobbyItem {
  label: string;
  description: string;
}

export interface HobbyCategory {
  id: string;
  shortLabel: string;
  label: string;
  items: HobbyItem[];
}

export const DEFAULT_HOBBY = 'Indie, Rock, or Lo-Fi Music';

export const HOBBY_CATEGORIES: HobbyCategory[] = [
  {
    id: 'gaming',
    shortLabel: 'Gaming',
    label: 'Gaming',
    items: [
      {
        label: 'Co-op & Multiplayer Games',
        description:
          'Signals right away that you are down to team up and play together rather than just chatting.',
      },
      {
        label: 'Souls-like & Action RPGs',
        description:
          'For Elden Ring, Dark Souls, Sekiro, and boss-fight strategy chats.',
      },
      {
        label: 'Chess & Strategy Games',
        description:
          'Draws analytical minds and offers an instant activity you can play together online.',
      },
      {
        label: 'Indie & Story Games',
        description:
          'Great for bonding over narrative gems, soundtracks, and hidden indie favorites.',
      },
      {
        label: 'Game Development & Modding',
        description:
          'Bridges the gap between coding, design, and gaming.',
      },
    ],
  },
  {
    id: 'tech-science',
    shortLabel: 'Tech',
    label: 'Tech & Science',
    items: [
      {
        label: 'AI & Automation',
        description:
          'Great for matching with builders, tech enthusiasts, and curious problem-solvers.',
      },
      {
        label: 'Coding & Side Projects',
        description:
          'Connect with developers shipping weekend builds, apps, and open-source tools.',
      },
      {
        label: 'Astronomy & Sci-Fi',
        description:
          'Appeals to big-picture thinkers who enjoy space, futuristic tech, or speculative concepts.',
      },
      {
        label: 'Cybersecurity & Linux',
        description:
          'For homelabs, CTFs, privacy setups, and terminal tinkering.',
      },
      {
        label: 'Hardware & Gadgets',
        description:
          'Keyboards, PC builds, audio gear, and consumer tech debates.',
      },
    ],
  },
  {
    id: 'pop-culture-media-reading',
    shortLabel: 'Pop Culture',
    label: 'Pop Culture, Media & Reading',
    items: [
      {
        label: 'Manga & Webtoons',
        description:
          'Pairs naturally with anime and gives you ongoing storylines and chapters to debate.',
      },
      {
        label: 'Horror & Thriller Movies',
        description:
          'Much easier to bond over than a generic films tag—everyone has a take on what actually scares them.',
      },
      {
        label: 'Podcasts & Audiobooks',
        description:
          'Works well if you enjoy deep dives into tech, mysteries, or comedy.',
      },
      {
        label: 'Indie, Rock, or Lo-Fi Music',
        description:
          'Naming specific genres or sharing playlists sparks faster conversations than listing music alone.',
      },
    ],
  },
  {
    id: 'intellectual-deep-chats',
    shortLabel: 'Deep Chats',
    label: 'Intellectual & Deep Chats',
    items: [
      {
        label: 'Psychology',
        description:
          'Pairs effortlessly with philosophy for late-night chats about human behavior and mindset.',
      },
      {
        label: 'Language Exchange',
        description:
          'Attracts globally minded people who want to practice speaking or share cultural quirks.',
      },
      {
        label: 'Trivia & Puzzles',
        description:
          'Ideal for playful, low-pressure banter with curious people.',
      },
      {
        label: 'Creative Writing & Worldbuilding',
        description:
          'Connects you with storytellers, roleplayers, and avid readers.',
      },
    ],
  },
  {
    id: 'creative-visual',
    shortLabel: 'Creative',
    label: 'Creative & Visual',
    items: [
      {
        label: '3D Modeling & Digital Art',
        description:
          'Connects well with creative coders, animators, and UI/UX or graphic designers.',
      },
      {
        label: 'Photography & Photo Editing',
        description:
          'One of the most popular visual hobbies on social apps and an easy excuse to swap favorite shots.',
      },
      {
        label: 'Video Editing & Filmmaking',
        description:
          'Great for matching with fellow creators, cinephiles, and visual storytellers.',
      },
      {
        label: 'Playing an Instrument or Music Production',
        description:
          'Catches the eye of fellow musicians and dedicated music fans alike.',
      },
    ],
  },
  {
    id: 'lifestyle-active-social',
    shortLabel: 'Lifestyle',
    label: 'Lifestyle, Active & Social',
    items: [
      {
        label: 'Cooking & Coffee',
        description:
          'Universally relatable tags that keep chats light—everyone has a go-to comfort meal or caffeine order.',
      },
      {
        label: 'Running, Cycling, or Martial Arts',
        description:
          'More vivid than fitness and helps you connect with people who share your exact workout style.',
      },
      {
        label: 'Hiking & Travel',
        description:
          'Consistently among the highest-matching tags for trading trip stories and bucket-list spots.',
      },
    ],
  },
];
