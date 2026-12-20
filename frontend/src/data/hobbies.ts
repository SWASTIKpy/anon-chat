export interface HobbyItem {
  label: string;
  description: string;
}

export interface HobbyCategory {
  id: string;
  label: string;
  description: string;
  items: HobbyItem[];
}

export const DEFAULT_HOBBY = 'Music';

export const HOBBY_CATEGORIES: HobbyCategory[] = [
  {
    id: 'gaming',
    label: 'Gaming',
    description: 'Games to play, debate, or build.',
    items: [
      {
        label: 'Co-op',
        description: 'Multiplayer matches, shooters, and party games.',
      },
      {
        label: 'RPGs',
        description: 'Story-heavy, souls-like, and open-world games.',
      },
      {
        label: 'Strategy',
        description: 'Chess, board games, tactics, and grand strategy.',
      },
      {
        label: 'Indie',
        description: 'Smaller narrative gems, cozy games, and hidden hits.',
      },
      {
        label: 'Game Dev',
        description: 'Game engines, modding, design, and game jams.',
      },
    ],
  },
  {
    id: 'tech',
    label: 'Tech',
    description: 'Code, AI, hardware, and how things work.',
    items: [
      {
        label: 'AI',
        description: 'LLMs, automation, agents, and machine learning.',
      },
      {
        label: 'Coding',
        description: 'Side projects, apps, open source, and dev talk.',
      },
      {
        label: 'Security',
        description: 'Cybersecurity, Linux, homelabs, and privacy.',
      },
      {
        label: 'Hardware',
        description: 'PC builds, keyboards, phones, and audio gear.',
      },
      {
        label: 'Space',
        description: 'Astronomy, physics, and sci-fi futures.',
      },
    ],
  },
  {
    id: 'media',
    label: 'Media',
    description: 'Shows, movies, music, and things you consume.',
    items: [
      {
        label: 'Music',
        description: 'Indie, rock, lo-fi, hip-hop, and playlist swaps.',
      },
      {
        label: 'Movies',
        description: 'Horror, thrillers, sci-fi, and film debates.',
      },
      {
        label: 'Anime & Manga',
        description: 'Series, webtoons, seasonal picks, and chapter takes.',
      },
      {
        label: 'Books',
        description: 'Fiction, sci-fi, fantasy, and recent reads.',
      },
      {
        label: 'Podcasts',
        description: 'Deep dives, mysteries, comedy, and audiobooks.',
      },
    ],
  },
  {
    id: 'ideas',
    label: 'Ideas',
    description: 'Deep talks, big questions, and learning together.',
    items: [
      {
        label: 'Psychology',
        description: 'Human behavior, mindset, and late-night talks.',
      },
      {
        label: 'Philosophy',
        description: 'Big questions, ethics, meaning, and debates.',
      },
      {
        label: 'Languages',
        description: 'Language exchange, slang, and cultural quirks.',
      },
      {
        label: 'Trivia',
        description: 'Puzzles, riddles, and quick-fire facts.',
      },
    ],
  },
  {
    id: 'creative',
    label: 'Creative',
    description: 'Art, sound, design, and things you make.',
    items: [
      {
        label: 'Digital Art',
        description: 'Illustration, 3D modeling, animation, and UI design.',
      },
      {
        label: 'Photography',
        description: 'Street, portrait, film shots, and photo editing.',
      },
      {
        label: 'Filmmaking',
        description: 'Video editing, cinematography, and storytelling.',
      },
      {
        label: 'Music Making',
        description: 'Instruments, beats, mixing, and songwriting.',
      },
      {
        label: 'Writing',
        description: 'Stories, poetry, scripts, and worldbuilding.',
      },
    ],
  },
  {
    id: 'lifestyle',
    label: 'Lifestyle',
    description: 'Food, fitness, travel, and everyday life.',
    items: [
      {
        label: 'Food & Coffee',
        description: 'Cooking, recipes, cafés, and comfort meals.',
      },
      {
        label: 'Fitness',
        description: 'Gym, running, cycling, and martial arts.',
      },
      {
        label: 'Travel',
        description: 'Hiking, road trips, and bucket-list places.',
      },
      {
        label: 'Casual',
        description: 'Low-pressure hangouts, daily rants, and random chats.',
      },
    ],
  },
];
