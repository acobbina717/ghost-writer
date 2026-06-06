/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type * as clients from "../clients.js";
import type * as constants from "../constants.js";
import type * as letters from "../letters.js";
import type * as lib_auth from "../lib/auth.js";
import type * as lib_disputeRoundLifecycle from "../lib/disputeRoundLifecycle.js";
import type * as lib_successRate from "../lib/successRate.js";
import type * as lib_validations from "../lib/validations.js";
import type * as pdf from "../pdf.js";
import type * as users from "../users.js";

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";

declare const fullApi: ApiFromModules<{
  clients: typeof clients;
  constants: typeof constants;
  letters: typeof letters;
  "lib/auth": typeof lib_auth;
  "lib/disputeRoundLifecycle": typeof lib_disputeRoundLifecycle;
  "lib/successRate": typeof lib_successRate;
  "lib/validations": typeof lib_validations;
  pdf: typeof pdf;
  users: typeof users;
}>;

/**
 * A utility for referencing Convex functions in your app's public API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = api.myModule.myFunction;
 * ```
 */
export declare const api: FilterApi<
  typeof fullApi,
  FunctionReference<any, "public">
>;

/**
 * A utility for referencing Convex functions in your app's internal API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = internal.myModule.myFunction;
 * ```
 */
export declare const internal: FilterApi<
  typeof fullApi,
  FunctionReference<any, "internal">
>;

export declare const components: {};
