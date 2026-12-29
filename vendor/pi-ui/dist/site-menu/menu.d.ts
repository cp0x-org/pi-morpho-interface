/**
 * The top menu of cp0x.com, resolved for one language: labels as strings and every entry as a full link.
 * No React here: the Vue site reads the same function through `@cp0x/pi-ui/site-menu`.
 */
import { type SiteMenuLanguage } from "./data.js";
export type { SiteMenuEntry, SiteMenuLanguage, SiteMenuSection, SiteMenuText } from "./data.js";
export interface SiteMenuOptions {
    /** Where the site's own pages live. Default "https://cp0x.com"; the site itself passes "" for relative links. */
    origin?: string;
    /** Folder of the menu icons, with the trailing slash. Default: `<origin>/uploads/icons/`. */
    iconBase?: string;
}
export interface SiteMenuLink {
    id: string;
    label: string;
    href: string;
    /** True for a link that leaves cp0x.com (another cp0x service, Telegram); false for a page of the site. */
    external: boolean;
    description?: string;
    /** Full URL of the icon. */
    icon?: string;
}
export interface SiteMenu {
    language: SiteMenuLanguage;
    /** The header links before "More". */
    links: SiteMenuLink[];
    /** Label of the entry that opens the panel. */
    more: string;
    explore: {
        title: string;
        subtitle: string;
        community: string;
        sections: {
            id: string;
            title: string;
            items: SiteMenuLink[];
        }[];
        social: {
            id: "x" | "telegram" | "github";
            label: string;
            href: string;
        }[];
    };
}
/** Picks the menu language from a locale such as "zh-CN"; anything unknown reads as English. */
export declare function siteMenuLanguage(locale: string | undefined): SiteMenuLanguage;
export declare function siteMenu(locale?: string, options?: SiteMenuOptions): SiteMenu;
