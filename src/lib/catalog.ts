import { cache } from "react";
import { prisma } from "./db";
import { get_settings, setting_number } from "./settings";
import type { CatalogData } from "./catalog-types";
import type { ProgramRules } from "./rules/types";

export type { CatalogData, WidgetAddon, WidgetProgram, WidgetSize } from "./catalog-types";

export const get_catalog = cache(async (): Promise<CatalogData> => {
  const [programs, addons, settings] = await Promise.all([
    prisma.program.findMany({
      where: { isActive: true },
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      include: {
        sizes: { where: { isActive: true }, orderBy: { sortOrder: "asc" } },
        addons: true,
      },
    }),
    prisma.addon.findMany({ where: { isActive: true }, orderBy: [{ sortOrder: "asc" }, { name: "asc" }] }),
    get_settings(),
  ]);

  return {
    programs: programs.map((p) => ({
      id: p.id,
      slug: p.slug,
      name: p.name,
      alias: p.alias,
      type: p.type,
      description: p.description,
      sizes: p.sizes.map((s) => ({
        id: s.id,
        label: s.label,
        size: s.size,
        currency: s.currency,
        price: s.price,
        activationPrice: s.activationPrice,
      })),
      addonIds: p.addons.map((pa) => pa.addonId),
      platforms: parse_rules(p.rulesJson)?.platforms ?? ["MT5", "Match-Trader", "cTrader"],
    })),
    addons: addons.map((a) => ({ id: a.id, name: a.name, description: a.description, price: a.price })),
    zarPerUsd: setting_number(settings, "zar_per_usd", 18.5),
  };
});

export function parse_rules(rulesJson: string): ProgramRules | null {
  try {
    return JSON.parse(rulesJson) as ProgramRules;
  } catch {
    return null;
  }
}

export const get_program_by_slug = cache(async (slug: string) => {
  return prisma.program.findUnique({
    where: { slug },
    include: {
      sizes: { where: { isActive: true }, orderBy: { sortOrder: "asc" } },
      addons: { include: { addon: true } },
    },
  });
});

export const get_live_feed_data = cache(async () => {
  const [seeds, setting] = await Promise.all([
    prisma.liveFeedSeed.findMany({
      where: { isActive: true },
      orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
      include: { program: true, accountSize: true },
    }),
    prisma.liveFeedSetting.findUnique({ where: { id: 1 } }),
  ]);
  return {
    seeds: seeds.map((s) => ({
      id: s.id,
      firstName: s.firstName,
      lastInitial: s.lastInitial,
      country: s.country,
      countryCode: s.countryCode,
      programName: s.program.name,
      accountSizeLabel: s.accountSize?.label ?? null,
      eventType: s.eventType,
      payoutAmountUsd: s.payoutAmountUsd,
      weight: s.weight,
    })),
    setting: setting
      ? {
          enabled: setting.enabled,
          rotationMinSeconds: setting.rotationMinSeconds,
          rotationMaxSeconds: setting.rotationMaxSeconds,
          maxVisibleEntries: setting.maxVisibleEntries,
        }
      : { enabled: true, rotationMinSeconds: 3, rotationMaxSeconds: 8, maxVisibleEntries: 1 },
  };
});

export type LiveFeedData = Awaited<ReturnType<typeof get_live_feed_data>>;
export type LiveFeedItem = LiveFeedData["seeds"][number];
