/**
 * EVERYTHING YOU NEED TO CHANGE LIVES HERE.
 * Leave a value as '' and the site shows a clean "soon" message instead.
 */
export interface EventItem { id: string; name: string; day: number; line: string; time: string; place: string }

export const config = {
  college: 'Amity University Rajasthan',
  tagline: 'Where ideas ignite, innovation rises.',

  /** Event start, India time. Example: '2027-02-12T09:00:00+05:30' */
  startsAt: '',
  /** Shown to people. Example: '12 and 13 February 2027' */
  dateLabel: 'February 2027',
  venue: 'Amity University Rajasthan',

  registration: {
    /**
     * URL that receives sign-ups as a JSON POST (Google Apps Script, Formspree,
     * your own API). While empty, the form runs as a clearly labelled demo.
     */
    endpoint: '',
  },

  /** `day` decides the column in the two-day plan. A day 3 appears by itself if any event uses it. */
  events: [
    { id: 'big-pitch', name: 'Big Pitch', day: 1, line: 'One mic, one idea, a full house. Make them believe it.', time: '', place: '' },
    { id: 'startup-bazaar', name: 'Startup Bazaar', day: 1, line: 'A street full of student startups. Try it, buy it, steal the idea.', time: '', place: '' },
    { id: 'funding-arena', name: 'Funding Arena', day: 2, line: 'Your startup, your numbers, your ask. Find out what it is worth.', time: '', place: '' },
    { id: 'sundowner', name: 'Sundowner', day: 2, line: 'Laptops shut. The sun drops and the music comes up.', time: '', place: '' },
    { id: 'artist-night', name: 'Artist Night', day: 2, line: 'Live artists first, then the DJ. Names coming soon.', time: '', place: '' },
  ] as EventItem[],

  /**
   * Photos from past editions. Put files in public/gallery and list them:
   * ['/gallery/1.jpg', '/gallery/2.jpg']. They hang on the tunnel walls
   * as you walk in. Leave the list empty and the walls stay clean.
   */
  gallery: [] as string[],

  /** From the official poster. Remove a line and it leaves the site. */
  chair: { name: 'Prof. (Dr.) Manju Kaushik', roles: ['Director, E-Cell & Centre of IoT', 'Regional Head, AII', 'President, IIC AUR'] },
  queries: [
    { name: 'Yuvraj Dhanjani', phone: '+91 92696 15222' },
    { name: 'Khushi Vishnoi', phone: '+91 63679 31525' },
    { name: 'Medha Saraswat', phone: '+91 96602 67651' },
  ],
  contact: { email: '', instagram: '' },
}

/** Real event date when set; otherwise counts to the start of the event month. */
export const countdown = {
  target: new Date(config.startsAt || '2027-02-01T00:00:00+05:30').getTime(),
  label: config.startsAt ? 'until E SUMMIT 2027' : 'until February 2027. Exact dates soon.',
}
