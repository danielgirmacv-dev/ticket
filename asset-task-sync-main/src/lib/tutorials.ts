export interface DemoVideoConfig {
  title: string;
  description: string;
  youtubeUrl: string;
  embedUrl: string;
}

const DEFAULT_YOUTUBE_URL = 'https://youtu.be/K_d8txPvBhM';
const DEFAULT_EMBED_URL = 'https://www.youtube.com/embed/K_d8txPvBhM?rel=0';

const ROLE_VIDEO_COPY: Record<string, { title: string; description: string }> = {
  requester: {
    title: 'Requester Video Demonstration',
    description: 'Learn how to submit support requests, track ticket status, and use the portal.',
  },
  technician: {
    title: 'Technician Video Demonstration',
    description: 'Walkthrough of assigned tickets, status updates, and technician workflows.',
  },
  admin: {
    title: 'Manager Video Demonstration',
    description: 'Overview of approving requests, assigning technicians, and managing operations.',
  },
  super_admin: {
    title: 'System Video Demonstration',
    description: 'Full walkthrough of ticket approvals, assignments, assets, and system administration.',
  },
};

/** Returns the demonstration video configuration tailored to the active user role. */
export function getDemoVideoForRole(role: string | null): DemoVideoConfig {
  const copy = ROLE_VIDEO_COPY[role ?? 'requester'] ?? {
    title: 'System Video Demonstration',
    description: 'Watch a step-by-step walkthrough of how to use the ticket and asset system.',
  };

  return {
    ...copy,
    youtubeUrl: DEFAULT_YOUTUBE_URL,
    embedUrl: DEFAULT_EMBED_URL,
  };
}
