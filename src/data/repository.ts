import { httpAccount, type Account } from "./account";
import { families, people } from "./demoFamily";
import { demoFiles } from "./demoFiles";
import { createErrorReporter, type ErrorReporter } from "./errorReport";
import { createHttpFileStore, createMemoryFileStore } from "./fileStore";
import { createHttpTreeRepository, createMemoryTreeRepository } from "./treeRepository";

// Vite replaces MODE at build time, so the private build carries no invented
// family and the demo build no server calls (docs/decisions/0005).
export const isDemo = import.meta.env.MODE === "demo";

export const repository = isDemo ? createMemoryTreeRepository({ people, families }) : createHttpTreeRepository();

export const fileStore = isDemo ? createMemoryFileStore(demoFiles) : createHttpFileStore();

// The demo has no accounts and offers nothing that needs one.
export const account: Account | undefined = isDemo ? undefined : httpAccount;

// The demo has nobody to tell.
export const reportError: ErrorReporter = isDemo ? () => {} : createErrorReporter();
