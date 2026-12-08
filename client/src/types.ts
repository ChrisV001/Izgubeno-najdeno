export type Kind = 'lost' | 'found';
export type Status = 'open' | 'resolved' | 'closed';

export interface PostImage {
  id: number;
  url: string;
  thumbUrl: string;
}

export interface PostSummary {
  id: number;
  kind: Kind;
  title: string;
  description: string;
  category: string;
  place: string;
  room: string;
  happenedOn: string | null;
  status: Status;
  createdAt: string;
  image: PostImage | null;
  imageCount: number;
}

export interface Post extends Omit<PostSummary, 'image' | 'imageCount'> {
  locationDetails: string;
  whereabouts: string;
  contact: { name: string; email: string; phone: string; other: string };
  verificationQuestion: string;
  alertsEnabled: boolean;
  resolutionNote: string;
  resolvedAt: string | null;
  updatedAt: string;
  images: PostImage[];
}

/** The editable fields of a post, as sent to the API. */
export interface PostInput {
  title: string;
  description: string;
  category: string;
  place: string;
  room: string;
  locationDetails: string;
  happenedOn: string;
  whereabouts: string;
  contactName: string;
  contactEmail: string;
  contactPhone: string;
  contactOther: string;
  verificationQuestion: string;
  /** Email the poster when a new post looks like this one. */
  alertsEnabled: boolean;
}

export interface PostFormResult {
  kind: Kind;
  input: PostInput;
  files: File[];
  removedImageIds: number[];
}

export interface Category {
  id: string;
  label: string;
  hint?: string;
}

export interface Meta {
  categories: Category[];
  places: string[];
  announcement: string;
  maxImages: number;
  maxImageBytes: number;
}

/** What the admin panel can change (see server/settings.js). */
export interface AdminSettings {
  categories: Category[];
  places: string[];
  announcement: string;
}

export interface AdminPostRow extends PostSummary {
  contactName: string;
  contactEmail: string;
}

export interface AiStatus {
  state: 'idle' | 'loading' | 'ready' | 'error' | 'disabled';
  model: string;
  error: string | null;
}

export interface Stats {
  openLost: number;
  openFound: number;
  reunited: number;
  ai: AiStatus;
}

export interface SearchResult {
  post: PostSummary;
  score: number;
  reasons: string[];
}

export interface SearchQuery {
  text: string;
  image: File | null;
  place: string;
  room: string;
  kind: Kind | '';
  includeResolved: boolean;
}

export interface ResponseMessage {
  id: number;
  name: string;
  contact: string;
  message: string;
  verificationAnswer: string;
  createdAt: string;
}
