import { createHttpFileStore, createMemoryFileStore } from "./fileStore";
import { families, people } from "./sampleData";
import { createHttpTreeRepository, createMemoryTreeRepository } from "./treeRepository";

// Vite replaces MODE at build time, so the private build carries no sample
// data and the demo build no server calls (docs/decisions/0005).
export const isDemo = import.meta.env.MODE === "demo";

export const repository = isDemo ? createMemoryTreeRepository({ people, families }) : createHttpTreeRepository();

export const fileStore = isDemo ? createMemoryFileStore() : createHttpFileStore();
