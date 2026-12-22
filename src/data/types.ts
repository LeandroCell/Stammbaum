export type Gender = "male" | "female" | "other";

export interface Photo {
  id: string;
  url: string;
  caption?: string;
}

export interface Source {
  id: string;
  title: string;
  url?: string;
  note?: string;
}

export interface DocumentRef {
  id: string;
  title: string;
  url: string;
  type?: string;
}

export interface Person {
  id: string;
  firstName: string;
  lastName: string;
  birthName?: string;
  gender?: Gender;
  birthDate?: string;
  birthPlace?: string;
  deathDate?: string;
  deathPlace?: string;
  biography?: string;
  photos?: Photo[];
  sources?: Source[];
  documents?: DocumentRef[];
  notes?: string;
}

export interface Family {
  id: string;
  partnerIds: string[];
  childrenIds: string[];
  // Set only when two parents are no longer, or never were, a couple.
  isPartnership?: false;
}

export interface Tree {
  people: Person[];
  families: Family[];
}

export interface StoredTree {
  revision: number;
  tree: Tree;
}

// An earlier state of the tree. Date and user are of its last change.
export interface Snapshot {
  id: number;
  savedAt: string;
  savedBy: string | null;
  peopleCount: number;
}
