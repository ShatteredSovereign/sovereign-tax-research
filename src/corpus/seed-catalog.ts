/**
 * Aggregate built-in seed templates so the seed barrel stays loosely coupled.
 * Catalog membership is the single source for expandSeedTemplates.
 */
import { SEED_CASES } from './seed-cases.ts';
import { SEED_GAAP } from './seed-gaap.ts';
import { SEED_IRC_A } from './seed-irc-a.ts';
import { SEED_IRC_B } from './seed-irc-b.ts';
import { SEED_IRC_C, SEED_IRC_D } from './seed-irc-c.ts';
import { SEED_IRS } from './seed-irs.ts';
import { SEED_PUBS } from './seed-pubs.ts';
import { SEED_REGS } from './seed-regs.ts';
import { SEED_STATES } from './seed-states.ts';
import type { SeedTemplate } from './seed-expand.ts';

/** All built-in seed templates before year expansion. */
export const SEED_TEMPLATES: readonly SeedTemplate[] = [
  ...SEED_IRC_A,
  ...SEED_IRC_B,
  ...SEED_IRC_C,
  ...SEED_IRC_D,
  ...SEED_REGS,
  ...SEED_IRS,
  ...SEED_CASES,
  ...SEED_PUBS,
  ...SEED_GAAP,
  ...SEED_STATES,
];
