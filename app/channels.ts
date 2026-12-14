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

type ChannelProfile = { kind: string; description: string };

export const channelProfiles: Record<string, ChannelProfile> = {
  'andrew huberman': { kind: 'Talks & stories', description: 'Long-form conversations about neuroscience, studying, focus, and how we learn.' },
  'y combinator': { kind: 'Talks & stories', description: 'Startup School talks on finding an idea and getting useful feedback from real people.' },
  'cs50': { kind: 'University courses', description: 'Harvard’s computer science courses, from visual programming with Scratch to Python and web development.' },
  'mit opencourseware': { kind: 'University courses', description: 'MIT lectures in calculus, linear algebra, programming, and algorithms.' },
  'yalecourses': { kind: 'University courses', description: 'Open Yale lectures on thinking, learning, and human behavior.' },
  'iimbx online': { kind: 'University courses', description: 'Course previews from IIM Bangalore on business and management.' },
  'ted': { kind: 'Talks & stories', description: 'Talks with practical ideas about communication, learning, and everyday life.' },
  'tedx talks': { kind: 'Talks & stories', description: 'Speakers sharing a topic they’ve explored or an idea you can try.' },
  'ted-ed': { kind: 'Clear explainers', description: 'Short animated lessons about language, art, math, and science.' },
  'khan academy': { kind: 'Clear explainers', description: 'Learning resources and talks from the team behind Khan Academy.' },
  '3blue1brown': { kind: 'Clear explainers', description: 'Visual mathematics that shows the intuition behind calculus and other ideas.' },
  'science buddies': { kind: 'Hands-on', description: 'Experiments and builds you can try, including balloon cars and paper airplanes.' },
  'mark rober': { kind: 'Hands-on', description: 'Engineering projects that make design, testing, and iteration visible.' },
  'smartereveryday': { kind: 'Hands-on', description: 'Experiments that reveal the science behind familiar things.' },
  'adam savage’s tested': { kind: 'Hands-on', description: 'Workshop demonstrations about making, tools, and measuring things well.' },
  'codeai': { kind: 'Clear explainers', description: 'Coding and internet basics, from how search works to recognizing phishing.' },
  'veritasium': { kind: 'Clear explainers', description: 'Science videos that start with a question or a surprising demonstration.' },
  'kurzgesagt – in a nutshell': { kind: 'Clear explainers', description: 'Animated explorations of space, biology, and big scientific questions.' },
  'crashcourse': { kind: 'Clear explainers', description: 'Fast introductions to subjects including economics and history.' },
  'cgp grey': { kind: 'Clear explainers', description: 'Visual stories about the design choices behind everyday objects and systems.' },
};

export function describeChannel(key: string, topics: string[], hasCourse: boolean): ChannelProfile {
  if (Object.hasOwn(channelProfiles, key)) return channelProfiles[key];
  return {
    kind: hasCourse ? 'University courses' : topics.includes('Build & experiment') ? 'Hands-on' : 'More channels',
    description: 'Videos on ' + topics.slice(0, 3).join(', ') + '.',
  };
}
