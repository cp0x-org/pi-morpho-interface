/**
 * The top menu of cp0x.com as data: the header links and the sections of the "More" panel.
 * Copied from cp0x-org/cp0x-com at 81e6f3f: vue/src/router.js (the header links, in the site's order)
 * and vue/src/pages/front/components/exploreMenu.js (the panel). A text is one string when it reads the
 * same in every language. An entry has either `href`, a link that leaves cp0x.com, or `path`, a page
 * of the site. This file has no dependencies, so the Vue site can read it as well as the React interfaces.
 */
export type SiteMenuLanguage = "en" | "ru" | "zh";
export type SiteMenuText = string | Record<SiteMenuLanguage, string>;
export interface SiteMenuEntry {
    id: string;
    title: SiteMenuText;
    description?: SiteMenuText;
    /** File name in the icons folder of cp0x.com (/uploads/icons/). */
    icon?: string;
    href?: string;
    path?: string;
}
export interface SiteMenuSection {
    id: string;
    title: SiteMenuText;
    items: SiteMenuEntry[];
}
/** The header links before "More", in the site's order. */
export declare const SITE_LINKS: SiteMenuEntry[];
export declare const MORE_LABEL: SiteMenuText;
export declare const EXPLORE_TITLE: SiteMenuText;
export declare const EXPLORE_SUBTITLE: SiteMenuText;
export declare const EXPLORE_COMMUNITY: SiteMenuText;
/** The columns of the "More" panel; the last one is the site's Resources column. */
export declare const EXPLORE_SECTIONS: SiteMenuSection[];
export declare const EXPLORE_SOCIAL: {
    id: "x" | "telegram" | "github";
    label: string;
    href: string;
}[];
