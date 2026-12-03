/** Serializable actor-card data. Lives here so server code does not import the client picker. */
export type ActorLook = { angle: string; label: string; src: string; approved: boolean; stale: boolean };
export type ActorCardData = {
  id: string;
  name: string;
  portrait: string | null;
  sample: string | null;
  voice: { id: string; name: string } | null;
  status: "approved" | "pending" | "rejected" | "draft" | "stale";
  angles: number;
  angleTotal: number;
  appearance: string;
  goodFor: string;
  why: string;
  howToUse: string;
  avoid: string;
  bestSettings: string[];
  tags: string[];
  voiceRec: string | null;
  voiceStyle: string;
  bio: string;
  vibe: string;
  bestFormats: string[];
  ageRange: string;
  gender: string;
  ethnicity: string;
  looks: ActorLook[];
};
