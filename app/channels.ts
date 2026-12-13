// Official creator links for selected channels. Every creator in the catalog is browsable.
export const channelLinks: Record<string, string> = {
  'andrew huberman': 'https://www.youtube.com/@hubermanlab',
  'y combinator': 'https://www.youtube.com/@ycombinator',
  'khan academy': 'https://www.youtube.com/@khanacademy',
  'ted': 'https://www.youtube.com/@TED',
  'ted-ed': 'https://www.youtube.com/@TEDEd',
  'tedx talks': 'https://www.youtube.com/@TEDx',
  'science buddies': 'https://www.youtube.com/@ScienceBuddiesTV',
  'codeai': 'https://www.youtube.com/@codeorg',
  'dad, how do i?': 'https://www.youtube.com/@DadhowdoI',
  '3blue1brown': 'https://www.youtube.com/@3blue1brown',
  'cgp grey': 'https://www.youtube.com/@CGPGrey',
  'adam savage’s tested': 'https://www.youtube.com/@tested',
  'national geographic': 'https://www.youtube.com/@NatGeo',
  'crashcourse': 'https://www.youtube.com/@crashcourse',
  "mark rober": "https://www.youtube.com/@MarkRober",
  "smartereveryday": "https://www.youtube.com/@smartereveryday",
  'veritasium': 'https://www.youtube.com/@veritasium',
  'kurzgesagt – in a nutshell': 'https://www.youtube.com/@kurzgesagt',
};

export const featuredChannels = [
  'andrew huberman', 'y combinator', 'ted', 'ted-ed', 'khan academy',
  'science buddies', 'codeai', 'dad, how do i?',
];

export function channelKey(label: string) {
  // Earlier Curio entries attribute speakers to TED with a middle-dot suffix.
  return label.split(' · ')[0].trim().toLowerCase();
}
