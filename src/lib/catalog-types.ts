export interface WidgetSize {
  id: string;
  label: string;
  size: number;
  currency: string;
  /** cents in the account currency */
  price: number;
  activationPrice: number | null;
}

export interface WidgetProgram {
  id: string;
  slug: string;
  name: string;
  alias: string | null;
  type: string;
  description: string;
  sizes: WidgetSize[];
  addonIds: string[];
  platforms: string[];
}

export interface WidgetAddon {
  id: string;
  name: string;
  description: string;
  /** USD cents */
  price: number;
}

export interface CatalogData {
  programs: WidgetProgram[];
  addons: WidgetAddon[];
  zarPerUsd: number;
}
